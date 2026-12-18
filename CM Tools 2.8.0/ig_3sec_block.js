(function () {
    'use strict';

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
                    btn.disabled = false;
                    btn.style.opacity = '1';
                    btn.style.cursor = 'pointer';
                    btn.dataset.lockStatus = 'unlocked';
                    btn._lockTimeout = null;
                }
            }, currentLockDuration);
        }
    }

    function startLockout(matchedButtons) {
        const buttons = matchedButtons || getMatchedButtons();
        Object.keys(lockConfig).forEach(buttonName => {
            applyLock(buttons[buttonName], buttonName);
        });
    }

    function resetLockout(matchedButtons) {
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

    const observer = new MutationObserver(() => {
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
