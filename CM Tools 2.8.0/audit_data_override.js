let enableWT = false;
let enableWV = false;
let targetWT = "8.00h";
let targetWV = "1000";
let overrideInterval = null;
let isObserverActive = false;

function restoreOverriddenCells() {
  document.querySelectorAll("td[data-cm-orig-wt]").forEach((cell) => {
    const orig = cell.dataset.cmOrigWt;
    if (orig !== undefined && cell.textContent.trim() !== orig) {
      cell.textContent = orig;
    }
    delete cell.dataset.cmOrigWt;
  });
  document.querySelectorAll("td[data-cm-orig-wv]").forEach((cell) => {
    const orig = cell.dataset.cmOrigWv;
    if (orig !== undefined && cell.textContent.trim() !== orig) {
      cell.textContent = orig;
    }
    delete cell.dataset.cmOrigWv;
  });
}

function loadAuditOverrideConfig() {
  chrome.storage.local.get(
    ["enableWorkingTime", "enableWorkingVolume", "customWorkingTime", "customWorkingVolume"],
    (res) => {
      enableWT = res.enableWorkingTime === true;
      enableWV = res.enableWorkingVolume === true;
      targetWT = (res.customWorkingTime !== undefined && res.customWorkingTime !== "") ? String(res.customWorkingTime).trim() : "8.00h";
      targetWV = (res.customWorkingVolume !== undefined && res.customWorkingVolume !== "") ? String(res.customWorkingVolume).trim() : "1000";
      if (enableWT || enableWV) {
        startAuditOverrideMonitoring();
        applyAuditDataOverride();
      } else {
        stopAuditOverrideMonitoring();
        restoreOverriddenCells();
      }
    }
  );
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") {
    if (
      changes.enableWorkingTime ||
      changes.enableWorkingVolume ||
      changes.customWorkingTime ||
      changes.customWorkingVolume
    ) {
      loadAuditOverrideConfig();
    }
  }
});

function formatWorkingTimeValue(val) {
  if (!val) return "8.00h";
  return /h$/i.test(val) ? val : val + "h";
}

function updateAuditRowCells(tr, wtIdx, wvIdx) {
  const cells = tr.querySelectorAll("td");
  if (!cells || cells.length < 4) return;

  const wtCell = cells[wtIdx];
  const wvCell = cells[wvIdx];

  if (wtCell) {
    const currentText = wtCell.textContent.trim();
    const formattedWT = formatWorkingTimeValue(targetWT);
    if (wtCell.dataset.cmOrigWt === undefined && currentText !== formattedWT && currentText !== targetWT) {
      wtCell.dataset.cmOrigWt = currentText;
    }
    if (enableWT && targetWT !== "") {
      if (currentText !== formattedWT && currentText !== targetWT) {
        wtCell.textContent = formattedWT;
      }
    } else if (!enableWT && wtCell.dataset.cmOrigWt !== undefined) {
      if (currentText !== wtCell.dataset.cmOrigWt) {
        wtCell.textContent = wtCell.dataset.cmOrigWt;
      }
    }
  }

  if (wvCell) {
    const currentText = wvCell.textContent.trim();
    if (wvCell.dataset.cmOrigWv === undefined && currentText !== targetWV) {
      wvCell.dataset.cmOrigWv = currentText;
    }
    if (enableWV && targetWV !== "") {
      if (currentText !== targetWV) {
        wvCell.textContent = targetWV;
      }
    } else if (!enableWV && wvCell.dataset.cmOrigWv !== undefined) {
      if (currentText !== wvCell.dataset.cmOrigWv) {
        wvCell.textContent = wvCell.dataset.cmOrigWv;
      }
    }
  }
}

let isApplyingOverride = false;
function applyAuditDataOverride() {
  if (!enableWT && !enableWV) return;
  if (isApplyingOverride) return;
  isApplyingOverride = true;
  try {
    const allTables = document.querySelectorAll(".ant-table, .el-table, table");
    allTables.forEach((container) => {
      const headers = Array.from(container.querySelectorAll("th"));
      if (!headers.length) return;

      let wtIdx = -1;
      let wvIdx = -1;
      headers.forEach((th, idx) => {
        const text = th.textContent.replace(/\s+/g, " ").trim().toLowerCase();
        if (text.includes("working time")) wtIdx = idx;
        if (text.includes("working volume")) wvIdx = idx;
      });

      if (wtIdx !== -1 || wvIdx !== -1) {
        const finalWtIdx = wtIdx !== -1 ? wtIdx : 2;
        const finalWvIdx = wvIdx !== -1 ? wvIdx : 3;
        const rows = container.querySelectorAll("tbody.ant-table-tbody > tr.ant-table-row, tbody > tr");
        rows.forEach((tr) => updateAuditRowCells(tr, finalWtIdx, finalWvIdx));
      }
    });

    document.querySelectorAll("tbody.ant-table-tbody > tr.ant-table-row").forEach((tr) => {
      const cells = tr.querySelectorAll("td");
      if (cells.length === 4) {
        const col1Text = cells[1].textContent.trim().toLowerCase();
        const col2Text = cells[2].textContent.trim();
        if (col1Text === "all" || col1Text.includes("audit") || /^\d+(\.\d+)?h$/i.test(col2Text)) {
          updateAuditRowCells(tr, 2, 3);
        }
      }
    });
  } finally {
    isApplyingOverride = false;
  }
}

const auditObserver = new MutationObserver(() => {
  if (!isApplyingOverride) {
    applyAuditDataOverride();
  }
});

function startAuditOverrideMonitoring() {
  if (!isObserverActive && document.documentElement) {
    auditObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true
    });
    isObserverActive = true;
  }
  if (!overrideInterval) {
    overrideInterval = setInterval(applyAuditDataOverride, 500);
  }
}

function stopAuditOverrideMonitoring() {
  if (isObserverActive) {
    auditObserver.disconnect();
    isObserverActive = false;
  }
  if (overrideInterval) {
    clearInterval(overrideInterval);
    overrideInterval = null;
  }
}

loadAuditOverrideConfig();
