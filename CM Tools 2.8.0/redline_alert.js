(function () {
    'use strict';

    let config = { enableRedlineAlert: true };
    let warningStartTime = null;
    let lastCaseSignature = null;
    let scanIntervalId = null;
    let observer = null;
    let observerTimer = null;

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

    function shouldMonitor() {
        return Boolean(config.enableRedlineAlert && window.location.hash.includes('tags/audit/live-common'));
    }

    function hideAlert() {
        warningStartTime = null;
        largeAlertBox.style.display = 'none';
        largeAlertBox.classList.remove('cm-redline-pulse');
    }

    function extractLabeledValue(textNode, labelRegex, parentValueRegex) {
        const raw = textNode.nodeValue || '';
        const directMatch = raw.match(labelRegex);
        if (directMatch && directMatch[1]) {
            return directMatch[1].trim();
        }
        const parent = textNode.parentElement;
        if (!parent) return '';
        const parentText = (parent.textContent || '').replace(/\s+/g, ' ').trim();
        const parentMatch = parentText.match(parentValueRegex);
        if (parentMatch && parentMatch[1]) {
            return parentMatch[1].trim();
        }
        const nextSiblingText = parent.nextElementSibling
            ? (parent.nextElementSibling.textContent || '').replace(/\s+/g, ' ').trim()
            : '';
        if (nextSiblingText) {
            const tokenMatch = nextSiblingText.match(/^([A-Za-z0-9_-]+)/);
            if (tokenMatch && tokenMatch[1]) {
                return tokenMatch[1].trim();
            }
        }
        return '';
    }

    function getActiveCaseSignature() {
        if (!window.location.hash.includes('tags/audit/live-common') || !document.body) return null;

        const firstActiveFigure = document.querySelector('.cv-bigo-figure:not(.gray)');
        if (!firstActiveFigure) return null;

        const firstImg = firstActiveFigure.querySelector('img');
        const thumbSrc = firstImg ? (firstImg.getAttribute('src') || firstImg.src || '').trim() : '';
        const thumbText = (firstActiveFigure.textContent || '').replace(/\s+/g, ' ').trim();

        let primaryUid = '';
        let fallbackUid = '';
        let sid = '';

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
                    if (parent.closest && (parent.closest('#cm-redline-alert') || parent.closest('#countdown-timer') || parent.closest('#summary-box'))) {
                        return NodeFilter.FILTER_REJECT;
                    }
                    return NodeFilter.FILTER_ACCEPT;
                }
            }
        );

        let currentNode;
        while ((currentNode = walker.nextNode())) {
            const text = currentNode.nodeValue;
            if (!text) continue;

            if (!primaryUid && /\bUID\b/i.test(text) && !/screenshot\s+UID/i.test(text)) {
                const val = extractLabeledValue(
                    currentNode,
                    /\bUID\s*[:：]\s*([A-Za-z0-9_-]+)/i,
                    /\bUID\s*[:：]?\s*([A-Za-z0-9_-]+)/i
                );
                if (val) primaryUid = val;
            } else if (!fallbackUid && /Current\s+display\s+screenshot\s+UID/i.test(text)) {
                const val = extractLabeledValue(
                    currentNode,
                    /Current\s+display\s+screenshot\s+UID\s*[:：]\s*([A-Za-z0-9_-]+)/i,
                    /Current\s+display\s+screenshot\s+UID\s*[:：]?\s*([A-Za-z0-9_-]+)/i
                );
                if (val) fallbackUid = val;
            }

            if (!sid && /\bSID\b/i.test(text)) {
                const val = extractLabeledValue(
                    currentNode,
                    /\bSID\s*[:：]\s*([A-Za-z0-9_-]+)/i,
                    /\bSID\s*[:：]?\s*([A-Za-z0-9_-]+)/i
                );
                if (val) sid = val;
            }

            if (primaryUid && sid) break;
        }

        const uid = primaryUid || fallbackUid;
        return `${uid}|${sid}|${thumbSrc}|${thumbText}`;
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

    function renderAlertTimer() {
        if (warningStartTime === null) return;
        const elapsedSecs = Math.floor((Date.now() - warningStartTime) / 1000);
        const mins = String(Math.floor(elapsedSecs / 60)).padStart(2, '0');
        const secs = String(elapsedSecs % 60).padStart(2, '0');
        const timerString = ` | ⏱️ ${mins}:${secs}`;

        largeAlertBox.style.display = 'block';
        largeAlertBox.textContent = `⚠️ RED-LINE RISK WARNING ⚠️${timerString}`;
        largeAlertBox.classList.add('cm-redline-pulse');
    }

    function scanAndDisplay() {
        if (!shouldMonitor()) {
            lastCaseSignature = null;
            hideAlert();
            syncMonitoring();
            return;
        }

        const currentSig = getActiveCaseSignature();
        if (currentSig === null) {
            lastCaseSignature = null;
            hideAlert();
            return;
        }

        if (currentSig !== lastCaseSignature) {
            warningStartTime = null;
            lastCaseSignature = currentSig;
        }

        const hasWarning = hasRedlineWarningText();
        largeAlertBox.classList.remove('cm-redline-pulse');

        if (hasWarning) {
            if (warningStartTime === null) {
                warningStartTime = Date.now();
            }
            renderAlertTimer();
        } else {
            hideAlert();
        }
    }

    function tickTimerDisplay() {
        if (!shouldMonitor()) {
            lastCaseSignature = null;
            hideAlert();
            syncMonitoring();
            return;
        }

        const currentSig = getActiveCaseSignature();
        if (currentSig === null) {
            lastCaseSignature = null;
            hideAlert();
            return;
        }

        if (currentSig !== lastCaseSignature) {
            scanAndDisplay();
            return;
        }

        if (warningStartTime !== null) {
            renderAlertTimer();
        }
    }

    function disconnectObserver() {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        if (observerTimer) {
            clearTimeout(observerTimer);
            observerTimer = null;
        }
    }

    function connectObserver() {
        if (observer || !document.body) return;
        observer = new MutationObserver(() => {
            if (!shouldMonitor()) {
                lastCaseSignature = null;
                hideAlert();
                syncMonitoring();
                return;
            }
            if (!document.querySelector('.cv-bigo-figure:not(.gray)')) {
                lastCaseSignature = null;
                hideAlert();
            }
            if (observerTimer) clearTimeout(observerTimer);
            observerTimer = setTimeout(() => {
                observerTimer = null;
                scanAndDisplay();
            }, 80);
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['src', 'class']
        });
    }

    function syncMonitoring() {
        if (shouldMonitor()) {
            connectObserver();
            scanAndDisplay();
            if (!scanIntervalId) {
                scanIntervalId = setInterval(tickTimerDisplay, 500);
            }
        } else {
            disconnectObserver();
            if (scanIntervalId) {
                clearInterval(scanIntervalId);
                scanIntervalId = null;
            }
            lastCaseSignature = null;
            hideAlert();
        }
    }

    chrome.storage.local.get(['enableRedlineAlert'], (result) => {
        if (result.enableRedlineAlert !== undefined) {
            config.enableRedlineAlert = result.enableRedlineAlert;
        }
        syncMonitoring();
    });

    chrome.storage.onChanged.addListener((changes) => {
        if (changes.enableRedlineAlert) {
            config.enableRedlineAlert = changes.enableRedlineAlert.newValue;
            syncMonitoring();
        }
    });

    window.addEventListener('hashchange', syncMonitoring);
})();
