(function () {
    'use strict';

    let config = { enableRedlineAlert: true };
    let warningStartTime = null;
    let scanIntervalId = null;

    const style = document.createElement('style');
    style.textContent = `
        @keyframes cm-redline-pulse-anim {
            0% { box-shadow: 0 0 15px rgba(255, 0, 0, 0.8); background-color: rgba(220, 0, 0, 0.95); }
            50% { box-shadow: 0 0 40px rgba(255, 0, 0, 1); background-color: rgba(255, 60, 60, 1); }
            100% { box-shadow: 0 0 15px rgba(255, 0, 0, 0.8); background-color: rgba(220, 0, 0, 0.95); }
        }
        .cm-redline-pulse {
            animation: cm-redline-pulse-anim 1s infinite !important;
        }
    `;
    document.head.appendChild(style);

    const largeAlertBox = document.createElement('div');
    largeAlertBox.id = 'cm-redline-alert';
    largeAlertBox.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background-color: rgba(230, 0, 0, 0.95);
        color: #ffffff;
        font-size: 28px;
        font-weight: bold;
        padding: 15px 40px;
        border-radius: 8px;
        border: 3px solid #ffffff;
        z-index: 9999999;
        box-shadow: 0 0 30px rgba(255, 0, 0, 0.9);
        display: none;
        pointer-events: none;
        font-family: 'Arial', sans-serif;
        text-align: center;
        letter-spacing: 1px;
        white-space: nowrap;
    `;
    document.body.appendChild(largeAlertBox);

    function hideAlert() {
        warningStartTime = null;
        largeAlertBox.style.display = 'none';
        largeAlertBox.classList.remove('cm-redline-pulse');
    }

    function hasRedlineWarningText() {
        if (!document.body) return false;
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
            {
                acceptNode(node) {
                    const parent = node.parentElement;
                    if (!parent) return NodeFilter.FILTER_REJECT;
                    const tag = parent.tagName;
                    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') {
                        return NodeFilter.FILTER_REJECT;
                    }
                    if (parent.closest && parent.closest('#cm-redline-alert')) {
                        return NodeFilter.FILTER_REJECT;
                    }
                    return NodeFilter.FILTER_ACCEPT;
                }
            }
        );

        let currentNode;
        while ((currentNode = walker.nextNode())) {
            const text = currentNode.nodeValue;
            if (text && (text.includes('Red-line Risk Warning') || text.includes('Red-line risk warning'))) {
                return true;
            }
        }
        return false;
    }

    function shouldMonitor() {
        return Boolean(config.enableRedlineAlert && window.location.hash.includes('tags/audit/live-common'));
    }

    function scanAndDisplay() {
        if (!shouldMonitor()) {
            hideAlert();
            syncInterval();
            return;
        }

        const hasWarning = hasRedlineWarningText();
        largeAlertBox.classList.remove('cm-redline-pulse');

        if (hasWarning) {
            if (!warningStartTime) {
                warningStartTime = Date.now();
            }

            const elapsedSecs = Math.floor((Date.now() - warningStartTime) / 1000);
            const mins = String(Math.floor(elapsedSecs / 60)).padStart(2, '0');
            const secs = String(elapsedSecs % 60).padStart(2, '0');
            const timerString = ` | ⏱️ ${mins}:${secs}`;

            largeAlertBox.style.display = 'block';
            largeAlertBox.textContent = `⚠️ RED-LINE RISK WARNING ⚠️${timerString}`;
            largeAlertBox.classList.add('cm-redline-pulse');
        } else {
            hideAlert();
        }
    }

    function syncInterval() {
        if (shouldMonitor()) {
            scanAndDisplay();
            if (!scanIntervalId) {
                scanIntervalId = setInterval(scanAndDisplay, 500);
            }
        } else {
            if (scanIntervalId) {
                clearInterval(scanIntervalId);
                scanIntervalId = null;
            }
            hideAlert();
        }
    }

    chrome.storage.local.get(['enableRedlineAlert'], (result) => {
        if (result.enableRedlineAlert !== undefined) {
            config.enableRedlineAlert = result.enableRedlineAlert;
        }
        syncInterval();
    });

    chrome.storage.onChanged.addListener((changes) => {
        if (changes.enableRedlineAlert) {
            config.enableRedlineAlert = changes.enableRedlineAlert.newValue;
            syncInterval();
        }
    });

    window.addEventListener('hashchange', syncInterval);
})();
