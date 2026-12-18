(function () {
    'use strict';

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

    let isEnabled = true;
    let currentTagText = 'BD-GX3488';
    let observer = null;
    let observerTimer = null;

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

    function injectTag() {
        if (!isEnabled) return;
        const figures = document.querySelectorAll('.cv-bigo-figure.gray:not([data-tagged])');
        for (let i = 0; i < figures.length; i++) {
            const el = figures[i];
            const tag = document.createElement('div');
            tag.className = 'tag-label';
            tag.textContent = currentTagText;
            el.appendChild(tag);
            el.setAttribute('data-tagged', 'true');
        }
    }

    function removeTags() {
        const figures = document.querySelectorAll('.cv-bigo-figure.gray[data-tagged]');
        for (let i = 0; i < figures.length; i++) {
            const el = figures[i];
            const tag = el.querySelector('.tag-label');
            if (tag) tag.remove();
            el.removeAttribute('data-tagged');
        }
    }

    function refreshExistingTags() {
        const tags = document.querySelectorAll('.tag-label');
        for (let i = 0; i < tags.length; i++) {
            if (tags[i].textContent !== currentTagText) {
                tags[i].textContent = currentTagText;
            }
        }
    }

    function startObserver() {
        if (observer || !document.body || !isEnabled) return;
        observer = new MutationObserver((mutations) => {
            if (!isEnabled || isExtensionMutation(mutations)) return;
            if (observerTimer) clearTimeout(observerTimer);
            observerTimer = setTimeout(() => {
                observerTimer = null;
                injectTag();
            }, OBSERVER_DEBOUNCE_MS);
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    function stopObserver() {
        if (observerTimer) {
            clearTimeout(observerTimer);
            observerTimer = null;
        }
        if (observer) {
            observer.disconnect();
            observer = null;
        }
    }

    chrome.storage.local.get({ enableTag: true, customTagText: 'BD-GX3488' }, (res) => {
        isEnabled = res.enableTag !== false;
        currentTagText = res.customTagText || 'BD-GX3488';

        if (isEnabled) {
            injectTag();
            startObserver();
        } else {
            stopObserver();
            removeTags();
        }
    });

    chrome.storage.onChanged.addListener((changes) => {
        if (changes.enableTag) {
            isEnabled = changes.enableTag.newValue !== false;
            if (isEnabled) {
                injectTag();
                startObserver();
            } else {
                stopObserver();
                removeTags();
            }
        }

        if (changes.customTagText) {
            currentTagText = changes.customTagText.newValue || 'BD-GX3488';
            if (isEnabled) refreshExistingTags();
        }
    });
})();
