document.addEventListener('DOMContentLoaded', () => {
    const toggleIds = [
        'enablePendingWidget', 'enableLargeAlert', 'enableRedlineAlert', 'enableAutoMute',
        'enableReminder', 'enableTimer', 'enableCaseSound', 'enableTracker',
        'enableShortcuts', 'lockIgnore', 'lockPunish', 'lockTiered', 'lockShield', 'lockNotMeeting',
        'enableTag', 'enableGridTool', 'enableCustomStyle', 'enableClock', 'use24HourClock',
        'enableWaUid', 'enableWorkingTime', 'enableWorkingVolume', 'measurementToolEnabled', 'enableTextHighlighter'
    ];

    const defaultOffIds = [
        'enableLargeAlert', 'enableCaseSound', 'enableShortcuts', 'enableCustomStyle', 'enableGridTool', 'enableClock',
        'use24HourClock', 'measurementToolEnabled', 'enableTextHighlighter', 'enableWorkingTime', 'enableWorkingVolume'
    ];

    const defaultKeys = {
        keyIgnore: '`',
        keyPunish: '2',
        keyShield: '3',
        keyTiered: '1',
        keyOk: ' ',
        keyScrollTop: 'w', keyScrollGrayEnd: 'q'
    };

    const defaultCSS = `/* Optional Tag Styling */
.tag-label, .tag-label.BD-GX3488 {
    display: inline-block !important;
    margin-top: 6px !important;
    padding: 2px 6px !important;
    background-color: #ffca12eb !important;
    color: #000 !important;
    font-size: 16px !important;
    font-weight: bold !important;
    border-radius: 4px !important;
}

.cv-bigo-figure.gray::after, .gray::after {
    content: "Monarch" !important;
    color: #ffffff !important;
    position: absolute !important;
    top: 50% !important;
    left: 50% !important;
    transform: translate(-50%, -50%) !important;
    text-align: center !important;
    background-color: rgba(66, 66, 66, .56) !important;
    border-radius: 4px !important;
    padding: 1px 4px !important;
    font-size: 22px !important;
    font-weight: bold !important;
    font-style: italic !important;
    z-index: 999 !important;
    pointer-events: none !important;
}

.cv-bigo-figure.gray img, .gray img {
    border: 4px solid #70ffee59 !important;
    border-radius: 4px !important;
}

.cv-bigo-figure {
    position: relative !important;
    border-radius: 4px !important;
    box-shadow: 0 2px 6px #eb0e0e00 !important;
    padding: 2px !important;
    overflow: hidden !important;
    transition: all 0.2s ease !important;
    background-color: #0f0f0f75 !important;
    border: 1px solid rgba(0, 0, 0, .99) !important;
}

/* Hover effect for interactivity */
.cv-bigo-figure:hover {
    transform: translateY(-4px) !important;
    border-color: #fff !important;
}

.cv-bigo-figure.gray, .gray {
    background-color: #07688e !important;
    border: 1px solid #5598c7eb !important;
    box-shadow: none !important;
}

/* Optional: Add a small animation on click */
.cv-bigo-figure:active {
    transform: scale(0.8) !important;
}`;
    let previewAudioCtx = null;
    
    function previewSound(type, volPercent) {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!previewAudioCtx) previewAudioCtx = new AudioCtx();
            if (previewAudioCtx.state === 'suspended') previewAudioCtx.resume();
            const ctx = previewAudioCtx;
            const now = ctx.currentTime;
            const vol = Math.max(0.05, Math.min(1.0, (volPercent || 70) / 100));

            if (type === 'bell') {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(1046.50, now);
                gain.gain.setValueAtTime(vol, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
                osc.connect(gain); gain.connect(ctx.destination);
                osc.start(now); osc.stop(now + 0.5);
            } else if (type === 'double') {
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
            } else if (type === 'arcade') {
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
    // --- 3-TAB NAVIGATION LOGIC ---
    const tabButtons = document.querySelectorAll('.tab-btn[data-tab]');
    const tabPanels = {
        audit: document.getElementById('tab-audit'),
        visuals: document.getElementById('tab-visuals'),
        tools: document.getElementById('tab-tools')
    };
    const validTabs = ['audit', 'visuals', 'tools'];

    function setActiveTab(tabName, options = { save: true, scrollTop: true }) {
        const targetTab = validTabs.includes(tabName) ? tabName : 'audit';
        const { save = true, scrollTop = true } = options || {};

        if (tabButtons && tabButtons.length) {
            tabButtons.forEach((btn) => {
                if (!btn) return;
                const isActive = Boolean(btn.dataset && btn.dataset.tab === targetTab);
                btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
                btn.classList.toggle('active', isActive);
            });
        }

        Object.entries(tabPanels).forEach(([key, panel]) => {
            if (panel) {
                panel.classList.toggle('active', key === targetTab);
            }
        });

        if (scrollTop) {
            try {
                if (typeof window.scrollTo === 'function') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (document.documentElement && typeof document.documentElement.scrollTo === 'function') {
                    document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (document.body && typeof document.body.scrollTo === 'function') {
                    document.body.scrollTo({ top: 0, behavior: 'smooth' });
                }
            } catch (e) {}
        }

        if (save && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ popupActiveTab: targetTab });
        }
    }

    if (tabButtons && tabButtons.length) {
        tabButtons.forEach((btn) => {
            if (!btn) return;
            btn.addEventListener('click', () => {
                setActiveTab(btn.dataset ? btn.dataset.tab : 'audit', { save: true, scrollTop: true });
            });
        });
    }

    chrome.storage.local.get([
        ...toggleIds, ...Object.keys(defaultKeys),
        'customTagText', 'customStylusCSS', 'lockDuration', 'stylusStudioSettings', 'textHighlighterRules',
        'caseSoundType', 'caseSoundVolume',
        'keyReturnWa', 'customWorkingTime', 'customWorkingVolume', 'popupActiveTab'
    ], (result) => {
        setActiveTab(result.popupActiveTab || 'audit', { save: false, scrollTop: false });

        toggleIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                if (defaultOffIds.includes(id)) {
                    el.checked = result[id] === true;
                } else {
                    el.checked = result[id] !== false;
                }
            }
        });

        const soundBox = document.getElementById('soundConfigBox');
        const soundToggle = document.getElementById('enableCaseSound');
        const soundTypeSelect = document.getElementById('caseSoundType');
        const soundVolSlider = document.getElementById('caseSoundVolume');
        const volValText = document.getElementById('volVal');
        const testSoundBtn = document.getElementById('testSoundBtn');

        if (soundBox && soundToggle) {
            soundBox.style.display = soundToggle.checked ? 'flex' : 'none';
            soundToggle.addEventListener('change', (e) => {
                soundBox.style.display = e.target.checked ? 'flex' : 'none';
            });
        }

        if (soundTypeSelect) {
            soundTypeSelect.value = result.caseSoundType || 'chime';
            soundTypeSelect.addEventListener('change', (e) => {
                chrome.storage.local.set({ caseSoundType: e.target.value });
                previewSound(e.target.value, soundVolSlider ? soundVolSlider.value : 70);
            });
        }

        if (soundVolSlider && volValText) {
            const savedVol = result.caseSoundVolume !== undefined ? result.caseSoundVolume : 70;
            soundVolSlider.value = savedVol;
            volValText.textContent = savedVol;
            soundVolSlider.addEventListener('input', (e) => {
                volValText.textContent = e.target.value;
                chrome.storage.local.set({ caseSoundVolume: Number(e.target.value) });
            });
        }

        if (testSoundBtn) {
            testSoundBtn.addEventListener('click', () => {
                previewSound(
                    soundTypeSelect ? soundTypeSelect.value : 'chime',
                    soundVolSlider ? Number(soundVolSlider.value) : 70
                );
            });
        }

        const durationInput = document.getElementById('lockDuration');
        if (durationInput) {
            durationInput.value = result.lockDuration !== undefined ? result.lockDuration : 5;
            durationInput.addEventListener('input', (e) => {
                let val = parseInt(e.target.value, 10);
                if (val < 1 || isNaN(val)) val = 1;
                chrome.storage.local.set({ lockDuration: val });
            });
        }

        const keyBox = document.getElementById('keyConfigBox');
        const shortcutToggle = document.getElementById('enableShortcuts');

        if (keyBox && shortcutToggle) {
            keyBox.style.display = shortcutToggle.checked ? 'flex' : 'none';
            shortcutToggle.addEventListener('change', (e) => {
                keyBox.style.display = e.target.checked ? 'flex' : 'none';
            });
        }

        Object.keys(defaultKeys).forEach(keyId => {
            const input = document.getElementById(keyId);
            if (input) {
                const savedKey = result[keyId] !== undefined ? result[keyId] : defaultKeys[keyId];
                input.value = formatKeyName(savedKey);

                input.addEventListener('keydown', (e) => {
                    e.preventDefault();
                    const newKey = e.key;

                    if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape'].includes(newKey)) {
                        input.blur();
                        return;
                    }

                    input.value = formatKeyName(newKey);
                    chrome.storage.local.set({ [keyId]: newKey });
                    input.blur();
                });
            }
        });

        const tagInput = document.getElementById('customTagText');
        if (tagInput) {
            tagInput.value = result.customTagText !== undefined ? result.customTagText : 'BD-GX3488';
            tagInput.addEventListener('input', (e) => {
                const newText = e.target.value.trim() || 'BD-GX3488';
                chrome.storage.local.set({ customTagText: newText });
            });
        }

              const tagToggle = document.getElementById('enableTag');
        const secretAuditBox = document.getElementById('secretAuditBox');
        if (tagToggle && tagInput && secretAuditBox) {
            tagToggle.addEventListener('change', () => {
                if (tagInput.value.trim().toUpperCase() === 'BD-GX2663') {
                    secretAuditBox.style.display = 'flex';
                }
            });
        }
        const cssEditor = document.getElementById('cssEditor');
        const toggleCssBtn = document.getElementById('toggleCssBtn');
        const resetCssBtn = document.getElementById('resetCssBtn');

        if (cssEditor && toggleCssBtn) {
            
    const stylusStudioPanel = document.getElementById('stylusStudioPanel');
            
const studioPreviewTag = document.getElementById('studioPreviewTag');
const targetSelectorMap = {
tagLabels: '.tag-label, .tag-label.BD-GX3488',
bdGx3488: '.tag-label, .tag-label.BD-GX3488',
operationButtons: '.ant-btn, .el-button, button',
pendingWidget: '#cm-pending-widget, .cm-pending-widget, #pending-widget'
};
const stylusPresets = {
cyberCyan: { bgColor: '#2e343d', textColor: '#00e5ff', borderColor: '#00e5ff', glowColor: '#00e5ff', fontSize: 13, fontWeight: '700', letterSpacing: 0.5, borderRadius: 6, borderWidth: 1.5, paddingX: 10, glowIntensity: 6, opacity: 1 },
neonCrimson: { bgColor: '#2a1218', textColor: '#ff4d6d', borderColor: '#ff4d6d', glowColor: '#ff4d6d', fontSize: 13, fontWeight: '700', letterSpacing: 0.5, borderRadius: 6, borderWidth: 1.5, paddingX: 10, glowIntensity: 8, opacity: 1 },
stealthSlate: { bgColor: '#1e2228', textColor: '#cfd8dc', borderColor: '#546e7a', glowColor: '#546e7a', fontSize: 13, fontWeight: '600', letterSpacing: 0.5, borderRadius: 4, borderWidth: 1, paddingX: 10, glowIntensity: 0, opacity: 0.95 },
highContrast: { bgColor: '#000000', textColor: '#ffff00', borderColor: '#ffffff', glowColor: '#ffff00', fontSize: 14, fontWeight: '800', letterSpacing: 1, borderRadius: 4, borderWidth: 2, paddingX: 12, glowIntensity: 4, opacity: 1 }
};
const defaultStylusSettings = {
targetSelector: 'tagLabels', customSelector: '.cm-tag-label',
bgColor: '#2e343d', textColor: '#00e5ff', borderColor: '#00e5ff', glowColor: '#00e5ff',
grayFrameText: 'Monarch', grayFrameColor: '#07688e', grayFrameMonarchColor: '#ffffff',
fontSize: 13, fontWeight: '700', letterSpacing: 0.5, borderRadius: 6, borderWidth: 1.5, paddingX: 10, glowIntensity: 6, opacity: 1
};
            const customSelectorRow = document.getElementById('stylusCustomSelectorRow');
        const studioInputs = {
            targetSelector: document.getElementById('stylusTargetSelector'),
            customSelector: document.getElementById('stylusCustomSelector'),
            bgColor: document.getElementById('stylusBgColor'),
            textColor: document.getElementById('stylusTextColor'),
            borderColor: document.getElementById('stylusBorderColor'),
            glowColor: document.getElementById('stylusGlowColor'),
    grayFrameColor: document.getElementById('grayFrameColor'),
    grayFrameMonarchColor: document.getElementById('grayFrameMonarchColor'),
            fontSize: document.getElementById('stylusFontSize'),
            fontWeight: document.getElementById('stylusFontWeight'),
            letterSpacing: document.getElementById('stylusLetterSpacing'),
            borderRadius: document.getElementById('stylusBorderRadius'),
            borderWidth: document.getElementById('stylusBorderWidth'),
            paddingX: document.getElementById('stylusPaddingX'),
            glowIntensity: document.getElementById('stylusGlowIntensity'),
grayFrameText: document.getElementById('customGrayFrameText'),
            opacity: document.getElementById('stylusOpacity')
        };
        const applyStudioUI = (s) => {
            if (studioInputs.targetSelector) studioInputs.targetSelector.value = s.targetSelector || 'tagLabels';
            if (studioInputs.customSelector) studioInputs.customSelector.value = s.customSelector || '.cm-tag-label';
            if (customSelectorRow) customSelectorRow.style.display = (s.targetSelector === 'custom') ? 'flex' : 'none';
            if (studioInputs.bgColor) studioInputs.bgColor.value = s.bgColor;
            if (studioInputs.textColor) studioInputs.textColor.value = s.textColor;
            if (studioInputs.borderColor) studioInputs.borderColor.value = s.borderColor;
if (studioInputs.grayFrameText) studioInputs.grayFrameText.value = s.grayFrameText !== undefined ? s.grayFrameText : 'Monarch';
const gfHex = document.getElementById('grayFrameColorHex'); if (gfHex) gfHex.value = s.grayFrameColor || '#07688e';
            if (studioInputs.glowColor) studioInputs.glowColor.value = s.glowColor;
    if (studioInputs.grayFrameColor) studioInputs.grayFrameColor.value = s.grayFrameColor || '#07688e';
    if (studioInputs.grayFrameMonarchColor) studioInputs.grayFrameMonarchColor.value = s.grayFrameMonarchColor || '#ffffff';
            if (studioInputs.fontSize) { studioInputs.fontSize.value = s.fontSize; const v = document.getElementById('stylusFontSizeVal'); if (v) v.textContent = s.fontSize + 'px'; }
            if (studioInputs.fontWeight) { studioInputs.fontWeight.value = s.fontWeight || '700'; const v = document.getElementById('stylusFontWeightVal'); if (v) v.textContent = s.fontWeight || '700'; }
            if (studioInputs.letterSpacing) { studioInputs.letterSpacing.value = s.letterSpacing !== undefined ? s.letterSpacing : 0.5; const v = document.getElementById('stylusLetterSpacingVal'); if (v) v.textContent = (s.letterSpacing !== undefined ? s.letterSpacing : 0.5) + 'px'; }
            if (studioInputs.borderRadius) { studioInputs.borderRadius.value = s.borderRadius; const v = document.getElementById('stylusBorderRadiusVal'); if (v) v.textContent = s.borderRadius + 'px'; }
            if (studioInputs.borderWidth) { studioInputs.borderWidth.value = s.borderWidth; const v = document.getElementById('stylusBorderWidthVal'); if (v) v.textContent = s.borderWidth + 'px'; }
            if (studioInputs.paddingX) { studioInputs.paddingX.value = s.paddingX; const v = document.getElementById('stylusPaddingXVal'); if (v) v.textContent = s.paddingX + 'px'; }
            if (studioInputs.glowIntensity) { studioInputs.glowIntensity.value = s.glowIntensity; const v = document.getElementById('stylusGlowIntensityVal'); if (v) v.textContent = s.glowIntensity + 'px'; }
            if (studioInputs.opacity) { studioInputs.opacity.value = s.opacity; const v = document.getElementById('stylusOpacityVal'); if (v) v.textContent = Math.round(s.opacity * 100) + '%'; }
            if (studioPreviewTag) {
                studioPreviewTag.style.backgroundColor = s.bgColor;
                studioPreviewTag.style.color = s.textColor;
                studioPreviewTag.style.border = s.borderWidth + 'px solid ' + s.borderColor;
                studioPreviewTag.style.borderRadius = s.borderRadius + 'px';
                studioPreviewTag.style.fontSize = s.fontSize + 'px';
                studioPreviewTag.style.fontWeight = s.fontWeight || '700';
                studioPreviewTag.style.letterSpacing = (s.letterSpacing !== undefined ? s.letterSpacing : 0.5) + 'px';
                studioPreviewTag.style.padding = '2px ' + s.paddingX + 'px';
                studioPreviewTag.style.boxShadow = s.glowIntensity > 0 ? '0 0 ' + s.glowIntensity + 'px ' + s.glowColor : 'none';
                studioPreviewTag.style.opacity = s.opacity;
            }
        };
        const generateStudioCSS = (s) => {
            const selector = s.targetSelector === 'custom'
                ? ((s.customSelector || '.cm-tag-label').trim() || '.cm-tag-label')
                : (targetSelectorMap[s.targetSelector] || targetSelectorMap.tagLabels);
            const shadow = s.glowIntensity > 0 ? '0 0 ' + s.glowIntensity + 'px ' + s.glowColor : 'none';
            return selector + ' {\n  background-color: ' + s.bgColor + ' !important;\n  color: ' + s.textColor + ' !important;\n  border: ' + s.borderWidth + 'px solid ' + s.borderColor + ' !important;\n  border-radius: ' + s.borderRadius + 'px !important;\n  font-size: ' + s.fontSize + 'px !important;\n  font-weight: ' + (s.fontWeight || '700') + ' !important;\n  letter-spacing: ' + (s.letterSpacing !== undefined ? s.letterSpacing : 0.5) + 'px !important;\n  padding: 2px ' + s.paddingX + 'px !important;\n  box-shadow: ' + shadow + ' !important;\n  opacity: ' + s.opacity + ' !important;\n}';
        };
        const readStudioUI = () => ({
            targetSelector: studioInputs.targetSelector?.value ?? defaultStylusSettings.targetSelector,
            customSelector: studioInputs.customSelector?.value ?? defaultStylusSettings.customSelector,
            bgColor: studioInputs.bgColor?.value ?? defaultStylusSettings.bgColor,
            textColor: studioInputs.textColor?.value ?? defaultStylusSettings.textColor,
            borderColor: studioInputs.borderColor?.value ?? defaultStylusSettings.borderColor,
            glowColor: studioInputs.glowColor?.value ?? defaultStylusSettings.glowColor,
grayFrameText: studioInputs.grayFrameText?.value ?? defaultStylusSettings.grayFrameText,
        grayFrameColor: studioInputs.grayFrameColor?.value ?? defaultStylusSettings.grayFrameColor,
        grayFrameMonarchColor: studioInputs.grayFrameMonarchColor?.value ?? defaultStylusSettings.grayFrameMonarchColor,
            fontSize: Number(studioInputs.fontSize?.value ?? defaultStylusSettings.fontSize),
            fontWeight: studioInputs.fontWeight?.value ?? defaultStylusSettings.fontWeight,
            letterSpacing: Number(studioInputs.letterSpacing?.value ?? defaultStylusSettings.letterSpacing),
            borderRadius: Number(studioInputs.borderRadius?.value ?? defaultStylusSettings.borderRadius),
            borderWidth: Number(studioInputs.borderWidth?.value ?? defaultStylusSettings.borderWidth),
            paddingX: Number(studioInputs.paddingX?.value ?? defaultStylusSettings.paddingX),
            glowIntensity: Number(studioInputs.glowIntensity?.value ?? defaultStylusSettings.glowIntensity),
            opacity: Number(studioInputs.opacity?.value ?? defaultStylusSettings.opacity)
        });
          if (toggleCssBtn && cssEditor) {  
            toggleCssBtn.addEventListener('click', () => {
                if (!cssEditor) return;
const isHidden = cssEditor.style.display === 'none' || cssEditor.style.display === '';
cssEditor.style.display = isHidden ? 'block' : 'none';
if (stylusStudioPanel) {
stylusStudioPanel.style.display = isHidden ? 'flex' : 'none';
}
toggleCssBtn.classList.toggle('active', isHidden);
});
          }

if (resetCssBtn) {
resetCssBtn.addEventListener('click', () => {
    if (cssEditor) {
cssEditor.value = defaultCSS;
cssEditor.style.display = 'block';
    }
if (stylusStudioPanel) {
applyStudioUI(defaultStylusSettings);
stylusStudioPanel.style.display = 'flex';
}
const resetGrayFrameColor = document.getElementById('grayFrameColor');
const resetGrayFrameMonarchColor = document.getElementById('grayFrameMonarchColor');
if (resetGrayFrameColor) resetGrayFrameColor.value = defaultStylusSettings.grayFrameColor;
const resetGrayFrameText = document.getElementById('customGrayFrameText');
const resetGrayFrameColorHex = document.getElementById('grayFrameColorHex');
if (resetGrayFrameText) resetGrayFrameText.value = defaultStylusSettings.grayFrameText;
if (resetGrayFrameColorHex) resetGrayFrameColorHex.value = defaultStylusSettings.grayFrameColor;
if (resetGrayFrameMonarchColor) resetGrayFrameMonarchColor.value = defaultStylusSettings.grayFrameMonarchColor;
if (toggleCssBtn) toggleCssBtn.classList.add('active');
chrome.storage.local.set({
stylusStudioSettings: { ...defaultStylusSettings },
customStylusCSS: defaultCSS
});
});
}

          if (cssEditor) {  
            cssEditor.addEventListener('input', (e) => {
                chrome.storage.local.set({ customStylusCSS: e.target.value });
            });
          }

          const savedStudio = Object.assign({}, defaultStylusSettings, result.stylusStudioSettings || {});
        applyStudioUI(savedStudio);
    const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const upsertCssRule = (cssText, selector, newRule) => {
        const base = (cssText || '').trim();
        const escaped = escapeRegExp(selector.trim()).replace(/\s+/g, '\\s+');
        const regex = new RegExp('(?:^|\\n)\\s*' + escaped + '\\s*\\{[\\s\\S]*?\\}', 'm');
        if (regex.test(base)) {
            return base.replace(regex, (match) => (match.startsWith('\n') ? '\n' : '') + newRule);
        }
        return base ? base + '\n\n' + newRule : newRule;
    };
    const upsertCssRuleProperty = (cssText, selector, property, value) => {
        const base = (cssText || '').trim();
        const escapedSel = escapeRegExp(selector.trim()).replace(/\s+/g, '\\s+');
        const ruleRegex = new RegExp('((?:^|\\n)\\s*' + escapedSel + '\\s*\\{)([\\s\\S]*?)(\\})', 'm');
        const propRegex = new RegExp('(^|\\n)(\\s*' + escapeRegExp(property) + '\\s*:\\s*)([^;\\n]+)(;?)', 'm');
        if (ruleRegex.test(base)) {
            return base.replace(ruleRegex, (_, open, body, close) => {
                let updatedBody;
                if (propRegex.test(body)) {
                    updatedBody = body.replace(propRegex, '$1$2' + value + '$4');
                } else {
                    const trimmedBody = body.replace(/\s+$/, '');
                    updatedBody = trimmedBody + '\n    ' + property + ': ' + value + ';\n';
                }
                return open + updatedBody + close;
            });
        }
        const newRule = selector + ' {\n    ' + property + ': ' + value + ';\n}';
        return base ? base + '\n\n' + newRule : newRule;
    };
    const syncGrayFrameCSS = (settings, cssText) => {
        let updated = cssText !== undefined ? cssText : (cssEditor ? cssEditor.value : defaultCSS);
        if (!updated || !updated.trim()) updated = defaultCSS;
        const bg = settings.grayFrameColor || defaultStylusSettings.grayFrameColor;
        const monarch = settings.grayFrameMonarchColor || defaultStylusSettings.grayFrameMonarchColor;
        const graySel = new RegExp('(?:^|\\n)\\s*\\.cv-bigo-figure\\.gray,\\s*\\.gray\\s*\\{', 'm').test(updated) ? '.cv-bigo-figure.gray, .gray' : (new RegExp('(?:^|\\n)\\s*\\.cv-bigo-figure\\.gray\\s*\\{', 'm').test(updated) ? '.cv-bigo-figure.gray' : '.cv-bigo-figure.gray, .gray');
        const monarchSel = new RegExp('(?:^|\\n)\\s*\\.cv-bigo-figure\\.gray::after,\\s*\\.gray::after\\s*\\{', 'm').test(updated) ? '.cv-bigo-figure.gray::after, .gray::after' : (new RegExp('(?:^|\\n)\\s*\\.cv-bigo-figure\\.gray::after\\s*\\{', 'm').test(updated) ? '.cv-bigo-figure.gray::after' : '.cv-bigo-figure.gray::after, .gray::after');
        updated = upsertCssRuleProperty(updated, graySel, 'background-color', bg + ' !important');
        updated = upsertCssRuleProperty(updated, monarchSel, 'color', monarch + ' !important');
const rawText = settings.grayFrameText !== undefined ? String(settings.grayFrameText) : defaultStylusSettings.grayFrameText;
const escapedText = rawText.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
updated = upsertCssRuleProperty(updated, monarchSel, 'content', '"' + escapedText + '" !important');
        return updated;
    };
        const initSelector = savedStudio.targetSelector === 'custom' ? ((savedStudio.customSelector || '.cm-tag-label').trim() || '.cm-tag-label') : (targetSelectorMap[savedStudio.targetSelector] || targetSelectorMap.tagLabels);
        const initialCSS = result.customStylusCSS !== undefined ? result.customStylusCSS : syncGrayFrameCSS(savedStudio, upsertCssRule(defaultCSS, initSelector, generateStudioCSS(savedStudio)));
        cssEditor.value = initialCSS;
        if (result.customStylusCSS === undefined) chrome.storage.local.set({ customStylusCSS: initialCSS });
          const syncStudioToEditorAndStorage = (settings, changedKey) => {
        applyStudioUI(settings);
        let updatedCSS = (cssEditor && cssEditor.value && cssEditor.value.trim()) ? cssEditor.value : defaultCSS;
            if (changedKey === 'grayFrameText' || changedKey === 'grayFrameColor' || changedKey === 'grayFrameMonarchColor') {
                updatedCSS = syncGrayFrameCSS(settings, updatedCSS);
        } else {
            const selector = settings.targetSelector === 'custom'
                ? ((settings.customSelector || '.cm-tag-label').trim() || '.cm-tag-label')
                : (targetSelectorMap[settings.targetSelector] || targetSelectorMap.tagLabels);
            const generatedRule = generateStudioCSS(settings);
            updatedCSS = upsertCssRule(updatedCSS, selector, generatedRule);
        }
        if (cssEditor) cssEditor.value = updatedCSS;
        chrome.storage.local.set({ stylusStudioSettings: settings, customStylusCSS: updatedCSS });
    };
    Object.entries(studioInputs).forEach(([key, el]) => {
        if (!el) return;
        const handler = () => syncStudioToEditorAndStorage(readStudioUI(), key);
        el.addEventListener('input', handler);
        el.addEventListener('change', handler);
    });
        document.querySelectorAll('.studio-preset-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const preset = stylusPresets[btn.dataset.preset];
                if (!preset) return;
                const current = readStudioUI();
                const merged = Object.assign({}, current, preset);
                syncStudioToEditorAndStorage(merged);
            });
        });
            const gfColorEl = document.getElementById('grayFrameColor');
