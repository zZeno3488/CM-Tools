(() => {
  const HANDLE_SIZE = 7;
  const MODES = {
    RECT: "RECT",
    LINE: "LINE",
  };

  const state = {
    isActivated: true,
    enabled: false,
    mounted: false,
    mode: MODES.RECT,
    activeImg: null,
    hostWrapper: null,
    canvas: null,
    ctx: null,
    badgeLayer: null,
    controlPanel: null,
    telemetryCard: null,
    resizeObserver: null,
    outerRect: null,
    innerRect: null,
    interaction: null,
    lines: [],
    hoverY: null,
  };

  function syncStorageState() {
    chrome.storage.local.get(["isActivated", "measurementToolEnabled"], (res) => {
      const licenseOk = res.isActivated !== false;
      const toolOn = res.measurementToolEnabled === true;

      state.isActivated = licenseOk;
      const shouldMount = licenseOk && toolOn;

      if (shouldMount && !state.mounted) {
        state.enabled = true;
        mountMeasurementTool();
      } else if (!shouldMount && state.mounted) {
        state.enabled = false;
        unmountMeasurementTool();
      }
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes.isActivated || changes.measurementToolEnabled)) {
      syncStorageState();
    }
  });

  function normalizeRect(x1, y1, x2, y2) {
    return {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      w: Math.abs(x2 - x1),
      h: Math.abs(y2 - y1),
    };
  }

  function clampRectToBounds(rect, bounds) {
    if (!bounds) return rect;
    const x = Math.max(bounds.x, Math.min(rect.x, bounds.x + bounds.w));
    const y = Math.max(bounds.y, Math.min(rect.y, bounds.y + bounds.h));
    const maxW = bounds.x + bounds.w - x;
    const maxH = bounds.y + bounds.h - y;
    return {
      x,
      y,
      w: Math.max(0, Math.min(rect.w, maxW)),
      h: Math.max(0, Math.min(rect.h, maxH)),
    };
  }

  function gcd(a, b) {
    let x = Math.abs(Math.round(a));
    let y = Math.abs(Math.round(b));
    while (y !== 0) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x || 1;
  }

  function reduceToSimpleFraction(gapPx, totalSpanPx) {
    if (totalSpanPx <= 0 || gapPx <= 0) return "0/1";
    const ratio = gapPx / totalSpanPx;

    let bestNum = 1;
    let bestDen = 1;
    let minError = Infinity;

    for (let den = 1; den <= 12; den++) {
      const num = Math.round(ratio * den);
      if (num <= 0) continue;
      const err = Math.abs(ratio - num / den);
      if (err < minError) {
        minError = err;
        bestNum = num;
        bestDen = den;
      }
    }

    if (minError <= 0.025) {
      const divisor = gcd(bestNum, bestDen);
      return `${bestNum / divisor}/${bestDen / divisor}`;
    }

    const scaledNum = Math.round(ratio * 100);
    const divisor = gcd(scaledNum, 100);
    return `${scaledNum / divisor}/${100 / divisor}`;
  }

  function findTargetImage() {
    const candidates = Array.from(document.querySelectorAll(".ant-image-img, .cv-bigo-figure img, img"));
    const visible = candidates.filter((img) => {
      const rect = img.getBoundingClientRect();
      return rect.width >= 60 && rect.height >= 60;
    });

    const antImg = visible.find((el) => el.classList.contains("ant-image-img"));
    return antImg || visible[0] || null;
  }

  function getCanvasCoords(e) {
    if (!state.canvas) return { x: 0, y: 0 };
    const rect = state.canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(e.clientX - rect.left, rect.width)),
      y: Math.max(0, Math.min(e.clientY - rect.top, rect.height)),
    };
  }

  function syncCanvasDimensions() {
    if (!state.canvas || !state.hostWrapper) return;
    const rect = state.hostWrapper.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    const cssWidth = Math.max(1, Math.round(rect.width));
    const cssHeight = Math.max(1, Math.round(rect.height));

    if (state.canvas.width !== Math.round(cssWidth * dpr) || state.canvas.height !== Math.round(cssHeight * dpr)) {
      state.canvas.width = Math.round(cssWidth * dpr);
      state.canvas.height = Math.round(cssHeight * dpr);
      state.ctx = state.canvas.getContext("2d");
      state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    renderCanvas();
    renderLineBadges();
  }

  function getInnerHandles(rect) {
    if (!rect || rect.w <= 0 || rect.h <= 0) return [];
    return [
      { name: "nw", x: rect.x, y: rect.y },
      { name: "ne", x: rect.x + rect.w, y: rect.y },
      { name: "se", x: rect.x + rect.w, y: rect.y + rect.h },
      { name: "sw", x: rect.x, y: rect.y + rect.h },
    ];
  }

  function hitTestInnerHandle(x, y) {
    if (!state.innerRect) return null;
    const handles = getInnerHandles(state.innerRect);
    for (const h of handles) {
      if (Math.abs(x - h.x) <= HANDLE_SIZE + 2 && Math.abs(y - h.y) <= HANDLE_SIZE + 2) {
        return h.name;
      }
    }
    return null;
  }

  function renderCanvas() {
    if (!state.ctx || !state.canvas) return;
    const ctx = state.ctx;
    const width = state.canvas.clientWidth;
    const height = state.canvas.clientHeight;

    ctx.clearRect(0, 0, width, height);

    if (state.outerRect && state.outerRect.w > 0 && state.outerRect.h > 0) {
      const { x, y, w, h } = state.outerRect;
      ctx.save();
      ctx.fillStyle = "rgba(44, 191, 255, 0.08)";
      ctx.strokeStyle = "#2CBFFF";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);

      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(13, 27, 42, 0.92)";
      ctx.fillRect(x, Math.max(0, y - 17), 92, 16);
      ctx.strokeStyle = "#2CBFFF";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, Math.max(0, y - 17), 92, 16);
      ctx.fillStyle = "#2CBFFF";
      ctx.font = "bold 10px Consolas, monospace";
      ctx.fillText(`OUTER ${Math.round(w)}×${Math.round(h)}`, x + 5, Math.max(11, y - 5));
      ctx.restore();
    }

    if (state.innerRect && state.innerRect.w > 0 && state.innerRect.h > 0) {
      const { x, y, w, h } = state.innerRect;
      ctx.save();
      ctx.fillStyle = "rgba(0, 229, 255, 0.22)";
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);

      const handles = getInnerHandles(state.innerRect);
      handles.forEach((pt) => {
        ctx.fillStyle = "#0d1b2a";
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 1.5;
        ctx.fillRect(pt.x - HANDLE_SIZE / 2, pt.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
        ctx.strokeRect(pt.x - HANDLE_SIZE / 2, pt.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      });
      ctx.restore();
    }

    if (state.lines.length > 0) {
      ctx.save();
      ctx.strokeStyle = "#2CBFFF";
      ctx.lineWidth = 2;
      ctx.setLineDash([]);

      state.lines.forEach((yCoord, idx) => {
        const y = Math.round(yCoord) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();

        ctx.fillStyle = "#2CBFFF";
        ctx.fillRect(4, y - 9, 24, 14);
        ctx.fillStyle = "#0d1b2a";
        ctx.font = "bold 10px Consolas, monospace";
        ctx.fillText(`L${idx + 1}`, 7, y + 2);
      });
      ctx.restore();
    }

    if (state.mode === MODES.LINE && state.hoverY !== null) {
      ctx.save();
      ctx.strokeStyle = "rgba(44, 191, 255, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, state.hoverY);
      ctx.lineTo(width, state.hoverY);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderLineBadges() {
    if (!state.badgeLayer || !state.canvas) return;
    state.badgeLayer.innerHTML = "";

    if (state.lines.length < 2) return;

    const sorted = [...state.lines].sort((a, b) => a - b);
    const totalSpan = sorted[sorted.length - 1] - sorted[0];
    if (totalSpan <= 0) return;

    for (let i = 0; i < sorted.length - 1; i++) {
      const y1 = sorted[i];
      const y2 = sorted[i + 1];
      const gap = y2 - y1;
      if (gap < 2) continue;

      const midY = y1 + gap / 2;
      const fractionStr = reduceToSimpleFraction(gap, totalSpan);
      const pctStr = ((gap / totalSpan) * 100).toFixed(1);

      const badge = document.createElement("div");
      badge.className = "cm-fraction-badge";
      badge.style.top = `${midY}px`;
      badge.textContent = `${fractionStr} (${Math.round(gap)}px • ${pctStr}%)`;
      state.badgeLayer.appendChild(badge);
    }
  }

  function updateTelemetryCard() {
    if (!state.telemetryCard) return;

    const outerW = state.outerRect ? Math.round(state.outerRect.w) : 0;
    const outerH = state.outerRect ? Math.round(state.outerRect.h) : 0;
    const outerArea = outerW * outerH;

    const innerW = state.innerRect ? Math.round(state.innerRect.w) : 0;
    const innerH = state.innerRect ? Math.round(state.innerRect.h) : 0;
    const innerArea = innerW * innerH;

    const ratioPct = outerArea > 0 ? ((innerArea / outerArea) * 100).toFixed(2) : "0.00";

    const outerEl = state.telemetryCard.querySelector("#cm-tele-outer");
    const innerEl = state.telemetryCard.querySelector("#cm-tele-inner");
    const linesEl = state.telemetryCard.querySelector("#cm-tele-lines");
    const ratioEl = state.telemetryCard.querySelector("#cm-tele-ratio");

    if (outerEl) {
      outerEl.textContent = outerArea > 0 ? `${outerW}×${outerH} (${outerArea.toLocaleString()} px²)` : "Not drawn";
    }
    if (innerEl) {
      innerEl.textContent = innerArea > 0 ? `${innerW}×${innerH} (${innerArea.toLocaleString()} px²)` : "Not drawn";
    }
    if (linesEl) {
      linesEl.textContent = `${state.lines.length} line${state.lines.length === 1 ? "" : "s"}`;
    }
    if (ratioEl) {
      ratioEl.textContent = `${ratioPct}%`;
    }
  }

  function onCanvasMouseDown(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const { x, y } = getCanvasCoords(e);

    if (state.mode === MODES.LINE) {
      state.lines.push(y);
      state.lines.sort((a, b) => a - b);
      renderCanvas();
      renderLineBadges();
      updateTelemetryCard();
      return;
    }

    const handle = hitTestInnerHandle(x, y);
    if (handle && state.innerRect) {
      state.interaction = {
        type: "resize-inner",
        handle,
        initialRect: { ...state.innerRect },
      };
      return;
    }

    if (!state.outerRect || state.outerRect.w < 5 || state.outerRect.h < 5 || e.shiftKey) {
      state.outerRect = { x, y, w: 0, h: 0 };
      state.innerRect = null;
      state.interaction = {
        type: "draw-outer",
        startX: x,
        startY: y,
      };
      updateTelemetryCard();
      renderCanvas();
      return;
    }

    const clampedStart = {
      x: Math.max(state.outerRect.x, Math.min(x, state.outerRect.x + state.outerRect.w)),
      y: Math.max(state.outerRect.y, Math.min(y, state.outerRect.y + state.outerRect.h)),
    };
    state.innerRect = { x: clampedStart.x, y: clampedStart.y, w: 0, h: 0 };
    state.interaction = {
      type: "draw-inner",
      startX: clampedStart.x,
      startY: clampedStart.y,
    };
    updateTelemetryCard();
    renderCanvas();
  }

  function onWindowMouseMove(e) {
    if (!state.mounted || !state.canvas) return;
    const { x, y } = getCanvasCoords(e);

    if (state.mode === MODES.LINE && !state.interaction) {
      state.hoverY = y;
      renderCanvas();
      return;
    }

    if (!state.interaction) {
      const handle = hitTestInnerHandle(x, y);
      if (handle === "nw" || handle === "se") {
        state.canvas.style.cursor = "nwse-resize";
      } else if (handle === "ne" || handle === "sw") {
        state.canvas.style.cursor = "nesw-resize";
      } else {
        state.canvas.style.cursor = "crosshair";
      }
      return;
    }

    if (state.interaction.type === "draw-outer") {
      state.outerRect = normalizeRect(state.interaction.startX, state.interaction.startY, x, y);
      renderCanvas();
      updateTelemetryCard();
    } else if (state.interaction.type === "draw-inner") {
      const rawRect = normalizeRect(state.interaction.startX, state.interaction.startY, x, y);
      state.innerRect = clampRectToBounds(rawRect, state.outerRect);
      renderCanvas();
      updateTelemetryCard();
    } else if (state.interaction.type === "resize-inner") {
      const init = state.interaction.initialRect;
      let x1 = init.x;
      let y1 = init.y;
      let x2 = init.x + init.w;
      let y2 = init.y + init.h;

      const h = state.interaction.handle;
      if (h.includes("n")) y1 = y;
      if (h.includes("s")) y2 = y;
      if (h.includes("w")) x1 = x;
      if (h.includes("e")) x2 = x;

      const resized = normalizeRect(x1, y1, x2, y2);
      state.innerRect = clampRectToBounds(resized, state.outerRect);
      renderCanvas();
      updateTelemetryCard();
    }
  }

  function onWindowMouseUp() {
    if (state.interaction) {
      state.interaction = null;
      renderCanvas();
      updateTelemetryCard();
    }
  }

  function setMode(newMode) {
    state.mode = newMode;
    state.hoverY = null;
    if (state.controlPanel) {
      const rectBtn = state.controlPanel.querySelector("#cm-btn-rect");
      const lineBtn = state.controlPanel.querySelector("#cm-btn-line");
      if (rectBtn) rectBtn.classList.toggle("active", newMode === MODES.RECT);
      if (lineBtn) lineBtn.classList.toggle("active", newMode === MODES.LINE);
    }
    renderCanvas();
  }

  function clearAllDrawings() {
    state.outerRect = null;
    state.innerRect = null;
    state.lines = [];
    state.interaction = null;
    renderCanvas();
    renderLineBadges();
    updateTelemetryCard();
  }

  function attachCanvasToImage(imgElement) {
    if (!imgElement) return;
    const wrapper = imgElement.parentElement;
    if (!wrapper) return;

    if (state.hostWrapper && state.hostWrapper !== wrapper) {
      if (state.canvas && state.canvas.parentNode) state.canvas.remove();
      if (state.badgeLayer && state.badgeLayer.parentNode) state.badgeLayer.remove();
      if (state.resizeObserver) state.resizeObserver.disconnect();
    }

    state.activeImg = imgElement;
    state.hostWrapper = wrapper;
    wrapper.classList.add("cm-measure-host");

    if (!state.canvas) {
      state.canvas = document.createElement("canvas");
      state.canvas.className = "cm-measure-canvas";
      state.canvas.addEventListener("mousedown", onCanvasMouseDown);
      state.canvas.addEventListener("mouseleave", () => {
        state.hoverY = null;
        renderCanvas();
      });
    }

    if (!state.badgeLayer) {
      state.badgeLayer = document.createElement("div");
      state.badgeLayer.className = "cm-measure-badge-layer";
    }

    if (!wrapper.contains(state.canvas)) wrapper.appendChild(state.canvas);
    if (!wrapper.contains(state.badgeLayer)) wrapper.appendChild(state.badgeLayer);

    if (state.resizeObserver) state.resizeObserver.disconnect();
    state.resizeObserver = new ResizeObserver(() => syncCanvasDimensions());
    state.resizeObserver.observe(wrapper);
    state.resizeObserver.observe(imgElement);

    syncCanvasDimensions();
  }

  function onDocumentImageClick(e) {
    if (!state.mounted) return;
    const clickedImg = e.target.closest(".ant-image-img");
    if (clickedImg && clickedImg !== state.activeImg) {
      clearAllDrawings();
      attachCanvasToImage(clickedImg);
    }
  }

  function mountMeasurementTool() {
    if (state.mounted) return;
    state.mounted = true;

    const panel = document.createElement("div");
    panel.id = "cm-measure-control-panel";
    panel.className = "cm-measure-card";
    panel.innerHTML = `
      <div class="cm-measure-header">
        <span>CM MEASUREMENT TOOL</span>
        <span class="cm-measure-target-tag">ACTIVE</span>
      </div>
      <div class="cm-measure-btn-group">
        <button type="button" id="cm-btn-rect" class="cm-measure-btn active" title="Hotkey: 1">Rect (1)</button>
        <button type="button" id="cm-btn-line" class="cm-measure-btn" title="Hotkey: 2">Line (2)</button>
        <button type="button" id="cm-btn-clear" class="cm-measure-btn" title="Hotkey: Del">Clear</button>
      </div>
      <div class="cm-measure-legend">
        <span class="cm-kbd">Alt+A</span><span>Toggle Tool On/Off</span>
        <span class="cm-kbd">1 / 2</span><span>Rect / Line Mode</span>
        <span class="cm-kbd">Del</span><span>Clear Canvas</span>
        <span class="cm-kbd">Esc</span><span>Close Overlay</span>
      </div>
    `;
    document.body.appendChild(panel);
    state.controlPanel = panel;

    panel.querySelector("#cm-btn-rect").addEventListener("click", () => setMode(MODES.RECT));
    panel.querySelector("#cm-btn-line").addEventListener("click", () => setMode(MODES.LINE));
    panel.querySelector("#cm-btn-clear").addEventListener("click", () => clearAllDrawings());

    const telemetry = document.createElement("div");
    telemetry.id = "cm-measure-telemetry-card";
    telemetry.className = "cm-measure-card";
    telemetry.innerHTML = `
      <div class="cm-measure-header">
        <span>LIVE TELEMETRY</span>
        <span class="cm-measure-target-tag">.ant-image-img</span>
      </div>
      <div class="cm-telemetry-row">
        <span class="cm-telemetry-label">Outer Box:</span>
        <span id="cm-tele-outer" class="cm-telemetry-value">Not drawn</span>
      </div>
      <div class="cm-telemetry-row">
        <span class="cm-telemetry-label">Inner Box:</span>
        <span id="cm-tele-inner" class="cm-telemetry-value">Not drawn</span>
      </div>
      <div class="cm-telemetry-row">
        <span class="cm-telemetry-label">Horiz. Lines:</span>
        <span id="cm-tele-lines" class="cm-telemetry-value">0 lines</span>
      </div>
      <div class="cm-telemetry-ratio">
        <span class="cm-telemetry-label">Area Ratio (Inner / Outer):</span>
        <span id="cm-tele-ratio" class="cm-telemetry-ratio-val">0.00%</span>
      </div>
    `;
    document.body.appendChild(telemetry);
    state.telemetryCard = telemetry;

    const targetImg = findTargetImage();
    if (targetImg) {
      attachCanvasToImage(targetImg);
    }

    window.addEventListener("mousemove", onWindowMouseMove, true);
    window.addEventListener("mouseup", onWindowMouseUp, true);
    window.addEventListener("resize", syncCanvasDimensions, { passive: true });
    window.addEventListener("scroll", syncCanvasDimensions, { passive: true, capture: true });
    document.addEventListener("click", onDocumentImageClick, true);
  }

  function unmountMeasurementTool() {
    if (!state.mounted) return;
    state.mounted = false;

    if (state.resizeObserver) {
      state.resizeObserver.disconnect();
      state.resizeObserver = null;
    }
    if (state.canvas && state.canvas.parentNode) state.canvas.remove();
    if (state.badgeLayer && state.badgeLayer.parentNode) state.badgeLayer.remove();
    if (state.controlPanel && state.controlPanel.parentNode) state.controlPanel.remove();
    if (state.telemetryCard && state.telemetryCard.parentNode) state.telemetryCard.remove();

    state.canvas = null;
    state.ctx = null;
    state.badgeLayer = null;
    state.controlPanel = null;
    state.telemetryCard = null;
    state.activeImg = null;
    state.hostWrapper = null;
    state.outerRect = null;
    state.innerRect = null;
    state.lines = [];
    state.interaction = null;

    window.removeEventListener("mousemove", onWindowMouseMove, true);
    window.removeEventListener("mouseup", onWindowMouseUp, true);
    window.removeEventListener("resize", syncCanvasDimensions);
    window.removeEventListener("scroll", syncCanvasDimensions, { capture: true });
    document.removeEventListener("click", onDocumentImageClick, true);
  }

  document.addEventListener(
    "keydown",
    (e) => {
      if (!state.isActivated) return;

      const activeTag = document.activeElement?.tagName;
      const isTyping =
        ["INPUT", "TEXTAREA", "SELECT"].includes(activeTag) ||
        document.activeElement?.isContentEditable;

      if (e.altKey && !e.ctrlKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        e.stopPropagation();
        const nextState = !state.mounted;
        chrome.storage.local.set({ measurementToolEnabled: nextState });
        return;
      }

      if (!state.mounted || isTyping) return;

      if (!e.altKey && !e.ctrlKey && e.key === "1") {
        e.preventDefault();
        e.stopPropagation();
        setMode(MODES.RECT);
      } else if (!e.altKey && !e.ctrlKey && e.key === "2") {
        e.preventDefault();
        e.stopPropagation();
        setMode(MODES.LINE);
      } else if (e.key === "Delete") {
        e.preventDefault();
        e.stopPropagation();
        clearAllDrawings();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        chrome.storage.local.set({ measurementToolEnabled: false });
      }
    },
    true
  );

  const domObserver = new MutationObserver(() => {
    if (!state.mounted) return;
    if (!state.activeImg || !document.body.contains(state.activeImg)) {
      const nextImg = findTargetImage();
      if (nextImg) attachCanvasToImage(nextImg);
    }
  });

  if (document.documentElement) {
    domObserver.observe(document.documentElement, { childList: true, subtree: true });
  }

  syncStorageState();
})();
