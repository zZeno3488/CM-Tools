(function () {
    'use strict';

    let isShortcutsEnabled = false;
    let keyMap = {
        keyIgnore: '`',
        keyPunish: '2',
        keyShield: '3',
        keyTiered: '1',
        keyOk: ' ',
        keyScrollTop: 'w',
        keyScrollGrayEnd: 'q'
    };

    chrome.storage.local.get(['enableShortcuts', ...Object.keys(keyMap)], (res) => {
        isShortcutsEnabled = res.enableShortcuts === true;
        Object.keys(keyMap).forEach(k => {
            if (res[k] !== undefined) keyMap[k] = res[k];
        });
    });

    chrome.storage.onChanged.addListener((changes) => {
        if (changes.enableShortcuts !== undefined) {
            isShortcutsEnabled = changes.enableShortcuts.newValue === true;
        }
        Object.keys(keyMap).forEach(k => {
            if (changes[k] !== undefined) keyMap[k] = changes[k].newValue;
        });
    });

    function matchesBoundKey(e, boundKey) {
        if (typeof boundKey !== 'string' || boundKey.length === 0) return false;
        const normalizedBound = boundKey.toLowerCase();
        const pressedKey = typeof e.key === 'string' ? e.key.toLowerCase() : '';

        if (pressedKey === normalizedBound) return true;

        if (/^[a-z]$/.test(normalizedBound)) {
            return e.code === `Key${normalizedBound.toUpperCase()}`;
        }

        if (boundKey === ' ') {
            return e.code === 'Space';
        }

        return false;
    }

    function isElementVisible(el) {
        if (!el || el.offsetParent === null) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    function queryVisible(selector) {
        return Array.from(document.querySelectorAll(selector)).filter(isElementVisible);
    }

    function isExcludedNonGridImage(img) {
        if (!img) return true;
        if (img.closest('.ant-avatar, [class*="avatar" i], [class*="cover" i], [class*="preview" i], [class*="enlarge" i]')) {
            return true;
        }
        return false;
    }

    function findScrollableAncestor(el) {
        let parent = el ? el.parentElement : null;
        while (parent && parent !== document.body && parent !== document.documentElement) {
            const style = window.getComputedStyle(parent);
            const overflowY = style ? style.overflowY : '';
            if (
                (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
                parent.scrollHeight > parent.clientHeight
            ) {
                return parent;
            }
            parent = parent.parentElement;
        }
        return null;
    }

    function highlightElement(el, color = '#2CBFFF', duration = 350) {
        if (!el) return;
        if (el._cmHighlightTimer) {
            clearTimeout(el._cmHighlightTimer);
        } else {
            el._cmOrigOutline = el.style.outline;
            el._cmOrigShadow = el.style.boxShadow;
        }
        el.style.outline = `2px solid ${color}`;
        el.style.boxShadow = `0 0 12px ${color}`;
        el._cmHighlightTimer = setTimeout(() => {
            el.style.outline = el._cmOrigOutline || '';
            el.style.boxShadow = el._cmOrigShadow || '';
            delete el._cmHighlightTimer;
            delete el._cmOrigOutline;
            delete el._cmOrigShadow;
        }, duration);
    }

    function highlightAndClick(btn, color = '#2CBFFF') {
        if (!btn || btn.disabled) return;
        highlightElement(btn, color, 250);
        btn.click();
    }

    function findButtonByText(textArray) {
        const buttons = Array.from(document.querySelectorAll('button, .el-button, .ant-btn'));
        return buttons.find(btn => {
            if (btn.offsetParent === null) return false;
            const txt = (btn.innerText || btn.textContent || '').trim().toLowerCase();
            return textArray.some(target => txt === target.toLowerCase());
        });
    }

    function triggerScrollToTop() {
        // Target the exact Ant Design back-to-top button inside the active tab's screenshot wrapper
        const backTopContent = document.querySelector(
            '.ant-tabs-tabpane-active .live-screenshot-list-wrapper .ant-back-top-content, ' +
            '.live-screenshot-list-wrapper .ant-back-top-content, ' +
            '.ant-back-top-content'
        );
        const backTopWrapper = document.querySelector(
            '.ant-tabs-tabpane-active .live-screenshot-list-wrapper .ant-back-top, ' +
            '.live-screenshot-list-wrapper .ant-back-top, ' +
            '.ant-back-top'
        );

        if (backTopContent) {
            highlightAndClick(backTopContent, '#2CBFFF');
        }
        if (backTopWrapper && backTopWrapper !== backTopContent) {
            backTopWrapper.click();
        }

        // Fallback: if the button isn't rendered yet, scroll the screenshot list directly
        if (!backTopContent && !backTopWrapper) {
            const listEl = document.querySelector('.ant-tabs-tabpane-active .screenshot-list, .ant-tabs-tabpane-active .live-screenshot-list-wrapper');
            if (listEl) listEl.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    function findScrollGrayEndTarget() {
        // Priority 1: Last visible gray frame
        const graySelectors = [
            '.ant-tabs-tabpane-active .cv-bigo-figure.gray',
            '.cv-bigo-figure.gray',
            '.ant-tabs-tabpane-active .screenshot-list .gray, .ant-tabs-tabpane-active .live-screenshot-list-wrapper .gray',
            '.screenshot-list .gray, .live-screenshot-list-wrapper .gray'
        ];

        for (let i = 0; i < graySelectors.length; i++) {
            const matches = queryVisible(graySelectors[i]);
            if (matches.length > 0) {
                return { target: matches[matches.length - 1], isFallbackImage: false };
            }
        }

        // Priority 2: Fallback to last visible screenshot tile/image
        const tileSelectors = [
            '.ant-tabs-tabpane-active .cv-bigo-figure',
            '.cv-bigo-figure'
        ];

        for (let i = 0; i < tileSelectors.length; i++) {
            const matches = queryVisible(tileSelectors[i]);
            if (matches.length > 0) {
                return { target: matches[matches.length - 1], isFallbackImage: true };
            }
        }

        const imgSelectors = [
            '.ant-tabs-tabpane-active .live-screenshot-list-wrapper img, .ant-tabs-tabpane-active .screenshot-list img',
            '.live-screenshot-list-wrapper img, .screenshot-list img'
        ];

        for (let i = 0; i < imgSelectors.length; i++) {
            const matches = queryVisible(imgSelectors[i]).filter(img => !isExcludedNonGridImage(img));
            if (matches.length > 0) {
                return { target: matches[matches.length - 1], isFallbackImage: true };
            }
        }

        return null;
    }

    function triggerScrollGrayEnd() {
        const result = findScrollGrayEndTarget();
        if (!result || !result.target) return;

        const { target, isFallbackImage } = result;
        const scrollContainer = findScrollableAncestor(target);

        if (scrollContainer && typeof scrollContainer.scrollTo === 'function') {
            if (isFallbackImage) {
                scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior: 'smooth' });
            } else {
                const containerRect = scrollContainer.getBoundingClientRect();
                const targetRect = target.getBoundingClientRect();
                const targetTop = Math.max(
                    0,
                    scrollContainer.scrollTop + (targetRect.bottom - containerRect.bottom) + 16
                );
                scrollContainer.scrollTo({ top: targetTop, behavior: 'smooth' });
            }
        } else if (typeof target.scrollIntoView === 'function') {
            target.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }

        highlightElement(target, '#2CBFFF', 350);
    }

    document.addEventListener('keydown', (e) => {
        if (!isShortcutsEnabled) return;

        // Ignore shortcuts when typing in text inputs or textareas
        const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        if (['input', 'textarea', 'select'].includes(activeTag) || document.activeElement?.isContentEditable) {
            return;
        }

        if (e.ctrlKey || e.altKey || e.metaKey) return;

        if (matchesBoundKey(e, keyMap.keyScrollTop)) {
            e.preventDefault();
            triggerScrollToTop();
        } else if (matchesBoundKey(e, keyMap.keyScrollGrayEnd)) {
            e.preventDefault();
            triggerScrollGrayEnd();
        } else if (matchesBoundKey(e, keyMap.keyIgnore)) {
            e.preventDefault();
            const btn = findButtonByText(['ignore']);
            highlightAndClick(btn, '#00ff66');
        } else if (matchesBoundKey(e, keyMap.keyPunish)) {
            e.preventDefault();
            const btn = findButtonByText(['punish']);
            highlightAndClick(btn, '#ff4444');
        } else if (matchesBoundKey(e, keyMap.keyShield)) {
            e.preventDefault();
            const btn = findButtonByText(['screen shield']);
            highlightAndClick(btn, '#ffff00');
        } else if (matchesBoundKey(e, keyMap.keyTiered)) {
            e.preventDefault();
            const btn = findButtonByText(['tiered punishment']);
            highlightAndClick(btn, '#2CBFFF');
        } else if (matchesBoundKey(e, keyMap.keyOk)) {
            e.preventDefault();
            const btn = findButtonByText(['ok', 'confirm', 'submit', 'yes', '确定']);
            highlightAndClick(btn, '#2CBFFF');
        }
    });
})();
