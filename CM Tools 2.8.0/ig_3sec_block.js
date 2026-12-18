(function () {
    'use strict';

    const CM_EXT_SELECTOR = [
        '#cm-redline-alert',
        '#countdown-timer',
        '#summary-box',
        '#live-pending-widget',
        '#large-pending-alert',
        '#cm-digital-clock',
        '#cm-health-reminder',
        '#cm-measure-canvas',
        '#cm-measure-control-panel',
        '#cm-measure-telemetry-card',
        '#audit-grid-canvas',
        '.tag-label',
        '.cm-text-highlight'
    ].join(', ');

    let lockConfig = {
        "Ignore": true,
        "Punish": true,
        "Tiered Punishment": true,
        "Screen Shield": true,
        "Not meeting the punish requirements": true
    };

    // Store the live duration globally, default to 5000ms
    let currentLockDuration = 5000;

    chrome.storage.local.get({
        lockIgnore: true,
        lockPunish: true,
        lockTiered: true,
        lockShield: true,
        lockNotMeeting: true,
        lockDuration: 5
    }, (res) => {
        lockConfig["Ignore"] = res.lockIgnore;
        lockConfig["Punish"] = res.lockPunish;
        lockConfig["Tiered Punishment"] = res.lockTiered;
        lockConfig["Not meeting the punish requirements"] = res.lockNotMeeting !== false;
        lockConfig["Screen Shield"] = res.lockShield;

        currentLockDuration = (res.lockDuration || 5) * 1000;
    });

    // Constantly listen for live changes applied inside the popup menu
    chrome.storage.onChanged.addListener((changes) => {
        if (changes.lockIgnore) lockConfig["Ignore"] = changes.lockIgnore.newValue;
        if (changes.lockPunish) lockConfig["Punish"] = changes.lockPunish.newValue;
        if (changes.lockTiered) lockConfig["Tiered Punishment"] = changes.lockTiered.newValue;
        if (changes.lockShield) lockConfig["Screen Shield"] = changes.lockShield.newValue;
        if (changes.lockNotMeeting) lockConfig["Not meeting the punish requirements"] = changes.lockNotMeeting.newValue !== false;

        if (changes.lockDuration) currentLockDuration = (changes.lockDuration.newValue || 5) * 1000;
    });

    const TARGET_SELECTOR = '.cv-bigo-figure:not(.gray)';
    const EXACT_LABEL_MAP = {
        'ignore': 'Ignore',
        'punish': 'Punish',
        'tiered punishment': 'Tiered Punishment',
        'screen shield': 'Screen Shield'
    };

    let activeFigureEl = null;
    let activeFigureSrc = null;
    let observerTimer = null;
    let isUpdatingLockout = false;

    function isExtensionNode(node) {
        if (!node) return false;
        const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
        if (!el || typeof el.closest !== 'function') return false;
        return Boolean(el.closest(CM_EXT_SELECTOR));
    }

    function isExtensionMutation(mutations) {
        if (!mutations || mutations.length === 0) return true;
        for (let i = 0; i < mutations.length; i++) {
            const m = mutations[i];
            if (isExtensionNode(m.target)) continue;
            if (m.type === 'childList') {
                const added = m.addedNodes;
                const removed = m.removedNodes;
                if (added.length === 0 && removed.length === 0) continue;
                let allExt = true;
                for (let j = 0; j < added.length; j++) {
                    if (!isExtensionNode(added[j])) { allExt = false; break; }
                }
                if (allExt) {
                    for (let j = 0; j < removed.length; j++) {
                        if (!isExtensionNode(removed[j])) { allExt = false; break; }
                    }
                }
                if (allExt) continue;
            }
            return false;
        }
        return true;
    }

    function getMatchedButtons() {
        const matched = {};
        const allButtons = document.querySelectorAll('button');
        for (let i = 0; i < allButtons.length; i++) {
            const btn = allButtons[i];
            const text = btn.innerText ? btn.innerText.trim().toLowerCase() : '';

            if (!matched["Not meeting the punish requirements"] &&
                (btn.classList.contains('color_green_dark') || text.includes('not meeting the punish requirements'))) {
                matched["Not meeting the punish requirements"] = btn;
                continue;
            }

            const label = EXACT_LABEL_MAP[text];
            if (label && !matched[label]) {
                matched[label] = btn;
            }
        }
        return matched;
    }

    function applyLock(btn, buttonName) {
        if (!btn) return;

        const isLocked = lockConfig[buttonName] || false;

        // Skip if the user turned the toggle off for this specific button
        if (!isLocked) return;

        if (!btn.dataset.lockStatus) {
            btn.dataset.lockStatus = 'locked';
            btn.disabled = true;
            btn.style.opacity = '0.6';
            btn.style.cursor = 'not-allowed';

            btn._lockTimeout = setTimeout(() => {
                if (btn) {
                    isUpdatingLockout = true;
                    try {
                        btn.disabled = false;
                        btn.style.opacity = '1';
                        btn.style.cursor = 'pointer';
                        btn.dataset.lockStatus = 'unlocked';
                        btn._lockTimeout = null;
                    } finally {
                        isUpdatingLockout = false;
                    }
                }
            }, currentLockDuration);
        }
    }

    function startLockout(matchedButtons) {
        isUpdatingLockout = true;
        try {
            const buttons = matchedButtons || getMatchedButtons();
            Object.keys(lockConfig).forEach(buttonName => {
                applyLock(buttons[buttonName], buttonName);
            });
        } finally {
            isUpdatingLockout = false;
        }
    }

    function resetLockout(matchedButtons) {
        isUpdatingLockout = true;
        try {
            const buttons = matchedButtons || getMatchedButtons();
            Object.keys(lockConfig).forEach(buttonName => {
                const btn = buttons[buttonName];
                if (btn) {
                    if (btn._lockTimeout) {
                        clearTimeout(btn._lockTimeout);
                        btn._lockTimeout = null;
                    }
                    delete btn.dataset.lockStatus;
                }
            });
        } finally {
            isUpdatingLockout = false;
        }
    }

    function handleDomCheck() {
        const figureEl = document.querySelector(TARGET_SELECTOR);
        if (figureEl) {
            const figureSrc = figureEl.querySelector('img')?.src || '';
            const isNewCase = activeFigureEl !== figureEl || activeFigureSrc !== figureSrc;
            const matchedButtons = getMatchedButtons();

            if (activeFigureEl !== null && isNewCase) {
                resetLockout(matchedButtons);
            }

            activeFigureEl = figureEl;
            activeFigureSrc = figureSrc;
            startLockout(matchedButtons);
        } else {
            if (activeFigureEl !== null || activeFigureSrc !== null) {
                activeFigureEl = null;
                activeFigureSrc = null;
                resetLockout();
            }
        }
    }

    const observer = new MutationObserver((mutations) => {
        if (isUpdatingLockout || isExtensionMutation(mutations)) return;
        if (observerTimer) clearTimeout(observerTimer);
        observerTimer = setTimeout(() => {
            observerTimer = null;
            handleDomCheck();
        }, 80);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    function initLockout() {
        handleDomCheck();
    }

    if (document.readyState === 'complete') {
        initLockout();
    } else {
        window.addEventListener('load', initLockout);
    }
})();
