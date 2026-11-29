let isWaToolActive = false;

chrome.storage.local.get(["enableWaUid"], (res) => {
  isWaToolActive = res.enableWaUid !== false;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enableWaUid) {
    isWaToolActive = changes.enableWaUid.newValue !== false;
  }
});

document.addEventListener("click", (e) => {
  if (!isWaToolActive) return;

  const link = e.target.closest("a");
  if (!link) return;

  const rawText = link.innerText.trim();
  const cleanUid = rawText.replace(/\D/g, "");

  if (cleanUid.length >= 7 && cleanUid.length <= 12 && link.closest("#main")) {
    e.preventDefault();
    e.stopPropagation();

    navigator.clipboard.writeText(cleanUid).catch(() => {});

    chrome.runtime.sendMessage({
      action: "CM_SEARCH_UID",
      uid: cleanUid
    });
  }
}, true);
