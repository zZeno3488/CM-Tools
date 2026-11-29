let auditOverrideEnabled = false;
let customWorkingTime = "";
let customWorkingVolume = "";

function loadOverrideSettings() {
  chrome.storage.local.get(
    ["enableAuditDataOverride", "customWorkingTime", "customWorkingVolume"],
    (res) => {
      auditOverrideEnabled = res.enableAuditDataOverride === true;
      customWorkingTime = (res.customWorkingTime || "").trim();
      customWorkingVolume = (res.customWorkingVolume || "").trim();
      applyAuditDataOverride();
    }
  );
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (
    changes.enableAuditDataOverride ||
    changes.customWorkingTime ||
    changes.customWorkingVolume
  ) {
    loadOverrideSettings();
  }
});

function setCellText(cell, newText) {
  if (!cell) return;
  if (cell.textContent.trim() !== newText) {
    cell.textContent = newText;
  }
}

function updateTableColumns(headers, rows) {
  let wtIdx = -1;
  let wvIdx = -1;

  headers.forEach((th, idx) => {
    const label = th.textContent.replace(/\s+/g, " ").trim().toLowerCase();
    if (label === "working time") wtIdx = idx;
    if (label === "working volume") wvIdx = idx;
  });

  if (wtIdx === -1 && wvIdx === -1) return;

  rows.forEach((tr) => {
    const cells = Array.from(tr.querySelectorAll("td"));
    if (!cells.length) return;

    if (wtIdx !== -1 && cells[wtIdx]) {
      const cell = cells[wtIdx];
      if (cell.dataset.cmOrigWt === undefined) {
        cell.dataset.cmOrigWt = cell.textContent.trim();
      }
      if (auditOverrideEnabled && customWorkingTime !== "") {
        setCellText(cell, customWorkingTime);
      } else if (!auditOverrideEnabled && cell.dataset.cmOrigWt !== undefined) {
        setCellText(cell, cell.dataset.cmOrigWt);
      }
    }

    if (wvIdx !== -1 && cells[wvIdx]) {
      const cell = cells[wvIdx];
      if (cell.dataset.cmOrigWv === undefined) {
        cell.dataset.cmOrigWv = cell.textContent.trim();
      }
      if (auditOverrideEnabled && customWorkingVolume !== "") {
        setCellText(cell, customWorkingVolume);
      } else if (!auditOverrideEnabled && cell.dataset.cmOrigWv !== undefined) {
        setCellText(cell, cell.dataset.cmOrigWv);
      }
    }
  });
}

let isApplying = false;
function applyAuditDataOverride() {
  if (isApplying) return;
  isApplying = true;
  try {
    // Handle standard single-table layouts
    document.querySelectorAll("table").forEach((table) => {
      const headers = Array.from(table.querySelectorAll("thead th"));
      const rows = Array.from(table.querySelectorAll("tbody tr"));
      if (headers.length && rows.length) {
        updateTableColumns(headers, rows);
      }
    });

    // Handle split Ant Design / Element UI tables (separate header and body tables)
    document.querySelectorAll(".ant-table, .el-table").forEach((wrapper) => {
      const headers = Array.from(wrapper.querySelectorAll("thead th"));
      const rows = Array.from(wrapper.querySelectorAll("tbody tr"));
      if (headers.length && rows.length) {
        updateTableColumns(headers, rows);
      }
    });
  } finally {
    isApplying = false;
  }
}

const observer = new MutationObserver(() => {
  if (auditOverrideEnabled && !isApplying) {
    applyAuditDataOverride();
  }
});

if (document.body) {
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
} else {
  document.addEventListener("DOMContentLoaded", () => {
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}

loadOverrideSettings();
