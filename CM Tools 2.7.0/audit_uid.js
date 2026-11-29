let isAuditToolActive = false;
let returnWaShortcut = "Alt+w";

chrome.storage.local.get(["enableWaUid", "keyReturnWa"], (res) => {
  isAuditToolActive = res.enableWaUid !== false;
  if (res.keyReturnWa) returnWaShortcut = res.keyReturnWa;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") {
    if (changes.enableWaUid || changes.keyReturnWa) {
      chrome.storage.local.get(["enableWaUid", "keyReturnWa"], (res) => {
        isAuditToolActive = res.enableWaUid !== false;
        returnWaShortcut = res.keyReturnWa || "Alt+w";
      });
    }
  }
});

function setNativeValue(element, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(element, "value")?.set;
  const prototype = Object.getPrototypeOf(element);
  const prototypeValueSetter = prototype
    ? Object.getOwnPropertyDescriptor(prototype, "value")?.set
    : null;

  if (valueSetter && valueSetter !== prototypeValueSetter) {
    prototypeValueSetter.call(element, value);
  } else if (valueSetter) {
    valueSetter.call(element, value);
  } else {
    element.value = value;
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function slowScrollDown(distance = 550, duration = 1200) {
  const start = window.scrollY;
  const startTime = performance.now();

  function step(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const ease = progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    window.scrollTo(0, start + distance * ease);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function findUidInput() {
  const labels = Array.from(document.querySelectorAll("label, span, div"));
  const uidLabel = labels.find(el => el.textContent.trim() === "UID");
  if (uidLabel) {
    const formItem = uidLabel.closest(".el-form-item, .ant-form-item, div");
    if (formItem) {
      const input = formItem.querySelector("input");
      if (input) return input;
    }
  }
  return document.querySelector('input[placeholder*="UID" i]');
}

function findEnquiryButton() {
  const buttons = Array.from(document.querySelectorAll("button"));
  return buttons.find(btn => btn.textContent.trim().toLowerCase() === "enquiry");
}

function runAuditSequence(uid) {
  if (!isAuditToolActive) return;

  window.scrollTo({ top: 0, behavior: "instant" });
  const uidInput = findUidInput();
  const enquiryBtn = findEnquiryButton();

  if (!uidInput) return;

  uidInput.focus();
  setNativeValue(uidInput, uid);

  setTimeout(() => {
    if (enquiryBtn) enquiryBtn.click();
    setTimeout(() => slowScrollDown(550, 1200), 600);
  }, 150);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "CM_EXECUTE_AUDIT" && message.uid) {
    runAuditSequence(message.uid);
  }
});

function matchesShortcut(e, shortcut) {
  if (!shortcut) return false;
  const parts = shortcut.split("+");
  const targetKey = parts[parts.length - 1];
  const needAlt = parts.includes("Alt");
  const needCtrl = parts.includes("Ctrl");
  const needShift = parts.includes("Shift");

  if (e.altKey !== needAlt || e.ctrlKey !== needCtrl || e.shiftKey !== needShift) {
    return false;
  }
  return e.key.toLowerCase() === targetKey.toLowerCase();
}

document.addEventListener("keydown", (e) => {
  if (!isAuditToolActive) return;

  const hasModifier = e.altKey || e.ctrlKey;
  const activeTag = document.activeElement?.tagName;
  const isTyping = ["INPUT", "TEXTAREA"].includes(activeTag) || document.activeElement?.isContentEditable;
  if (!hasModifier && isTyping && e.key !== "Escape") return;

  if (matchesShortcut(e, returnWaShortcut)) {
    e.preventDefault();
    chrome.runtime.sendMessage({ action: "CM_RETURN_TO_WHATSAPP" });
  }
});
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enableWaUid) {
    isAuditToolActive = changes.enableWaUid.newValue !== false;
  }
});

function setNativeValue(element, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(element, "value")?.set;
  const prototype = Object.getPrototypeOf(element);
  const prototypeValueSetter = prototype
    ? Object.getOwnPropertyDescriptor(prototype, "value")?.set
    : null;

  if (valueSetter && valueSetter !== prototypeValueSetter) {
    prototypeValueSetter.call(element, value);
  } else if (valueSetter) {
    valueSetter.call(element, value);
  } else {
    element.value = value;
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function slowScrollDown(distance = 550, duration = 1200) {
  const start = window.scrollY;
  const startTime = performance.now();

  function step(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const ease = progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    window.scrollTo(0, start + distance * ease);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function findUidInput() {
  const labels = Array.from(document.querySelectorAll("label, span, div"));
  const uidLabel = labels.find(el => el.textContent.trim() === "UID");
  if (uidLabel) {
    const formItem = uidLabel.closest(".el-form-item, .ant-form-item, div");
    if (formItem) {
      const input = formItem.querySelector("input");
      if (input) return input;
    }
  }
  return document.querySelector('input[placeholder*="UID" i]');
}

function findEnquiryButton() {
  const buttons = Array.from(document.querySelectorAll("button"));
  return buttons.find(btn => btn.textContent.trim().toLowerCase() === "enquiry");
}

function runAuditSequence(uid) {
  if (!isAuditToolActive) return;

  window.scrollTo({ top: 0, behavior: "instant" });
  const uidInput = findUidInput();
  const enquiryBtn = findEnquiryButton();

  if (!uidInput) return;

  uidInput.focus();
  setNativeValue(uidInput, uid);

  setTimeout(() => {
    if (enquiryBtn) enquiryBtn.click();
    setTimeout(() => slowScrollDown(550, 1200), 600);
  }, 150);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "CM_EXECUTE_AUDIT" && message.uid) {
    runAuditSequence(message.uid);
  }
});

document.addEventListener("keydown", (e) => {
  if (!isAuditToolActive) return;

  if (e.altKey && e.key.toLowerCase() === "w") {
    e.preventDefault();
    chrome.runtime.sendMessage({ action: "CM_RETURN_TO_WHATSAPP" });
  }
});
