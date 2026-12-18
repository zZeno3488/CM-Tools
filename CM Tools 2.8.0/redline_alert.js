(function () {
    'use strict';

    const MIN_SCAN_COOLDOWN_MS = 300;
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

    let config = { enableRedlineAlert: true };
    let warningStartTime = null;
    let lastCaseSignature = null;
    let scanIntervalId = null;
    let observer = null;
    let observerTimer = null;
    let lastScanTimestamp = 0;
    let lastRenderedText = '';
    let lastVisibleState = false;
    let lastPulseState = false;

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

    function shouldMonitor() {
        return Boolean(config.enableRedlineAlert && window.location.hash.includes('tags/audit/live-common'));
    }

    function setAlertVisible(visible) {
        if (lastVisibleState !== visible) {
            largeAlertBox.style.display = visible ? 'block' : 'none';
            lastVisibleState = visible;
        }
    }

    function setAlertPulse(pulsing) {
        if (lastPulseState !== pulsing) {
            if (pulsing) {
                largeAlertBox.classList.add('cm-redline-pulse');
            } else {
                largeAlertBox.classList.remove('cm-redline-pulse');
            }
            lastPulseState = pulsing;
        }
    }

    function setAlertText(text) {
        if (lastRenderedText !== text) {
            largeAlertBox.textContent = text;
            lastRenderedText = text;
        }
    }

    function hideAlert() {
        warningStartTime = null;
        setAlertVisible(false);
        setAlertPulse(false);
    }

    function getActiveCaseSignature() {
        if (!window.location.hash.includes('tags/audit/live-common') || !document.body) return null;

        const firstActiveFigure =
            document.querySelector('.ant-tabs-tabpane-active .cv-bigo-figure:not(.gray)') ||
            document.querySelector('.cv-bigo-figure:not(.gray)');
        if (!firstActiveFigure) return null;

        const firstImg = firstActiveFigure.querySelector('img');
        const thumbSrc = firstImg ? (firstImg.getAttribute('src') || firstImg.src || '').trim() : '';

        let thumbTime = '';
        const timeEl = firstActiveFigure.querySelector('figcaption, .time, .timestamp, span, p');
        if (timeEl && !timeEl.classList.contains('tag-label')) {
            thumbTime = (timeEl.textContent || '').replace(/\s+/g, ' ').trim();
        }

        let primaryUid = '';
        let fallbackUid = '';
        let sid = '';

        const scopeRoot = document.querySelector('.ant-tabs-tabpane-active') || document.body;
        const infoNodes = scopeRoot.querySelectorAll(
            '.ant-descriptions-item, .info-item, .user-info, .audit-info, .live-info, .detail-item, [class*="info" i] li, [class*="detail" i] li, td'
        );
        const maxInfoCheck = Math.min(infoNodes.length, 120);

        for (let i = 0; i < maxInfoCheck; i++) {
            const el = infoNodes[i];
            if (isExtensionNode(el)) continue;
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!txt || txt.length > 160) continue;

            if (!primaryUid && /\bUID\b/i.test(txt) && !/screenshot\s+UID/i.test(txt)) {
                const m = txt.match(/\bUID\s*[:：]\s*([A-Za-z0-9_-]+)/i);
                if (m && m[1]) primaryUid = m[1];
            } else if (!fallbackUid && /Current\s+display\s+screenshot\s+UID/i.test(txt)) {
                const m = txt.match(/Current\s+display\s+screenshot\s+UID\s*[:：]\s*([A-Za-z0-9_-]+)/i);
                if (m && m[1]) fallbackUid = m[1];
            }

            if (!sid && /\bSID\b/i.test(txt)) {
                const m = txt.match(/\bSID\s*[:：]\s*([A-Za-z0-9_-]+)/i);
                if (m && m[1]) sid = m[1];
            }

            if (primaryUid && sid) break;
        }

        const uid = primaryUid || fallbackUid;
        return `${uid}|${sid}|${thumbSrc}|${thumbTime}`;
    }

    function hasRedlineWarningText() {
        if (!document.body) return false;
        const needle = 'red-line risk warning';
        const scopeRoot = document.querySelector('.ant-tabs-tabpane-active') || document.body;

        // Pass 1: Targeted alert, tag, badge, warning, and header elements
        const targeted = scopeRoot.querySelectorAll(
            '.ant-alert, .ant-tag, .ant-badge, .ant-message, .ant-notification, ' +
            '[class*="warning" i], [class*="redline" i], [class*="red-line" i], ' +
            '[class*="risk" i], [class*="banner" i], [class*="alert" i], ' +
            '[class*="header" i] span, [class*="header" i] div'
        );
        const maxTargeted = Math.min(targeted.length, 200);
        for (let i = 0; i < maxTargeted; i++) {
            const el = targeted[i];
            if (isExtensionNode(el)) continue;
            const txt = el.textContent;
            if (txt && txt.length < 300 && txt.toLowerCase().includes(needle)) {
                return true;
            }
        }

        // Pass 2: Bounded fallback over short inline text elements in the active pane
        const fallbackNodes = scopeRoot.querySelectorAll('span, p, strong, b, label, h1, h2, h3, h4');
        const maxFallback = Math.min(fallbackNodes.length, 250);
        for (let i = 0; i < maxFallback; i++) {
            const el = fallbackNodes[i];
            if (isExtensionNode(el)) continue;
            const txt = el.textContent;
            if (txt && txt.length < 200 && txt.toLowerCase().includes(needle)) {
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
        const nextText = `⚠️ RED-LINE RISK WARNING ⚠️ | ⏱️ ${mins}:${secs}`;

        setAlertVisible(true);
        setAlertText(nextText);
        setAlertPulse(true);
    }

    function scanAndDisplay(force) {
        if (!shouldMonitor()) {
            lastCaseSignature = null;
            hideAlert();
            syncMonitoring();
            return;
        }

        const now = performance.now();
        if (!force && now - lastScanTimestamp < MIN_SCAN_COOLDOWN_MS) {
            return;
        }
        lastScanTimestamp = now;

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
            scanAndDisplay(true);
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
        observer = new MutationObserver((mutations) => {
            if (isExtensionMutation(mutations)) return;
            if (!shouldMonitor()) {
                lastCaseSignature = null;
                hideAlert();
                syncMonitoring();
                return;
            }
            if (observerTimer) return;
            const elapsed = performance.now() - lastScanTimestamp;
            const delay = Math.max(80, MIN_SCAN_COOLDOWN_MS - elapsed);
            observerTimer = setTimeout(() => {
                observerTimer = null;
                scanAndDisplay(false);
            }, delay);
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    function syncMonitoring() {
        if (shouldMonitor()) {
            connectObserver();
            scanAndDisplay(true);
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
