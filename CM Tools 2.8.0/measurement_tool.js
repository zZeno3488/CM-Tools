(() => {
  "use strict";

  const MODES = {
    RECT: "RECT",
    LINE: "LINE"
  };

  const HANDLE_RADIUS = 5;
  const HANDLE_HIT_RADIUS = 10;
  const LINE_DEFAULT_WIDTH = 160;
  const LINE_HIT_TOLERANCE = 9;
  const MIN_RECT_SIZE = 10;
  const MIN_LINE_WIDTH = 20;
  const DRAG_THRESHOLD = 3;
  const CLEAN_DENOMS = [2, 3, 4, 5, 6, 8, 9, 10, 12];

  const state = {
    isActivated: true,
    enabled: false,
    mounted: false,
    mode: MODES.RECT,
    host: null,
    canvas: null,
    ctx: null,
    badgeLayer: null,
    controlPanel: null,
    telemetryCard: null,
    statusPill: null,
    statusBanner: null,
    btnRect: null,
    btnLine: null,
    btnClear: null,
    telemetryBody: null,
    telemetryFooter: null,
    rects: [],
    selectedRectId: null,
    lines: [],
    selectedLineId: null,
    nextId: 1,
    interaction: null,
    panelPos: null,
    panelDrag: null,
    dpr: 1,
    vw: 0,
    vh: 0
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x || 1;
  }

  function formatArea(area) {
    const rounded = Math.round(area);
    if (rounded >= 1000) {
      return (rounded / 1000).toFixed(1) + "k px\u00B2";
    }
    return rounded + " px\u00B2";
  }

  function isEditableTarget(target) {
    if (!target || !(target instanceof Element)) return false;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (target.isContentEditable) return true;
    return Boolean(target.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']"));
  }

  function hasChromeStorage() {
    return typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  }

  function syncFromStorage() {
    if (!hasChromeStorage()) return;
    chrome.storage.local.get(["isActivated", "measurementToolEnabled"], (res) => {
      if (chrome.runtime && chrome.runtime.lastError) return;
      applyStorageState(res.isActivated, res.measurementToolEnabled);
    });
  }

  function applyStorageState(isActivated, measurementToolEnabled) {
    state.isActivated = isActivated !== false;
    state.enabled = measurementToolEnabled === true;
    if (state.isActivated && state.enabled) {
      mount();
    } else {
      unmount();
    }
  }

  function handleKeyDown(e) {
    const key = e.key || "";
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && key.toLowerCase() === "a") {
      if (state.isActivated === false) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (hasChromeStorage()) {
        chrome.storage.local.set({ measurementToolEnabled: !state.enabled });
      }
      return;
    }

    if (!state.mounted) return;

    if (key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (hasChromeStorage()) {
        chrome.storage.local.set({ measurementToolEnabled: false });
      }
      return;
    }

    if (isEditableTarget(e.target)) return;

    if (!e.altKey && !e.ctrlKey && !e.metaKey) {
      if (key === "1") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setMode(MODES.RECT);
        return;
      }
      if (key === "2") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setMode(MODES.LINE);
        return;
      }
      if (key === "Delete" || key === "Backspace") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        deleteSelectedOrLatest();
      }
    }
  }

  function setMode(mode) {
    if (state.mode === mode) return;
    state.mode = mode;
    state.interaction = null;
    if (state.canvas) state.canvas.style.cursor = "crosshair";
    updateUI();
    render();
  }

  function clearActiveMode() {
    state.interaction = null;
    if (state.mode === MODES.RECT) {
      state.rects = [];
      state.selectedRectId = null;
    } else {
      state.lines = [];
      state.selectedLineId = null;
    }
    updateUI();
    render();
  }

  function deleteSelectedOrLatest() {
    if (state.mode === MODES.RECT) {
      if (state.rects.length === 0) return;
      if (state.selectedRectId !== null) {
        state.rects = state.rects.filter((r) => r.id !== state.selectedRectId);
        state.selectedRectId = null;
      } else {
        state.rects.pop();
      }
    } else {
      if (state.lines.length === 0) return;
      if (state.selectedLineId !== null) {
        state.lines = state.lines.filter((l) => l.id !== state.selectedLineId);
        state.selectedLineId = null;
      } else {
        state.lines.pop();
      }
    }
    updateUI();
    render();
  }

  function getRectArea(rect) {
    return Math.max(0, rect.w) * Math.max(0, rect.h);
  }

  function getClassifiedRects() {
    if (state.rects.length === 0) {
      return { outer: null, inner: null };
    }
    if (state.rects.length === 1) {
      return { outer: state.rects[0], inner: null };
    }
    const [a, b] = state.rects;
    if (getRectArea(a) >= getRectArea(b)) {
      return { outer: a, inner: b };
    }
    return { outer: b, inner: a };
  }

  function getRectHandles(r) {
    const mx = r.x + r.w / 2;
    const my = r.y + r.h / 2;
    return [
      { name: "nw", x: r.x, y: r.y, cursor: "nwse-resize" },
      { name: "n", x: mx, y: r.y, cursor: "ns-resize" },
      { name: "ne", x: r.x + r.w, y: r.y, cursor: "nesw-resize" },
      { name: "e", x: r.x + r.w, y: my, cursor: "ew-resize" },
      { name: "se", x: r.x + r.w, y: r.y + r.h, cursor: "nwse-resize" },
      { name: "s", x: mx, y: r.y + r.h, cursor: "ns-resize" },
      { name: "sw", x: r.x, y: r.y + r.h, cursor: "nesw-resize" },
      { name: "w", x: r.x, y: my, cursor: "ew-resize" }
    ];
  }

  function hitTestRectHandle(rect, px, py) {
    const handles = getRectHandles(rect);
    for (let i = 0; i < handles.length; i += 1) {
      const h = handles[i];
      if (Math.abs(px - h.x) <= HANDLE_HIT_RADIUS && Math.abs(py - h.y) <= HANDLE_HIT_RADIUS) {
        return h;
      }
    }
    return null;
  }

  function isPointInRect(rect, px, py) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function findRectAtPoint(px, py) {
    if (state.selectedRectId !== null) {
      const sel = state.rects.find((r) => r.id === state.selectedRectId);
      if (sel && isPointInRect(sel, px, py)) return sel;
    }
    const { inner, outer } = getClassifiedRects();
    if (inner && isPointInRect(inner, px, py)) return inner;
    if (outer && isPointInRect(outer, px, py)) return outer;
    return null;
  }

  function reduceToCleanFraction(ratio) {
    const clamped = clamp(ratio, 0, 1);
    if (clamped <= 0.0001) return { num: 0, den: 1 };
    if (clamped >= 0.9999) return { num: 1, den: 1 };

    let best = null;
    for (let i = 0; i < CLEAN_DENOMS.length; i += 1) {
      const d = CLEAN_DENOMS[i];
      const n = Math.round(clamped * d);
      if (n <= 0 || n >= d) continue;
      const err = Math.abs(clamped - n / d);
      if (err <= 0.015) {
        const g = gcd(n, d);
        const rn = n / g;
        const rd = d / g;
        if (!best || err < best.err - 1e-9 || (Math.abs(err - best.err) <= 1e-9 && rd < best.den)) {
          best = { num: rn, den: rd, err };
        }
      }
    }
    if (best) {
      return { num: best.num, den: best.den };
    }
    const n100 = Math.round(clamped * 100);
    const g100 = gcd(n100, 100);
    return { num: n100 / g100, den: 100 / g100 };
  }

  function getSortedLines() {
    return state.lines.slice().sort((a, b) => a.y - b.y);
  }

  function hitTestLineHandle(line, px, py) {
    if (Math.hypot(px - line.x1, py - line.y) <= HANDLE_HIT_RADIUS) return "left";
    if (Math.hypot(px - line.x2, py - line.y) <= HANDLE_HIT_RADIUS) return "right";
    return null;
  }

  function findLineAtPoint(px, py) {
    if (state.selectedLineId !== null) {
      const sel = state.lines.find((l) => l.id === state.selectedLineId);
      if (sel && Math.abs(py - sel.y) <= LINE_HIT_TOLERANCE && px >= sel.x1 - 4 && px <= sel.x2 + 4) {
        return sel;
      }
    }
    for (let i = state.lines.length - 1; i >= 0; i -= 1) {
      const l = state.lines[i];
      if (Math.abs(py - l.y) <= LINE_HIT_TOLERANCE && px >= l.x1 - 4 && px <= l.x2 + 4) {
        return l;
      }
    }
    return null;
  }

  function createRulerIconSvg() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");

    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("x", "3");
    rect.setAttribute("y", "6");
    rect.setAttribute("width", "18");
    rect.setAttribute("height", "12");
    rect.setAttribute("rx", "2");
    svg.appendChild(rect);

    const ticks = [7, 11, 15, 19];
    for (let i = 0; i < ticks.length; i += 1) {
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", String(ticks[i]));
      line.setAttribute("y1", "6");
      line.setAttribute("x2", String(ticks[i]));
      line.setAttribute("y2", i % 2 === 0 ? "11" : "9");
      svg.appendChild(line);
    }
    return svg;
  }

  function buildControlPanel() {
    const panel = document.createElement("div");
    panel.id = "cm-measure-control-panel";
    panel.className = "cm-measure-card";
    panel.style.zIndex = "2147483647";

    const header = document.createElement("div");
    header.className = "cm-measure-header";

    const headerLeft = document.createElement("div");
    headerLeft.className = "cm-measure-header-left";

    const iconFrame = document.createElement("div");
    iconFrame.className = "cm-measure-icon-frame";
    iconFrame.appendChild(createRulerIconSvg());

    const title = document.createElement("span");
    title.className = "cm-measure-title";
    title.textContent = "Measurement Tool";

    headerLeft.appendChild(iconFrame);
    headerLeft.appendChild(title);

    const statusPill = document.createElement("span");
    statusPill.className = "cm-measure-status-pill";
    statusPill.textContent = "Rect";
    state.statusPill = statusPill;

    header.appendChild(headerLeft);
    header.appendChild(statusPill);

    header.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = panel.getBoundingClientRect();
      state.panelDrag = {
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top
      };
    });

    const statusBanner = document.createElement("div");
    statusBanner.className = "cm-measure-status-banner";
    state.statusBanner = statusBanner;

    const btnGroup = document.createElement("div");
    btnGroup.className = "cm-measure-btn-group";

    const btnRect = document.createElement("button");
    btnRect.type = "button";
    btnRect.id = "cm-btn-rect";
    btnRect.className = "cm-measure-btn";
    btnRect.textContent = "Rect";
    btnRect.addEventListener("click", () => setMode(MODES.RECT));
    state.btnRect = btnRect;

    const btnLine = document.createElement("button");
    btnLine.type = "button";
    btnLine.id = "cm-btn-line";
    btnLine.className = "cm-measure-btn";
    btnLine.textContent = "Line";
    btnLine.addEventListener("click", () => setMode(MODES.LINE));
    state.btnLine = btnLine;

    const btnClear = document.createElement("button");
    btnClear.type = "button";
    btnClear.id = "cm-btn-clear";
    btnClear.className = "cm-measure-btn";
    btnClear.textContent = "Clear";
    btnClear.addEventListener("click", clearActiveMode);
    state.btnClear = btnClear;

    btnGroup.appendChild(btnRect);
    btnGroup.appendChild(btnLine);
    btnGroup.appendChild(btnClear);

    const legend = document.createElement("div");
    legend.className = "cm-measure-legend";
    const legendPairs = [
      ["Alt+A", "Toggle"],
      ["1", "Rect"],
      ["2", "Line"],
      ["Esc", "Close"],
      ["Del", "Remove"]
    ];
    legendPairs.forEach((pair, idx) => {
      if (idx > 0) {
        legend.appendChild(document.createTextNode(" \u00B7 "));
      }
      const item = document.createElement("span");
      item.className = "cm-measure-legend-item";
      const kbd = document.createElement("kbd");
      kbd.className = "cm-kbd";
      kbd.textContent = pair[0];
      item.appendChild(kbd);
      item.appendChild(document.createTextNode(" " + pair[1]));
      legend.appendChild(item);
    });

    panel.appendChild(header);
    panel.appendChild(statusBanner);
    panel.appendChild(btnGroup);
    panel.appendChild(legend);

    if (state.panelPos) {
      panel.style.left = state.panelPos.left + "px";
      panel.style.top = state.panelPos.top + "px";
      panel.style.right = "auto";
    }

    return panel;
  }

  function buildTelemetryCard() {
    const card = document.createElement("div");
    card.id = "cm-measure-telemetry-card";
    card.className = "cm-measure-card";
    card.style.zIndex = "2147483647";

    const body = document.createElement("div");
    body.className = "cm-telemetry-details";
    state.telemetryBody = body;

    const footer = document.createElement("div");
    footer.className = "cm-telemetry-footer";
    state.telemetryFooter = footer;

    card.appendChild(body);
    card.appendChild(footer);
    return card;
  }

  function addTelemetryRow(container, labelText, valueText, options) {
    const opts = options || {};
    const row = document.createElement("div");
    row.className = opts.isRatio ? "cm-telemetry-row cm-telemetry-ratio" : "cm-telemetry-row";

    const label = document.createElement("span");
    label.className = "cm-telemetry-label";
    label.textContent = labelText;

    const value = document.createElement("span");
    value.className = opts.isRatio ? "cm-telemetry-value cm-telemetry-ratio-val" : "cm-telemetry-value";
    if (opts.id) value.id = opts.id;
    value.textContent = valueText;

    row.appendChild(label);
    row.appendChild(value);
    container.appendChild(row);
  }

  function updateUI() {
    if (!state.mounted) return;
    const isRect = state.mode === MODES.RECT;
    state.btnRect.classList.toggle("active", isRect);
    state.btnLine.classList.toggle("active", !isRect);
    state.statusPill.textContent = isRect ? "Rect" : "Line";

    if (isRect) {
      if (state.rects.length === 0) {
        state.statusBanner.textContent = "Drag to draw outer rectangle";
      } else if (state.rects.length === 1) {
        state.statusBanner.textContent = "Drag to draw inner rectangle \u00B7 Click to select";
      } else {
        state.statusBanner.textContent = "Max 2 rectangles reached \u00B7 Click Clear to restart";
      }
    } else {
      state.statusBanner.textContent = "Drag to draw lines \u00B7 Click to select \u00B7 Drag side handles";
    }

    updateTelemetry();
  }

  function updateTelemetry() {
    if (!state.telemetryBody || !state.telemetryFooter) return;
    const body = state.telemetryBody;
    body.innerHTML = "";

    if (state.mode === MODES.RECT) {
      const { outer, inner } = getClassifiedRects();
      const outerArea = outer ? getRectArea(outer) : null;
      const innerArea = inner ? getRectArea(inner) : null;
      const ratioText =
        outerArea && innerArea !== null && outerArea > 0
          ? ((innerArea / outerArea) * 100).toFixed(1) + "%"
          : "\u2014";

      addTelemetryRow(body, "Outer Area", outerArea !== null ? formatArea(outerArea) : "\u2014");
      addTelemetryRow(body, "Inner Area", innerArea !== null ? formatArea(innerArea) : "\u2014");
      addTelemetryRow(body, "Percentage", ratioText, { isRatio: true, id: "cm-tele-ratio" });

      const divider = document.createElement("div");
      divider.className = "cm-telemetry-divider";
      body.appendChild(divider);

      const activeRect =
        state.rects.find((r) => r.id === state.selectedRectId) ||
        inner ||
        outer ||
        null;

      addTelemetryRow(body, "Width", activeRect ? Math.round(activeRect.w) + " px" : "\u2014");
      addTelemetryRow(body, "Height", activeRect ? Math.round(activeRect.h) + " px" : "\u2014");
      addTelemetryRow(body, "Area", activeRect ? formatArea(getRectArea(activeRect)) : "\u2014");

      state.telemetryFooter.textContent = "Drag handles to resize \u00B7 Drag center to move";
    } else {
      const sorted = getSortedLines();
      if (sorted.length < 2) {
        addTelemetryRow(body, "Lines", String(sorted.length));
        addTelemetryRow(body, "Segments", sorted.length === 0 ? "Draw 2+ lines" : "Draw 1+ more line");
      } else {
        const totalSpan = sorted[sorted.length - 1].y - sorted[0].y;
        for (let i = 0; i < sorted.length - 1; i += 1) {
          const gap = sorted[i + 1].y - sorted[i].y;
          const ratio = totalSpan > 0 ? gap / totalSpan : 0;
          const frac = reduceToCleanFraction(ratio);
          const pct = (ratio * 100).toFixed(1) + "%";
          addTelemetryRow(body, "Segment " + (i + 1) + "\u2013" + (i + 2), frac.num + "/" + frac.den + " (" + pct + ")");
        }
      }
      state.telemetryFooter.textContent = "Click a line to select \u00B7 Drag to draw more";
    }
  }

  function resizeCanvas() {
    if (!state.mounted || !state.canvas || !state.ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    state.dpr = dpr;
    state.vw = vw;
    state.vh = vh;
    state.canvas.width = Math.max(1, Math.floor(vw * dpr));
    state.canvas.height = Math.max(1, Math.floor(vh * dpr));
    state.canvas.style.width = "100vw";
    state.canvas.style.height = "100vh";
    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (state.controlPanel && state.panelPos) {
      const maxL = Math.max(0, vw - state.controlPanel.offsetWidth);
      const maxT = Math.max(0, vh - state.controlPanel.offsetHeight);
      state.panelPos.left = clamp(state.panelPos.left, 0, maxL);
      state.panelPos.top = clamp(state.panelPos.top, 0, maxT);
      state.controlPanel.style.left = state.panelPos.left + "px";
      state.controlPanel.style.top = state.panelPos.top + "px";
    }
    render();
  }

  function mount() {
    if (state.mounted) return;

    const host = document.createElement("div");
    host.className = "cm-measure-host";

    const canvas = document.createElement("canvas");
    canvas.id = "cm-measure-canvas";
    canvas.className = "cm-measure-canvas";
    canvas.style.position = "fixed";
    canvas.style.inset = "0";
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";
    canvas.style.zIndex = "2147483644";
    canvas.style.cursor = "crosshair";

    const badgeLayer = document.createElement("div");
    badgeLayer.className = "cm-measure-badge-layer";
    badgeLayer.style.zIndex = "2147483645";
    badgeLayer.style.pointerEvents = "none";

    const controlPanel = buildControlPanel();
    const telemetryCard = buildTelemetryCard();

    host.appendChild(canvas);
    host.appendChild(badgeLayer);
    host.appendChild(controlPanel);
    host.appendChild(telemetryCard);

    (document.documentElement || document.body).appendChild(host);

    state.host = host;
    state.canvas = canvas;
    state.ctx = canvas.getContext("2d");
    state.badgeLayer = badgeLayer;
    state.controlPanel = controlPanel;
    state.telemetryCard = telemetryCard;
    state.mounted = true;

    canvas.addEventListener("mousedown", handleCanvasMouseDown);
    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("resize", resizeCanvas);

    resizeCanvas();
    updateUI();
    render();
  }

  function unmount() {
    if (!state.mounted) return;

    if (state.canvas) {
      state.canvas.removeEventListener("mousedown", handleCanvasMouseDown);
    }
    window.removeEventListener("mousemove", handleWindowMouseMove);
    window.removeEventListener("mouseup", handleWindowMouseUp);
    window.removeEventListener("resize", resizeCanvas);

    if (state.host && state.host.parentNode) {
      state.host.parentNode.removeChild(state.host);
    }

    state.host = null;
    state.canvas = null;
    state.ctx = null;
    state.badgeLayer = null;
    state.controlPanel = null;
    state.telemetryCard = null;
    state.statusPill = null;
    state.statusBanner = null;
    state.btnRect = null;
    state.btnLine = null;
    state.btnClear = null;
    state.telemetryBody = null;
    state.telemetryFooter = null;
    state.interaction = null;
    state.panelDrag = null;
    state.mounted = false;
  }

  function handleCanvasMouseDown(e) {
    if (e.button !== 0 || !state.mounted) return;
    e.preventDefault();
    const px = e.clientX;
    const py = e.clientY;

    if (state.mode === MODES.RECT) {
      if (state.selectedRectId !== null) {
        const sel = state.rects.find((r) => r.id === state.selectedRectId);
        if (sel) {
          const handle = hitTestRectHandle(sel, px, py);
          if (handle) {
            state.interaction = {
              type: "resize-rect",
              rectId: sel.id,
              handle: handle.name,
              startX: px,
              startY: py,
              orig: { x: sel.x, y: sel.y, w: sel.w, h: sel.h }
            };
            return;
          }
        }
      }

      const hitRect = findRectAtPoint(px, py);
      if (hitRect) {
        if (state.rects.length === 1 && state.selectedRectId === null) {
          state.interaction = {
            type: "pending-rect-inside",
            rectId: hitRect.id,
            startX: px,
            startY: py
          };
          return;
        }
        state.selectedRectId = hitRect.id;
        state.interaction = {
          type: "move-rect",
          rectId: hitRect.id,
          startX: px,
          startY: py,
          origX: hitRect.x,
          origY: hitRect.y
        };
        updateUI();
        render();
        return;
      }

      if (state.rects.length < 2) {
        state.selectedRectId = null;
        const newRect = { id: state.nextId++, x: px, y: py, w: 0, h: 0 };
        state.rects.push(newRect);
        state.interaction = {
          type: "draw-rect",
          rectId: newRect.id,
          startX: px,
          startY: py
        };
        updateUI();
        render();
      } else {
        state.selectedRectId = null;
        updateUI();
        render();
      }
      return;
    }

    if (state.selectedLineId !== null) {
      const selLine = state.lines.find((l) => l.id === state.selectedLineId);
      if (selLine) {
        const side = hitTestLineHandle(selLine, px, py);
        if (side) {
          state.interaction = {
            type: "resize-line",
            lineId: selLine.id,
            side,
            startX: px,
            origX1: selLine.x1,
            origX2: selLine.x2
          };
          return;
        }
      }
    }

    const hitLine = findLineAtPoint(px, py);
    if (hitLine) {
      state.selectedLineId = hitLine.id;
      state.interaction = {
        type: "move-line",
        lineId: hitLine.id,
        startX: px,
        startY: py,
        origX1: hitLine.x1,
        origX2: hitLine.x2,
        origY: hitLine.y
      };
      updateUI();
      render();
      return;
    }

    const newLine = { id: state.nextId++, x1: px, x2: px, y: clamp(py, 0, state.vh) };
    state.lines.push(newLine);
    state.selectedLineId = newLine.id;
    state.interaction = {
      type: "draw-line",
      lineId: newLine.id,
      startX: px,
      startY: py
    };
    updateUI();
    render();
  }

  function handleWindowMouseMove(e) {
    if (!state.mounted) return;
    const px = clamp(e.clientX, 0, state.vw);
    const py = clamp(e.clientY, 0, state.vh);

    if (state.panelDrag && state.controlPanel) {
      const maxL = Math.max(0, state.vw - state.controlPanel.offsetWidth);
      const maxT = Math.max(0, state.vh - state.controlPanel.offsetHeight);
      const left = clamp(e.clientX - state.panelDrag.offsetX, 0, maxL);
      const top = clamp(e.clientY - state.panelDrag.offsetY, 0, maxT);
      state.panelPos = { left, top };
      state.controlPanel.style.left = left + "px";
      state.controlPanel.style.top = top + "px";
      state.controlPanel.style.right = "auto";
      return;
    }

    if (!state.interaction) {
      updateHoverCursor(px, py);
      return;
    }

    const inter = state.interaction;
    if (inter.type === "pending-rect-inside") {
      if (Math.hypot(px - inter.startX, py - inter.startY) > DRAG_THRESHOLD) {
        const newRect = {
          id: state.nextId++,
          x: Math.min(inter.startX, px),
          y: Math.min(inter.startY, py),
          w: Math.abs(px - inter.startX),
          h: Math.abs(py - inter.startY)
        };
        state.rects.push(newRect);
        state.selectedRectId = null;
        state.interaction = {
          type: "draw-rect",
          rectId: newRect.id,
          startX: inter.startX,
          startY: inter.startY
        };
        updateUI();
        render();
      }
      return;
    }

    if (inter.type === "draw-rect") {
      const rect = state.rects.find((r) => r.id === inter.rectId);
      if (!rect) return;
      rect.x = Math.min(inter.startX, px);
      rect.y = Math.min(inter.startY, py);
      rect.w = Math.abs(px - inter.startX);
      rect.h = Math.abs(py - inter.startY);
      updateTelemetry();
      render();
      return;
    }

    if (inter.type === "move-rect") {
      const rect = state.rects.find((r) => r.id === inter.rectId);
      if (!rect) return;
      const dx = px - inter.startX;
      const dy = py - inter.startY;
      rect.x = clamp(inter.origX + dx, 0, Math.max(0, state.vw - rect.w));
      rect.y = clamp(inter.origY + dy, 0, Math.max(0, state.vh - rect.h));
      updateTelemetry();
      render();
      return;
    }

    if (inter.type === "resize-rect") {
      const rect = state.rects.find((r) => r.id === inter.rectId);
      if (!rect) return;
      const o = inter.orig;
      let left = o.x;
      let top = o.y;
      let right = o.x + o.w;
      let bottom = o.y + o.h;
      const h = inter.handle;

      if (h.includes("w")) left = Math.min(px, right - MIN_RECT_SIZE);
      if (h.includes("e")) right = Math.max(px, left + MIN_RECT_SIZE);
      if (h.includes("n")) top = Math.min(py, bottom - MIN_RECT_SIZE);
      if (h.includes("s")) bottom = Math.max(py, top + MIN_RECT_SIZE);

      rect.x = left;
      rect.y = top;
      rect.w = right - left;
      rect.h = bottom - top;
      updateTelemetry();
      render();
      return;
    }

    if (inter.type === "draw-line") {
      const line = state.lines.find((l) => l.id === inter.lineId);
      if (!line) return;
      line.x1 = Math.min(inter.startX, px);
      line.x2 = Math.max(inter.startX, px);
      updateTelemetry();
      render();
      return;
    }

    if (inter.type === "move-line") {
      const line = state.lines.find((l) => l.id === inter.lineId);
      if (!line) return;
      const dx = px - inter.startX;
      const dy = py - inter.startY;
      const width = inter.origX2 - inter.origX1;
      const nx1 = clamp(inter.origX1 + dx, 0, Math.max(0, state.vw - width));
      line.x1 = nx1;
      line.x2 = nx1 + width;
      line.y = clamp(inter.origY + dy, 0, state.vh);
      updateTelemetry();
      render();
      return;
    }

    if (inter.type === "resize-line") {
      const line = state.lines.find((l) => l.id === inter.lineId);
      if (!line) return;
      if (inter.side === "left") {
        line.x1 = clamp(px, 0, line.x2 - MIN_LINE_WIDTH);
      } else {
        line.x2 = clamp(px, line.x1 + MIN_LINE_WIDTH, state.vw);
      }
      updateTelemetry();
      render();
    }
  }

  function handleWindowMouseUp(e) {
    if (state.panelDrag) {
      state.panelDrag = null;
      return;
    }
    if (!state.mounted || !state.interaction) return;

    const inter = state.interaction;
    state.interaction = null;

    if (inter.type === "pending-rect-inside") {
      state.selectedRectId = inter.rectId;
      updateUI();
      render();
      return;
    }

    if (inter.type === "draw-rect") {
      const rect = state.rects.find((r) => r.id === inter.rectId);
      if (!rect || rect.w < MIN_RECT_SIZE || rect.h < MIN_RECT_SIZE) {
        state.rects = state.rects.filter((r) => r.id !== inter.rectId);
      } else if (state.rects.length === 1) {
        state.selectedRectId = null;
      } else {
        state.selectedRectId = rect.id;
      }
      updateUI();
      render();
      return;
    }

    if (inter.type === "draw-line") {
      const line = state.lines.find((l) => l.id === inter.lineId);
      if (line && Math.abs(e.clientX - inter.startX) <= DRAG_THRESHOLD) {
        const half = LINE_DEFAULT_WIDTH / 2;
        const x1 = clamp(inter.startX - half, 0, Math.max(0, state.vw - LINE_DEFAULT_WIDTH));
        line.x1 = x1;
        line.x2 = Math.min(state.vw, x1 + LINE_DEFAULT_WIDTH);
      }
      updateUI();
      render();
    }
  }

  function updateHoverCursor(px, py) {
    if (!state.canvas) return;
    if (state.mode === MODES.RECT) {
      if (state.selectedRectId !== null) {
        const sel = state.rects.find((r) => r.id === state.selectedRectId);
        if (sel) {
          const handle = hitTestRectHandle(sel, px, py);
          if (handle) {
            state.canvas.style.cursor = handle.cursor;
            return;
          }
        }
      }
      const hitRect = findRectAtPoint(px, py);
      if (hitRect && (state.rects.length === 2 || hitRect.id === state.selectedRectId)) {
        state.canvas.style.cursor = "move";
        return;
      }
      if (hitRect && state.rects.length === 1) {
        state.canvas.style.cursor = "crosshair";
        return;
      }
      state.canvas.style.cursor = state.rects.length >= 2 ? "default" : "crosshair";
    } else {
      if (state.selectedLineId !== null) {
        const selLine = state.lines.find((l) => l.id === state.selectedLineId);
        if (selLine && hitTestLineHandle(selLine, px, py)) {
          state.canvas.style.cursor = "ew-resize";
          return;
        }
      }
      const hitLine = findLineAtPoint(px, py);
      state.canvas.style.cursor = hitLine ? "move" : "crosshair";
    }
  }

  function drawPillBadge(ctx, cx, cy, text) {
    ctx.save();
    ctx.font = "700 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const metrics = ctx.measureText(text);
    const padX = 10;
    const w = metrics.width + padX * 2;
    const h = 24;
    const x = cx - w / 2;
    const y = cy - h / 2;
    const r = h / 2;

    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  function renderRects(ctx) {
    const { outer, inner } = getClassifiedRects();
    const drawOrder = [];
    if (outer) drawOrder.push({ rect: outer, isInner: false });
    if (inner) drawOrder.push({ rect: inner, isInner: true });

    for (let i = 0; i < drawOrder.length; i += 1) {
      const { rect, isInner } = drawOrder[i];
      const isSelected = rect.id === state.selectedRectId;
      ctx.save();
      ctx.fillStyle = isInner ? "rgba(250, 204, 21, 0.14)" : "rgba(56, 189, 248, 0.10)";
      ctx.strokeStyle = isInner ? "#facc15" : "#38bdf8";
      ctx.lineWidth = isSelected ? 2.5 : 2;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

      if (isSelected) {
        const handles = getRectHandles(rect);
        for (let j = 0; j < handles.length; j += 1) {
          const h = handles[j];
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = isInner ? "#facc15" : "#38bdf8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.rect(h.x - HANDLE_RADIUS, h.y - HANDLE_RADIUS, HANDLE_RADIUS * 2, HANDLE_RADIUS * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (outer && inner) {
      const outerArea = getRectArea(outer);
      const innerArea = getRectArea(inner);
      if (outerArea > 0) {
        const pct = ((innerArea / outerArea) * 100).toFixed(1) + "%";
        drawPillBadge(ctx, inner.x + inner.w / 2, inner.y + inner.h / 2, pct);
      }
    }
  }

  function renderLines(ctx) {
    for (let i = 0; i < state.lines.length; i += 1) {
      const line = state.lines[i];
      const isSelected = line.id === state.selectedLineId;
      ctx.save();
      if (isSelected) {
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 10;
      }
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = isSelected ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(line.x1, line.y);
      ctx.lineTo(line.x2, line.y);
      ctx.stroke();

      ctx.shadowBlur = 0;
      const ends = [line.x1, line.x2];
      for (let j = 0; j < ends.length; j += 1) {
        ctx.beginPath();
        ctx.arc(ends[j], line.y, HANDLE_RADIUS, 0, Math.PI * 2);
        if (isSelected) {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = "#ef4444";
          ctx.fill();
        }
      }
      ctx.restore();
    }

    if (!state.badgeLayer) return;
    state.badgeLayer.innerHTML = "";
    const sorted = getSortedLines();
    if (sorted.length < 2) return;

    const totalSpan = sorted[sorted.length - 1].y - sorted[0].y;
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const a = sorted[i];
      const b = sorted[i + 1];
      const gap = b.y - a.y;
      const ratio = totalSpan > 0 ? gap / totalSpan : 0;
      const frac = reduceToCleanFraction(ratio);

      const overlapLeft = Math.max(a.x1, b.x1);
      const overlapRight = Math.min(a.x2, b.x2);
      const cx =
        overlapLeft <= overlapRight
          ? (overlapLeft + overlapRight) / 2
          : ((a.x1 + a.x2) / 2 + (b.x1 + b.x2) / 2) / 2;
      const cy = (a.y + b.y) / 2;

      const badge = document.createElement("div");
      badge.className = "cm-fraction-badge";
      badge.style.left = cx + "px";
      badge.style.top = cy + "px";

      const numSpan = document.createElement("span");
      numSpan.textContent = String(frac.num);
      const barSpan = document.createElement("span");
      barSpan.style.width = "100%";
      barSpan.style.height = "1px";
      barSpan.style.background = "currentColor";
      barSpan.style.display = "block";
      barSpan.style.margin = "1px 0";
      const denSpan = document.createElement("span");
      denSpan.textContent = String(frac.den);

      badge.appendChild(numSpan);
      badge.appendChild(barSpan);
      badge.appendChild(denSpan);
      state.badgeLayer.appendChild(badge);
    }
  }

  function render() {
    if (!state.mounted || !state.ctx) return;
    state.ctx.clearRect(0, 0, state.vw, state.vh);
    if (state.badgeLayer) state.badgeLayer.innerHTML = "";

    if (state.mode === MODES.RECT) {
      renderRects(state.ctx);
    } else {
      renderLines(state.ctx);
    }
  }

  function init() {
    window.addEventListener("keydown", handleKeyDown, true);
    if (hasChromeStorage()) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== "local") return;
        if ("isActivated" in changes || "measurementToolEnabled" in changes) {
          syncFromStorage();
        }
      });
      syncFromStorage();
    }
  }

  init();
})();
