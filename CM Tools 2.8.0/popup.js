document.addEventListener('DOMContentLoaded', () => {
    const toggleIds = [
        'enablePendingWidget', 'enableLargeAlert', 'enableRedlineAlert', 'enableAutoMute',
        'enableReminder', 'enableTimer', 'enableCaseSound', 'enableTracker',
        'enableShortcuts', 'lockIgnore', 'lockPunish', 'lockTiered', 'lockShield', 'lockNotMeeting',
        'enableTag', 'enableGridTool', 'enableCustomStyle', 'enableClock', 'use24HourClock',
        'enableWaUid', 'enableWorkingTime', 'enableWorkingVolume', 'measurementToolEnabled'
    ];

    const defaultOffIds = [
        'enableLargeAlert', 'enableGridTool', 'enableCustomStyle', 'enableClock',
        'use24HourClock', 'enableWaUid', 'enableWorkingTime', 'enableWorkingVolume', 'measurementToolEnabled'
    ];

    const defaultKeys = {
        keyIgnore: '`',
        keyPunish: '2',
        keyShield: '3',
        keyTiered: '1',
        keyOk: ' ',
        keyScrollTop: 'w'
    };

    const defaultCSS = `/* Highlight BD-GX3488 Tag */
.tag-label, .tag-label.BD-GX3488 {
    display: inline-block !important;
    margin-top: 6px !important;
    padding: 2px 8px !important;
    background-color: #2CBFFF !important;
    color: #0d1b2a !important;
    border: 1px solid #ffffff !important;
    font-family: 'Arial', sans-serif !important;
    font-size: 15px !important;
    font-weight: bold !important;
    border-radius: 4px !important;
    box-shadow: 0 0 10px rgba(44, 191, 255, 0.7) !important;
}

/* Centered "Gray Frame" Text Overlay */
.cv-bigo-figure.gray::after, .gray::after {
    content: "Gray Frame" !important;
    color: #ffffff !important;
    position: absolute !important;
    top: 50% !important;
    left: 50% !important;
    transform: translate(-50%, -50%) !important;
    text-align: center !important;
    background-color: rgba(25, 28, 32, 0.88) !important;
    border: 1px solid #2CBFFF !important;
    border-radius: 6px !important;
    padding: 3px 10px !important;
    font-family: 'Arial', sans-serif !important;
    font-size: 18px !important;
    font-weight: bold !important;
    font-style: italic !important;
    white-space: nowrap !important;
    box-shadow: 0 0 12px rgba(44, 191, 255, 0.4) !important;
    z-index: 999 !important;
    pointer-events: none !important;
}

/* Smooth Transition Base */
.cv-bigo-figure {
    transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease !important;
}

/* Hover Lift Animation */
.cv-bigo-figure:hover {
    transform: translateY(-4px) !important;
    border-color: #2CBFFF !important;
    box-shadow: 0 4px 14px rgba(44, 191, 255, 0.45) !important;
    z-index: 10 !important;
}

/* Tap / Click Press Animation */
.cv-bigo-figure:active {
    transform: scale(0.92) !important;
    border-color: #2CBFFF !important;
}

/* Gray Frame Design */
.cv-bigo-figure.gray, .gray {
    position: relative !important;
    background-color: #24272b !important;
    border: 1px solid #525860 !important;
    border-radius: 6px !important;
    box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.6) !important;
}

.cv-bigo-figure.gray img, .gray img {
    border: 3px solid rgba(44, 191, 255, 0.35) !important;
    border-radius: 6px !important;
    filter: grayscale(40%) brightness(0.8) !important;
    opacity: 0.7 !important;
}`;

    function previewSound(type, volPercent) {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            const ctx = new AudioCtx();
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

    chrome.storage.local.get([
        ...toggleIds, ...Object.keys(defaultKeys),
        'customTagText', 'customStylusCSS', 'lockDuration', 'stylusStudioSettings',
        'caseSoundType', 'caseSoundVolume',
        'keyReturnWa', 'customWorkingTime', 'customWorkingVolume'
    ], (result) => {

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
grayFrameColor: '#07688e', grayFrameMonarchColor: '#ffffff',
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
            opacity: document.getElementById('stylusOpacity')
        };
        const applyStudioUI = (s) => {
            if (studioInputs.targetSelector) studioInputs.targetSelector.value = s.targetSelector || 'tagLabels';
            if (studioInputs.customSelector) studioInputs.customSelector.value = s.customSelector || '.cm-tag-label';
            if (customSelectorRow) customSelectorRow.style.display = (s.targetSelector === 'custom') ? 'flex' : 'none';
            if (studioInputs.bgColor) studioInputs.bgColor.value = s.bgColor;
            if (studioInputs.textColor) studioInputs.textColor.value = s.textColor;
            if (studioInputs.borderColor) studioInputs.borderColor.value = s.borderColor;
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
            targetSelector: studioInputs.targetSelector ? studioInputs.targetSelector.value : 'tagLabels',
            customSelector: studioInputs.customSelector ? studioInputs.customSelector.value : '.cm-tag-label',
            bgColor: studioInputs.bgColor.value,
            textColor: studioInputs.textColor.value,
            borderColor: studioInputs.borderColor.value,
            glowColor: studioInputs.glowColor.value,
        grayFrameColor: studioInputs.grayFrameColor ? studioInputs.grayFrameColor.value : '#07688e',
        grayFrameMonarchColor: studioInputs.grayFrameMonarchColor ? studioInputs.grayFrameMonarchColor.value : '#ffffff',
            fontSize: Number(studioInputs.fontSize.value),
            fontWeight: studioInputs.fontWeight ? studioInputs.fontWeight.value : '700',
            letterSpacing: studioInputs.letterSpacing ? Number(studioInputs.letterSpacing.value) : 0.5,
            borderRadius: Number(studioInputs.borderRadius.value),
            borderWidth: Number(studioInputs.borderWidth.value),
            paddingX: Number(studioInputs.paddingX.value),
            glowIntensity: Number(studioInputs.glowIntensity.value),
            opacity: Number(studioInputs.opacity.value)
        });
            toggleCssBtn.addEventListener('click', () => {
const isHidden = cssEditor.style.display === 'none' || cssEditor.style.display === '';
cssEditor.style.display = isHidden ? 'block' : 'none';
if (stylusStudioPanel) {
stylusStudioPanel.style.display = isHidden ? 'flex' : 'none';
}
toggleCssBtn.classList.toggle('active', isHidden);
});

if (resetCssBtn) {
resetCssBtn.addEventListener('click', () => {
cssEditor.value = defaultCSS;
cssEditor.style.display = 'block';
if (stylusStudioPanel) {
applyStudioUI(defaultStylusSettings);
stylusStudioPanel.style.display = 'flex';
}
const resetGrayFrameColor = document.getElementById('grayFrameColor');
const resetGrayFrameMonarchColor = document.getElementById('grayFrameMonarchColor');
if (resetGrayFrameColor) resetGrayFrameColor.value = defaultStylusSettings.grayFrameColor;
if (resetGrayFrameMonarchColor) resetGrayFrameMonarchColor.value = defaultStylusSettings.grayFrameMonarchColor;
toggleCssBtn.classList.add('active');
chrome.storage.local.set({
stylusStudioSettings: { ...defaultStylusSettings },
customStylusCSS: defaultCSS
});
});
}

            cssEditor.addEventListener('input', (e) => {
                chrome.storage.local.set({ customStylusCSS: e.target.value });
            });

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
        return updated;
    };}
        const initSelector = savedStudio.targetSelector === 'custom' ? ((savedStudio.customSelector || '.cm-tag-label').trim() || '.cm-tag-label') : (targetSelectorMap[savedStudio.targetSelector] || targetSelectorMap.tagLabels);
        const initialCSS = result.customStylusCSS !== undefined ? result.customStylusCSS : syncGrayFrameCSS(savedStudio, upsertCssRule(defaultCSS, initSelector, generateStudioCSS(savedStudio)));
        cssEditor.value = initialCSS;
        if (result.customStylusCSS === undefined) chrome.storage.local.set({ customStylusCSS: initialCSS });
          const syncStudioToEditorAndStorage = (settings, changedKey) => {
        applyStudioUI(settings);
        let updatedCSS = (cssEditor && cssEditor.value && cssEditor.value.trim()) ? cssEditor.value : defaultCSS;
        if (changedKey === 'grayFrameColor' || changedKey === 'grayFrameMonarchColor') {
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
        })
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
