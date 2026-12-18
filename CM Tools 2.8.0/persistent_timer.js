(function () {
    'use strict';

    const MAX_SESSION_ENTRIES = 2000;
    const MIN_SESSION_MS = 200;
    const OBSERVER_DEBOUNCE_MS = 150;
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

    let isTimerEnabled = true;
    let isCaseSoundEnabled = false;
    let caseSoundType = 'chime';
    let caseSoundVolume = 70;
    let isTrackerEnabled = true;
    let currentTagText = 'BD-GX3488';
    let isCaseActive = false;
    let activeCaseSignature = null;

    const style = document.createElement('style');
    style.id = 'summary-box-style';

    function updateStyle(tagText) {
        const safeTagText = String(tagText).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        style.textContent = `
            #countdown-timer { position: fixed; bottom: 20px; right: 20px; background-color: rgba(0, 255, 255, 0.7); color: white; font-size: 22px; font-weight: bold; padding: 4px 6px; border-radius: 10px; z-index: 99999; user-select: none; font-family: 'Arial', sans-serif; cursor: pointer; opacity: 0; transition: opacity 0.5s ease; box-shadow: 0 0 10px rgba(0, 255, 255, 0.5); display: none; }
            #countdown-timer.show { opacity: 1; display: block; }
            .shake-effect { animation: shake 0.5s ease; }
            .red-bg { background-color: rgba(255, 0, 0, 0.7) !important; box-shadow: 0 0 10px rgba(255, 0, 0, 0.5); }
            @keyframes shake { 0%, 100% { transform: rotate(0deg); } 25%, 75% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }

            #summary-box { position: fixed; bottom: 3px; left: 3px; background: rgba(10, 15, 20, 0.9); color: rgba(0, 255, 255, 0.9); padding: 6px 8px; font-family: 'Arial', sans-serif; font-size: 11px; border-radius: 6px; width: 130px; z-index: 99998; display: none; border: 1px solid rgba(0, 255, 255, 0.4); box-shadow: 0 0 8px rgba(0, 255, 255, 0.3); }
            #summary-box.show { display: block; }
            #summary-box::after { content: '${safeTagText}'; display: block; font-size: 9px; color: rgba(73, 255, 0, .4); position: absolute; top: 2px; right: 5px; pointer-events: none; }

            .tracker-stats { text-align: left; margin-top: 4px; border-top: 1px solid #444; padding-top: 4px; }
            .stat-row { display: flex; justify-content: space-between; margin-bottom: 2px; line-height: 1.2; }
            .highlight-red { color: #ff4444; font-weight: bold; }
        `;
    }
    updateStyle(currentTagText);
    document.head.appendChild(style);

    const timerEl = document.createElement('div');
    timerEl.id = 'countdown-timer';
    timerEl.textContent = '0';
    document.body.appendChild(timerEl);

    const summaryBox = document.createElement('div');
    summaryBox.id = 'summary-box';
    document.body.appendChild(summaryBox);

    let sessionDurations = [];
    let actionCounts = { ignore: 0, punish: 0, shield: 0, tiered: 0 };
    let counter = 0;
    let lastRenderedCounter = '0';
    let intervalId = null;
    let startTime = null;
    let sharedAudioCtx = null;
    let observerTimer = null;
    let fallbackCheckId = null;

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

    function isOnLiveCommon() {
        return window.location.hash.includes('tags/audit/live-common');
    }

    function setTimerText(value) {
        const str = String(value);
        if (lastRenderedCounter !== str) {
            timerEl.textContent = str;
            lastRenderedCounter = str;
        }
    }

    function getActiveCaseSignature() {
        if (!isOnLiveCommon() || !document.body) return null;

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

    function getAudioContext() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!sharedAudioCtx) {
            sharedAudioCtx = new AudioCtx();
        }
        if (sharedAudioCtx.state === 'suspended') {
            sharedAudioCtx.resume().catch(() => {});
        }
        return sharedAudioCtx;
    }

    function play12SecBeep() {
        try {
            const ctx = getAudioContext();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, now);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.18);
        } catch (e) {}
    }

    function playCaseArrivalSound() {
        if (!isCaseSoundEnabled) return;
        try {
            const ctx = getAudioContext();
            if (!ctx) return;
            const now = ctx.currentTime;
            const vol = Math.max(0.05, Math.min(1.0, (caseSoundVolume || 70) / 100));

            if (caseSoundType === 'bell') {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(1046.50, now);
                gain.gain.setValueAtTime(vol, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
                osc.connect(gain); gain.connect(ctx.destination);
                osc.start(now); osc.stop(now + 0.5);
            } else if (caseSoundType === 'double') {
                [0, 0.14].forEach(offset => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(880, now + offset);
                    gain.gain.setValueAtTime(vol * 0.6, now + offset);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
                    osc.connect(gain); gain.connect(ctx.destination);
                    osc.start(now + offset); osc.stop(now + offset + 0.09);
                });
            } else if (caseSoundType === 'arcade') {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(987.77, now);
                osc.frequency.setValueAtTime(1318.51, now + 0.08);
                gain.gain.setValueAtTime(vol, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
                osc.connect(gain); gain.connect(ctx.destination);
                osc.start(now); osc.stop(now + 0.4);
            } else {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(587.33, now);
                osc.frequency.setValueAtTime(880, now + 0.09);
                gain.gain.setValueAtTime(vol, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                osc.connect(gain); gain.connect(ctx.destination);
                osc.start(now); osc.stop(now + 0.35);
            }
        } catch (e) {}
    }

    chrome.storage.local.get({
        enableTimer: true,
        enableCaseSound: false,
        caseSoundType: 'chime',
        caseSoundVolume: 70,
        enableTracker: true,
        customTagText: 'BD-GX3488'
    }, (res) => {
        isTimerEnabled = res.enableTimer;
        isCaseSoundEnabled = res.enableCaseSound === true;
        caseSoundType = res.caseSoundType || 'chime';
        caseSoundVolume = res.caseSoundVolume !== undefined ? res.caseSoundVolume : 70;
        isTrackerEnabled = res.enableTracker;
        currentTagText = res.customTagText || 'BD-GX3488';
        updateStyle(currentTagText);
        toggleUI();
    });

    chrome.storage.onChanged.addListener((changes) => {
        if (changes.enableTimer) { isTimerEnabled = changes.enableTimer.newValue; toggleUI(); }
        if (changes.enableCaseSound) { isCaseSoundEnabled = changes.enableCaseSound.newValue === true; }
        if (changes.caseSoundType) { caseSoundType = changes.caseSoundType.newValue; }
        if (changes.caseSoundVolume) { caseSoundVolume = changes.caseSoundVolume.newValue; }
        if (changes.enableTracker) { isTrackerEnabled = changes.enableTracker.newValue; updateSummary(); }
        if (changes.customTagText) {
            currentTagText = changes.customTagText.newValue || 'BD-GX3488';
            updateStyle(currentTagText);
        }
    });

    function startFallbackCheck() {
        if (!fallbackCheckId) {
            fallbackCheckId = setInterval(() => {
                if (!isCaseActive) {
                    stopFallbackCheck();
                    return;
                }
                checkCaseState();
            }, 600);
        }
    }

    function stopFallbackCheck() {
        if (fallbackCheckId) {
            clearInterval(fallbackCheckId);
            fallbackCheckId = null;
        }
    }

    function toggleUI() {
        if (!isTimerEnabled || !isOnLiveCommon()) {
            timerEl.classList.remove('show');
            summaryBox.classList.remove('show');
            hideTimer();
            activeCaseSignature = null;
            isCaseActive = false;
            stopFallbackCheck();
        } else {
            checkCaseState();
        }
    }

    window.addEventListener('hashchange', toggleUI);

    function loadData() {
        try {
            const savedTime = localStorage.getItem('timerSessions');
            const savedCounts = localStorage.getItem('shiftActionCounts');
            const timestamp = localStorage.getItem('shiftTimestamp');
            const now = Date.now();

            if (timestamp && now - Number(timestamp) < 12 * 60 * 60 * 1000) {
                if (savedTime) {
                    const parsed = JSON.parse(savedTime);
                    sessionDurations = Array.isArray(parsed)
                        ? parsed.slice(-MAX_SESSION_ENTRIES)
                        : [];
                }
                if (savedCounts) actionCounts = JSON.parse(savedCounts);
            } else {
                sessionDurations = [];
                actionCounts = { ignore: 0, punish: 0, shield: 0, tiered: 0 };
                localStorage.setItem('shiftTimestamp', String(now));
                saveData();
            }
        } catch (e) {
            sessionDurations = [];
            actionCounts = { ignore: 0, punish: 0, shield: 0, tiered: 0 };
        }
    }

    function saveData() {
        if (sessionDurations.length > MAX_SESSION_ENTRIES) {
            sessionDurations = sessionDurations.slice(-MAX_SESSION_ENTRIES);
        }
        try {
            localStorage.setItem('timerSessions', JSON.stringify(sessionDurations));
            localStorage.setItem('shiftActionCounts', JSON.stringify(actionCounts));
        } catch (e) {}
    }

    document.addEventListener('click', (e) => {
        if (!isTrackerEnabled || !isOnLiveCommon()) return;

        const btn = e.target.closest('button');
        if (!btn) return;

        const text = (btn.innerText || '').trim().toLowerCase();
        let changed = false;

        if (text === 'ignore') { actionCounts.ignore++; changed = true; }
        else if (text === 'punish') { actionCounts.punish++; changed = true; }
        else if (text === 'screen shield') { actionCounts.shield++; changed = true; }
        else if (text === 'tiered punishment') { actionCounts.tiered++; changed = true; }

        if (changed) {
            saveData();
            updateSummary();
        }
    });

    function showTimer() {
        if (!isTimerEnabled || !isOnLiveCommon()) return;
        if (!timerEl.classList.contains('show')) {
            timerEl.classList.add('show');
        }
        if (intervalId === null) startSession();
    }

    function hideTimer() {
        if (intervalId !== null) {
            clearInterval(intervalId);
            intervalId = null;
        }
        if (startTime !== null) {
            const elapsedMs = performance.now() - startTime;
            startTime = null;
            if (elapsedMs >= MIN_SESSION_MS) {
                sessionDurations.push({ duration: Math.floor(elapsedMs) / 1000, hour: new Date().getHours() });
                if (sessionDurations.length > MAX_SESSION_ENTRIES) {
                    sessionDurations = sessionDurations.slice(-MAX_SESSION_ENTRIES);
                }
                saveData();
                updateSummary();
            }
        }
    }

    function startSession() {
        if (intervalId !== null) {
            clearInterval(intervalId);
            intervalId = null;
        }
        counter = 0;
        setTimerText(0);
        timerEl.classList.remove('shake-effect', 'red-bg');
        timerEl.style.backgroundColor = 'green';
        startTime = performance.now();

        intervalId = setInterval(() => {
            if (!isTimerEnabled || !isOnLiveCommon()) {
                hideTimer();
                activeCaseSignature = null;
                isCaseActive = false;
                stopFallbackCheck();
                return;
            }
            counter++;
            setTimerText(counter);
            if (counter === 12) {
                play12SecBeep();
                timerEl.classList.add('shake-effect', 'red-bg');
            }
            if (counter >= 200) {
                clearInterval(intervalId);
                intervalId = null;
            }
        }, 1000);
    }

    function formatAD(label, value) {
        const formatted = `${value.toFixed(1)}s`;
        const highlighted = value >= 12 ? `<span class="highlight-red">${formatted}</span>` : `<span style="color:white;">${formatted}</span>`;
        return `<div><span>${label}:</span> <strong>${highlighted}</strong></div>`;
    }

    function formatODRate(label, value) {
        const formatted = `${value.toFixed(2)}%`;
        const highlighted = value >= 8.00 ? `<span class="highlight-red">${formatted}</span>` : `<span style="color:white;">${formatted}</span>`;
        return `<div><span>${label}:</span> <strong>${highlighted}</strong></div>`;
    }

    function updateSummary() {
        const count = sessionDurations.length;
        const totalSecs = sessionDurations.reduce((sum, s) => sum + s.duration, 0);
        const avg = count > 0 ? totalSecs / count : 0;

        const currentHour = new Date().getHours();
        const hourlyData = sessionDurations.filter(s => s.hour === currentHour);
        const hourlyAvg = hourlyData.length > 0
            ? hourlyData.reduce((sum, s) => sum + s.duration, 0) / hourlyData.length
            : 0;

        const odData = sessionDurations.filter(s => s.duration > 30);
        const odCount = odData.length;
        const odRate = count > 0 ? (odCount / count) * 100 : 0;

        let html = `
            <div style="text-align: left; padding-bottom: 2px; font-size: 11px; line-height: 1.4;">
                ${formatAD('AD', avg)}
                ${formatAD('Hr', hourlyAvg)}
                ${formatODRate('OD Rate', odRate)}
            </div>
        `;

        if (isTrackerEnabled) {
            const totalActions = actionCounts.ignore + actionCounts.punish + actionCounts.shield + actionCounts.tiered;
            html += `
                <div class="tracker-stats">
                    <div class="stat-row"><span style="color:#ffffff;">👁️ Ignore</span> <strong>${actionCounts.ignore}</strong></div>
                    <div class="stat-row"><span style="color:#ff4444;">🔨 Punish</span> <strong>${actionCounts.punish}</strong></div>
                    <div class="stat-row"><span style="color:#ffff00;">🛡️ Shield</span> <strong>${actionCounts.shield}</strong></div>
                    <div class="stat-row"><span style="color:#00ff66;">⚠️ Tiered</span> <strong>${actionCounts.tiered}</strong></div>
                    <div class="stat-row"><span style="color:#ff8800;">⏳ Overdue</span> <strong>${odCount}</strong></div>
                    <div class="stat-row" style="color:#00ffff; margin-top:3px; border-top: 1px dotted #555; padding-top:3px;">
                        <span>📈 Total</span> <strong>${totalActions}</strong>
                    </div>
                </div>
            `;
        }
        summaryBox.innerHTML = html;
    }

    function checkCaseState() {
        if (!isOnLiveCommon()) {
            hideTimer();
            isCaseActive = false;
            activeCaseSignature = null;
            stopFallbackCheck();
            return;
        }

        const nextSig = getActiveCaseSignature();

        if (nextSig === null) {
            hideTimer();
            isCaseActive = false;
            activeCaseSignature = null;
            stopFallbackCheck();
            return;
        }

        if (!isCaseActive || nextSig !== activeCaseSignature) {
            if (intervalId !== null || startTime !== null) {
                hideTimer();
            }
            activeCaseSignature = nextSig;
            isCaseActive = true;
            startFallbackCheck();

            if (isCaseSoundEnabled) {
                playCaseArrivalSound();
            }

            if (isTimerEnabled) {
                if (!timerEl.classList.contains('show')) {
                    timerEl.classList.add('show');
                }
                startSession();
            }
        } else if (isTimerEnabled && !timerEl.classList.contains('show')) {
            showTimer();
        }
    }

    const observer = new MutationObserver((mutations) => {
        if (isExtensionMutation(mutations)) return;
        if (observerTimer) clearTimeout(observerTimer);
        observerTimer = setTimeout(() => {
            observerTimer = null;
            checkCaseState();
        }, OBSERVER_DEBOUNCE_MS);
    });
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    timerEl.addEventListener('click', () => { if (isTimerEnabled) summaryBox.classList.toggle('show'); });

    function initTimer() {
        loadData();
        updateSummary();
        toggleUI();
    }

    if (document.readyState === 'complete') {
        initTimer();
    } else {
        window.addEventListener('load', initTimer);
    }
})();