const gfHexEl = document.getElementById('grayFrameColorHex');
const gfMonarchEl = document.getElementById('grayFrameMonarchColor');
const gfEyeBtn = document.getElementById('grayFrameEyedropperBtn');
const gfMonarchEyeBtn = document.getElementById('grayFrameMonarchEyedropperBtn');
if (gfColorEl && gfHexEl) {
gfColorEl.addEventListener('input', () => { gfHexEl.value = gfColorEl.value; });
gfColorEl.addEventListener('change', () => { gfHexEl.value = gfColorEl.value; });
const syncGfFromHex = () => {
let v = gfHexEl.value.trim();
if (v && !v.startsWith('#')) v = '#' + v;
if (/^#[0-9a-fA-F]{6}$/.test(v)) {
gfColorEl.value = v.toLowerCase();
syncStudioToEditorAndStorage(readStudioUI(), 'grayFrameColor');
}
};
gfHexEl.addEventListener('input', syncGfFromHex);
gfHexEl.addEventListener('change', syncGfFromHex);
}
if (!window.EyeDropper) {
[gfEyeBtn, gfMonarchEyeBtn].forEach(b => { if (b) { b.style.display = 'none'; b.disabled = true; } });
} else {
    if (gfEyeBtn && gfColorEl) {
gfEyeBtn.addEventListener('click', async () => {
try {
const res = await new window.EyeDropper().open();
if (res && res.sRGBHex) {
const hex = res.sRGBHex.toLowerCase();
gfColorEl.value = hex;
if (gfHexEl) gfHexEl.value = hex;
syncStudioToEditorAndStorage(readStudioUI(), 'grayFrameColor');
}
} catch (err) {
if (!err || err.name !== 'AbortError') console.error(err);
}
});
}
if (gfMonarchEyeBtn && gfMonarchEl) {
gfMonarchEyeBtn.addEventListener('click', async () => {
try {
const res = await new window.EyeDropper().open();
if (res && res.sRGBHex) {
gfMonarchEl.value = res.sRGBHex.toLowerCase();
syncStudioToEditorAndStorage(readStudioUI(), 'grayFrameMonarchColor');
}
} catch (err) {
if (!err || err.name !== 'AbortError') console.error(err);
}
});
}
}
        }
      

        const waUidBox = document.getElementById('waUidConfigBox');
        const waUidToggle = document.getElementById('enableWaUid');
        if (waUidBox && waUidToggle) {
            waUidBox.style.display = waUidToggle.checked ? 'flex' : 'none';
            waUidToggle.addEventListener('change', (e) => {
                waUidBox.style.display = e.target.checked ? 'flex' : 'none';
            });
        }

        const returnWaInput = document.getElementById('keyReturnWa');
        if (returnWaInput) {
            const savedReturnKey = result.keyReturnWa || 'Alt+w';
            returnWaInput.value = formatComboName(savedReturnKey);

            returnWaInput.addEventListener('keydown', (e) => {
                e.preventDefault();
                if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) {
                    return;
                }
                const parts = [];
                if (e.altKey) parts.push('Alt');
                if (e.ctrlKey) parts.push('Ctrl');
                if (e.shiftKey) parts.push('Shift');
                parts.push(e.key);
                const combo = parts.join('+');
                returnWaInput.value = formatComboName(combo);
                chrome.storage.local.set({ keyReturnWa: combo });
                returnWaInput.blur();
            });
        }

        const workingTimeInput = document.getElementById('customWorkingTime');
        if (workingTimeInput) {
            workingTimeInput.value = result.customWorkingTime !== undefined ? result.customWorkingTime : '8.00h';
            workingTimeInput.addEventListener('input', (e) => {
                const newVal = e.target.value.trim() || '8.00h';
                chrome.storage.local.set({ customWorkingTime: newVal });
            });
        }

        const workingVolumeInput = document.getElementById('customWorkingVolume');
        if (workingVolumeInput) {
            workingVolumeInput.value = result.customWorkingVolume !== undefined ? result.customWorkingVolume : '1000';
            workingVolumeInput.addEventListener('input', (e) => {
                const newVal = e.target.value.trim() || '1000';
                chrome.storage.local.set({ customWorkingVolume: newVal });
            });
        }
    
const toggleHighlighterBtn = document.getElementById('toggleHighlighterBtn');
const textHighlighterPanel = document.getElementById('textHighlighterPanel');
if (toggleHighlighterBtn && textHighlighterPanel) {
toggleHighlighterBtn.addEventListener('click', () => {
const isHidden = window.getComputedStyle(textHighlighterPanel).display === 'none';
textHighlighterPanel.style.display = isHidden ? 'block' : 'none';
toggleHighlighterBtn.classList.toggle('active', isHidden);
});
}
let hlRules = Array.isArray(result.textHighlighterRules) ? result.textHighlighterRules.map(r => ({ ...r })) : [];
let activeHlRuleId = hlRules.length > 0 ? hlRules[0].id : null;
const hlAddRuleBtn = document.getElementById('hlAddRuleBtn');
const hlRulesList = document.getElementById('hlRulesList');
const hlEditorBox = document.getElementById('hlEditorBox');
const hlTextInput = document.getElementById('hlTextInput');
const hlRegexError = document.getElementById('hlRegexError');
const hlEachWord = document.getElementById('hlEachWord');
const hlCaseSensitive = document.getElementById('hlCaseSensitive');
const hlIgnoreDiacritics = document.getElementById('hlIgnoreDiacritics');
const hlUseRegex = document.getElementById('hlUseRegex');
const hlAcrossElements = document.getElementById('hlAcrossElements');
const hlPageMatchType = document.getElementById('hlPageMatchType');
const hlPagePattern = document.getElementById('hlPagePattern');
const hlLivePreview = document.getElementById('hlLivePreview');
const hlBold = document.getElementById('hlBold');
const hlItalic = document.getElementById('hlItalic');
const hlUnderline = document.getElementById('hlUnderline');
const hlBgColor = document.getElementById('hlBgColor');
const hlBgColorHex = document.getElementById('hlBgColorHex');
const hlEyedropperBtn = document.getElementById('hlEyedropperBtn'); const hlFontSize = document.getElementById('hlFontSize'); const hlFontSizeReset = document.getElementById('hlFontSizeReset');
const saveHlRules = () => {
chrome.storage.local.set({ textHighlighterRules: hlRules });
};
const getActiveHlRule = () => hlRules.find(r => r.id === activeHlRuleId) || null;
const getContrastTextColor = (hex) => {
if (!hex || typeof hex !== 'string') return '#000000';
let clean = hex.replace('#', '').trim();
if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#000000';
const r = parseInt(clean.slice(0, 2), 16);
const g = parseInt(clean.slice(2, 4), 16);
const b = parseInt(clean.slice(4, 6), 16);
const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
return lum > 0.55 ? '#000000' : '#ffffff';
};
const validateHlRegex = (rule) => {
if (!hlRegexError) return;
if (!rule || !rule.useRegex || !rule.text) {
hlRegexError.textContent = '';
hlRegexError.style.display = 'none';
return;
}
try {
new RegExp(rule.text, rule.caseSensitive ? 'g' : 'gi');
hlRegexError.textContent = '';
hlRegexError.style.display = 'none';
} catch (err) {
hlRegexError.textContent = err && err.message ? err.message : 'Invalid regular expression';
hlRegexError.style.display = 'block';
}
};
const updateHlLivePreview = (rule) => {
if (!hlLivePreview) return;
if (!rule) {
hlLivePreview.textContent = 'Preview';
hlLivePreview.style.backgroundColor = '#FFFF00';
hlLivePreview.style.color = '#000000';
hlLivePreview.style.fontWeight = 'normal';
hlLivePreview.style.fontStyle = 'normal';
hlLivePreview.style.textDecoration = 'none';
return;
}
const bg = rule.backgroundColor || '#FFFF00';
hlLivePreview.textContent = rule.text || 'Preview text';
hlLivePreview.style.backgroundColor = bg;
hlLivePreview.style.color = getContrastTextColor(bg);
hlLivePreview.style.fontWeight = rule.bold ? 'bold' : 'normal';
hlLivePreview.style.fontStyle = rule.italic ? 'italic' : 'normal';
hlLivePreview.style.textDecoration = rule.underline ? 'underline' : 'none'; const parsedFs = parseInt(rule.fontSize, 10); hlLivePreview.style.fontSize = (!isNaN(parsedFs) && parsedFs >= 8 && parsedFs <= 48) ? (parsedFs + 'px') : '';
};
const setHlStyleControlState = (el, active) => {
if (!el) return;
if (el.type === 'checkbox') el.checked = !!active;
else el.classList.toggle('active', !!active);
};
const loadHlEditor = () => {
const rule = getActiveHlRule();
if (hlEditorBox) hlEditorBox.style.display = rule ? 'block' : 'none';
if (!rule) {
validateHlRegex(null);
updateHlLivePreview(null);
return;
}
if (hlTextInput) hlTextInput.value = rule.text || '';
if (hlEachWord) hlEachWord.checked = !!rule.eachWord;
if (hlCaseSensitive) hlCaseSensitive.checked = !!rule.caseSensitive;
if (hlIgnoreDiacritics) hlIgnoreDiacritics.checked = !!rule.ignoreDiacritics;
if (hlUseRegex) hlUseRegex.checked = !!rule.useRegex;
if (hlAcrossElements) hlAcrossElements.checked = rule.acrossElements !== false;
if (hlPageMatchType) {
const mt = rule.matchType || 'domain';
const hasOpt = (val) => Array.from(hlPageMatchType.options).some(o => o.value === val);
if (mt === 'url' && !hasOpt('url') && hasOpt('contains')) hlPageMatchType.value = 'contains';
else if (hasOpt(mt)) hlPageMatchType.value = mt;
}
if (hlPagePattern) hlPagePattern.value = rule.matchValue !== undefined ? rule.matchValue : 'uhgzgnb.com';
const bg = (rule.backgroundColor || '#FFFF00').toLowerCase();
if (hlBgColor) hlBgColor.value = /^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffff00';
if (hlBgColorHex) hlBgColorHex.value = rule.backgroundColor || '#FFFF00';
setHlStyleControlState(hlBold, rule.bold); if (hlFontSize) { const fs = parseInt(rule.fontSize, 10); hlFontSize.value = (!isNaN(fs) && fs >= 8 && fs <= 48) ? String(fs) : ''; }
setHlStyleControlState(hlItalic, rule.italic);
setHlStyleControlState(hlUnderline, rule.underline);
validateHlRegex(rule);
updateHlLivePreview(rule);
};
const closeAllHlMenus = () => {
if (!hlRulesList) return;
hlRulesList.querySelectorAll('.hl-rule-menu').forEach(m => { m.style.display = 'none'; });
};
document.addEventListener('click', (e) => {
if (!e.target.closest || !e.target.closest('.hl-rule-menu-wrap')) closeAllHlMenus();
});
const renderHlRulesList = () => {
if (!hlRulesList) return;
hlRulesList.innerHTML = '';
hlRules.forEach((rule) => {
const row = document.createElement('div');
row.className = 'hl-rule-item' + (rule.id === activeHlRuleId ? ' active' : '');
row.style.cssText = 'display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:4px;cursor:pointer;position:relative;' + (rule.id === activeHlRuleId ? 'background:rgba(59,130,246,0.18);outline:1px solid rgba(59,130,246,0.5);' : '');
const cb = document.createElement('input');
cb.type = 'checkbox';
cb.checked = rule.enabled !== false;
cb.addEventListener('click', (e) => e.stopPropagation());
cb.addEventListener('change', (e) => {
rule.enabled = e.target.checked;
saveHlRules();
});
const label = document.createElement('span');
label.className = 'hl-rule-label';
label.textContent = rule.text ? rule.text : '(Empty rule)';
label.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;';
const selectRule = () => {
activeHlRuleId = rule.id;
renderHlRulesList();
loadHlEditor();
};
label.addEventListener('click', selectRule);
row.addEventListener('click', (e) => {
if (e.target === cb || e.target.closest('.hl-rule-menu-wrap')) return;
selectRule();
});
const menuWrap = document.createElement('div');
menuWrap.className = 'hl-rule-menu-wrap';
menuWrap.style.cssText = 'position:relative;';
const menuBtn = document.createElement('button');
menuBtn.type = 'button';
menuBtn.textContent = '⋮';
menuBtn.title = 'Rule actions';
menuBtn.style.cssText = 'background:transparent;border:none;color:inherit;cursor:pointer;padding:2px 6px;font-size:14px;line-height:1;';
const menu = document.createElement('div');
menu.className = 'hl-rule-menu';
menu.style.cssText = 'display:none;position:absolute;right:0;top:100%;z-index:20;background:#1e293b;border:1px solid rgba(255,255,255,0.15);border-radius:4px;min-width:96px;box-shadow:0 4px 12px rgba(0,0,0,0.4);padding:2px 0;';
const dupBtn = document.createElement('button');
dupBtn.type = 'button';
dupBtn.textContent = 'Duplicate';
dupBtn.style.cssText = 'display:block;width:100%;text-align:left;background:transparent;border:none;color:#e2e8f0;padding:5px 10px;font-size:12px;cursor:pointer;';
dupBtn.addEventListener('click', (e) => {
e.stopPropagation();
const copy = { ...rule, id: 'hl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7) };
const idx = hlRules.findIndex(r => r.id === rule.id);
hlRules.splice(idx + 1, 0, copy);
activeHlRuleId = copy.id;
saveHlRules();
renderHlRulesList();
loadHlEditor();
});
const delBtn = document.createElement('button');
delBtn.type = 'button';
delBtn.textContent = 'Delete';
delBtn.style.cssText = 'display:block;width:100%;text-align:left;background:transparent;border:none;color:#f87171;padding:5px 10px;font-size:12px;cursor:pointer;';
delBtn.addEventListener('click', (e) => {
e.stopPropagation();
hlRules = hlRules.filter(r => r.id !== rule.id);
if (activeHlRuleId === rule.id) activeHlRuleId = hlRules.length > 0 ? hlRules[0].id : null;
saveHlRules();
renderHlRulesList();
loadHlEditor();
});
menuBtn.addEventListener('click', (e) => {
e.stopPropagation();
const wasOpen = menu.style.display === 'block';
closeAllHlMenus();
menu.style.display = wasOpen ? 'none' : 'block';
});
menu.appendChild(dupBtn);
menu.appendChild(delBtn);
menuWrap.appendChild(menuBtn);
menuWrap.appendChild(menu);
row.appendChild(cb);
row.appendChild(label);
row.appendChild(menuWrap);
hlRulesList.appendChild(row);
});
};
if (hlAddRuleBtn) {
hlAddRuleBtn.addEventListener('click', () => {
const newRule = {
id: 'hl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
enabled: true,
text: '',
eachWord: false,
caseSensitive: false,
ignoreDiacritics: false,
useRegex: false,
acrossElements: true,
matchType: 'domain',
matchValue: 'uhgzgnb.com',
backgroundColor: '#FFFF00',
bold: false,
italic: false,
underline: false, fontSize: ''
};
hlRules.push(newRule);
activeHlRuleId = newRule.id;
saveHlRules();
renderHlRulesList();
loadHlEditor();
if (hlTextInput) hlTextInput.focus();
});
}
if (hlTextInput) {
hlTextInput.addEventListener('input', (e) => {
const rule = getActiveHlRule();
if (!rule) return;
rule.text = e.target.value;
validateHlRegex(rule);
updateHlLivePreview(rule);
const activeLabel = hlRulesList && hlRulesList.querySelector('.hl-rule-item.active .hl-rule-label');
if (activeLabel) activeLabel.textContent = rule.text ? rule.text : '(Empty rule)';
saveHlRules();
});
}
const bindHlBool = (el, prop, revalidate) => {
if (!el) return;
el.addEventListener('change', (e) => {
const rule = getActiveHlRule();
if (!rule) return;
rule[prop] = e.target.checked;
if (revalidate) validateHlRegex(rule);
saveHlRules();
});
};
bindHlBool(hlEachWord, 'eachWord', false);
bindHlBool(hlCaseSensitive, 'caseSensitive', true);
bindHlBool(hlIgnoreDiacritics, 'ignoreDiacritics', false);
bindHlBool(hlUseRegex, 'useRegex', true);
bindHlBool(hlAcrossElements, 'acrossElements', false);
if (hlPageMatchType) {
hlPageMatchType.addEventListener('change', (e) => {
const rule = getActiveHlRule();
if (!rule) return;
const raw = e.target.value;
rule.matchType = raw === 'contains' ? 'url' : raw;
saveHlRules();
});
}
if (hlPagePattern) {
hlPagePattern.addEventListener('input', (e) => {
const rule = getActiveHlRule();
if (!rule) return;
rule.matchValue = e.target.value;
saveHlRules();
});
}
const bindHlStyle = (el, prop) => {
if (!el) return;
const evt = el.type === 'checkbox' ? 'change' : 'click';
el.addEventListener(evt, () => {
const rule = getActiveHlRule();
if (!rule) return;
rule[prop] = el.type === 'checkbox' ? el.checked : !rule[prop];
setHlStyleControlState(el, rule[prop]);
updateHlLivePreview(rule);
saveHlRules();
});
};
bindHlStyle(hlBold, 'bold');
bindHlStyle(hlItalic, 'italic');
bindHlStyle(hlUnderline, 'underline'); if (hlFontSize) { const onHlFontSize = (clampVal) => { const rule = getActiveHlRule(); if (!rule) return; const raw = String(hlFontSize.value || '').trim(); if (raw === '') { rule.fontSize = ''; } else { const num = parseInt(raw, 10); if (!isNaN(num)) { const clamped = Math.min(48, Math.max(8, num)); rule.fontSize = clamped; if (clampVal) hlFontSize.value = String(clamped); } } updateHlLivePreview(rule); saveHlRules(); }; hlFontSize.addEventListener('input', () => onHlFontSize(false)); hlFontSize.addEventListener('change', () => onHlFontSize(true)); } if (hlFontSizeReset) { hlFontSizeReset.addEventListener('click', () => { const rule = getActiveHlRule(); if (hlFontSize) hlFontSize.value = ''; if (!rule) return; rule.fontSize = ''; updateHlLivePreview(rule); saveHlRules(); }); }
if (hlBgColor) {
const onHlColorPicker = () => {
const rule = getActiveHlRule();
if (!rule) return;
const hex = hlBgColor.value.toUpperCase();
rule.backgroundColor = hex;
if (hlBgColorHex) hlBgColorHex.value = hex;
updateHlLivePreview(rule);
saveHlRules();
};
hlBgColor.addEventListener('input', onHlColorPicker);
hlBgColor.addEventListener('change', onHlColorPicker);
}
if (hlBgColorHex) {
const onHlColorHex = () => {
const rule = getActiveHlRule();
if (!rule) return;
let v = hlBgColorHex.value.trim();
if (v && !v.startsWith('#')) v = '#' + v;
if (/^#[0-9a-fA-F]{6}$/.test(v)) {
const hex = v.toUpperCase();
rule.backgroundColor = hex;
if (hlBgColor) hlBgColor.value = hex.toLowerCase();
updateHlLivePreview(rule);
saveHlRules();
}
};
hlBgColorHex.addEventListener('input', onHlColorHex);
hlBgColorHex.addEventListener('change', onHlColorHex);
}
if (hlEyedropperBtn) {
if (!window.EyeDropper) {
hlEyedropperBtn.style.display = 'none';
hlEyedropperBtn.disabled = true;
} else {
hlEyedropperBtn.addEventListener('click', async () => {
try {
const res = await new window.EyeDropper().open();
if (res && res.sRGBHex) {
const rule = getActiveHlRule();
if (!rule) return;
const hex = res.sRGBHex.toUpperCase();
rule.backgroundColor = hex;
if (hlBgColor) hlBgColor.value = hex.toLowerCase();
if (hlBgColorHex) hlBgColorHex.value = hex;
updateHlLivePreview(rule);
saveHlRules();
}
} catch (err) {
if (!err || err.name !== 'AbortError') console.error(err);
}
});
}
}
renderHlRulesList();
loadHlEditor();
});
    toggleIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('change', (e) => {
                chrome.storage.local.set({ [id]: e.target.checked });
            });
        }
    });

    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.measurementToolEnabled) {
            const el = document.getElementById('measurementToolEnabled');
            if (el) el.checked = changes.measurementToolEnabled.newValue === true;
        }
    });

    function formatKeyName(key) {
        if (key === ' ') return 'Space';
        return key.toUpperCase();
    }

    function formatComboName(combo) {
        return combo.split('+').map(p => p === ' ' ? 'Space' : (['Alt', 'Ctrl', 'Shift'].includes(p) ? p : p.toUpperCase())).join('+');
    }
});
