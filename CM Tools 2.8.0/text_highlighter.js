(function () {
  'use strict';

  const HIGHLIGHT_CLASS = 'cm-text-highlight';
  const HIGHLIGHT_ATTR = 'data-cm-hl-id';
  const DEBOUNCE_MS = 250;
  const MAX_MARKS_PER_PASS = 400;
  const MAX_PASS_MS = 35;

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

  const SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'INPUT',
    'TEXTAREA',
    'SELECT'
  ]);

  const SKIP_IDS = new Set([
    'cm-digital-clock',
    'live-pending-widget',
    'large-pending-alert',
    'cm-redline-alert',
    'summary-box',
    'countdown-timer',
    'cm-health-reminder',
    'audit-grid-canvas'
  ]);

  const BLOCK_TAGS = new Set([
    'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DETAILS', 'DIALOG',
    'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM',
    'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HGROUP', 'HR', 'LI',
    'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'SUMMARY', 'TABLE', 'TBODY',
    'TD', 'TFOOT', 'TH', 'THEAD', 'TR', 'UL', 'BODY', 'HTML'
  ]);

  let currentRules = [];
  let isEnabled = false;
  let isApplying = false;
  let observer = null;
  let debounceTimer = null;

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

  function isSkippedElement(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) {
      return false;
    }
    if (SKIP_TAGS.has(el.tagName)) {
      return true;
    }
    if (el.isContentEditable) {
      return true;
    }
    const ce = el.getAttribute && el.getAttribute('contenteditable');
    if (ce !== null && ce !== 'false') {
      return true;
    }
    if (el.classList && (el.classList.contains(HIGHLIGHT_CLASS) || el.classList.contains('tag-label'))) {
      return true;
    }
    const id = el.id || '';
    if (id.startsWith('cm-measure-') || SKIP_IDS.has(id)) {
      return true;
    }
    return false;
  }

  function hasSkippedAncestor(node) {
    let cur = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    while (cur) {
      if (isSkippedElement(cur)) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function matchesLocation(rule, loc) {
    const matchType = String(rule.matchType || rule.pageMatchType || 'all').toLowerCase();
    const rawVal = String(rule.matchValue || rule.pageMatchValue || rule.domain || rule.url || '').trim();

    if (matchType === 'all' || matchType === '') {
      return true;
    }
    if (matchType === 'domain') {
      const target = rawVal
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .split('/')[0]
        .split(':')[0]
        .replace(/^\*\./, '');
      if (!target) {
        return false;
      }
      const host = (loc.hostname || '').toLowerCase();
      return host === target || host.endsWith('.' + target);
    }
    if (matchType === 'url') {
      if (!rawVal) {
        return false;
      }
      return (loc.href || '').toLowerCase().includes(rawVal.toLowerCase());
    }
    return false;
  }

  function parseColorToRgb(colorStr) {
    if (!colorStr || typeof colorStr !== 'string') {
      return { r: 255, g: 255, b: 0 };
    }
    const str = colorStr.trim();
    const hexMatch = /^#([0-9a-f]{3,8})$/i.exec(str);
    if (hexMatch) {
      const hex = hexMatch[1];
      if (hex.length === 3 || hex.length === 4) {
        return {
          r: parseInt(hex[0] + hex[0], 16),
          g: parseInt(hex[1] + hex[1], 16),
          b: parseInt(hex[2] + hex[2], 16)
        };
      }
      if (hex.length === 6 || hex.length === 8) {
        return {
          r: parseInt(hex.slice(0, 2), 16),
          g: parseInt(hex.slice(2, 4), 16),
          b: parseInt(hex.slice(4, 6), 16)
        };
      }
    }
    const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(str);
    if (rgbMatch) {
      return {
        r: Math.min(255, parseInt(rgbMatch[1], 10)),
        g: Math.min(255, parseInt(rgbMatch[2], 10)),
        b: Math.min(255, parseInt(rgbMatch[3], 10))
      };
    }
    return { r: 255, g: 255, b: 0 };
  }

  function getContrastColor(bgColor) {
    const { r, g, b } = parseColorToRgb(bgColor);
    const toLinear = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
    return lum > 0.179 ? '#000000' : '#ffffff';
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function stripDiacritics(str) {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function buildNormalizedMap(originalText) {
    let normalized = '';
    const startMap = [];
    const endMap = [];

    for (let i = 0; i < originalText.length; ) {
      const cp = originalText.codePointAt(i);
      const charLen = cp > 0xffff ? 2 : 1;
      const slice = originalText.slice(i, i + charLen);
      const stripped = stripDiacritics(slice);
      for (let j = 0; j < stripped.length; j++) {
        normalized += stripped[j];
        startMap.push(i);
        endMap.push(i + charLen);
      }
      i += charLen;
    }

    return { normalized, startMap, endMap };
  }

  function compileRuleRegex(rule) {
    const rawPattern = String(rule.text ?? rule.pattern ?? rule.keywords ?? '');
    if (!rawPattern || !rawPattern.trim()) {
      return null;
    }

    const flags = rule.caseSensitive ? 'g' : 'gi';
    const ignoreDiacritics = Boolean(rule.ignoreDiacritics);

    if (rule.useRegex) {
      try {
        const pat = ignoreDiacritics ? stripDiacritics(rawPattern) : rawPattern;
        if (!pat.trim()) return null;
        const compiled = new RegExp(pat, flags);
        compiled.lastIndex = 0;
        if (compiled.test('')) {
          return null;
        }
        compiled.lastIndex = 0;
        return compiled;
      } catch (e) {
        return null;
      }
    }

    let terms = rule.eachWord
      ? rawPattern.trim().split(/\s+/).filter(Boolean)
      : [rawPattern];

    if (ignoreDiacritics) {
      terms = terms.map(stripDiacritics).filter(Boolean);
    }

    if (terms.length === 0) {
      return null;
    }

    if (rule.eachWord && terms.length > 1) {
      terms = terms.slice().sort((a, b) => b.length - a.length);
    }

    const escaped = terms.map(escapeRegex);
    try {
      const compiled = new RegExp(escaped.join('|'), flags);
      compiled.lastIndex = 0;
      if (compiled.test('')) {
        return null;
      }
      compiled.lastIndex = 0;
      return compiled;
    } catch (e) {
      return null;
    }
  }

  function isBudgetExceeded(budget) {
    return budget.marks >= MAX_MARKS_PER_PASS || (performance.now() - budget.startTime) > MAX_PASS_MS;
  }

  function findMatchesInText(originalText, regex, ignoreDiacritics, budget) {
    if (!originalText || !regex || isBudgetExceeded(budget)) {
      return [];
    }

    const matches = [];
    const remainingCap = Math.max(0, MAX_MARKS_PER_PASS - budget.marks);
    if (remainingCap === 0) return [];

    regex.lastIndex = 0;

    if (!ignoreDiacritics) {
      let m;
      while ((m = regex.exec(originalText)) !== null) {
        if (m[0].length === 0) {
          regex.lastIndex = Math.max(regex.lastIndex + 1, m.index + 1);
          if (regex.lastIndex > originalText.length) break;
          continue;
        }
        matches.push({ start: m.index, end: m.index + m[0].length });
        if (matches.length >= remainingCap || (performance.now() - budget.startTime) > MAX_PASS_MS) {
          break;
        }
      }
      return matches;
    }

    const { normalized, startMap, endMap } = buildNormalizedMap(originalText);
    if (!normalized) {
      return [];
    }

    let m;
    while ((m = regex.exec(normalized)) !== null) {
      if (m[0].length === 0) {
        regex.lastIndex = Math.max(regex.lastIndex + 1, m.index + 1);
        if (regex.lastIndex > normalized.length) break;
        continue;
      }
      const normStart = m.index;
      const normEnd = m.index + m[0].length;
      const origStart = startMap[normStart];
      let origEnd = endMap[normEnd - 1];

      while (origEnd < originalText.length && /[\u0300-\u036f]/.test(originalText[origEnd])) {
        origEnd += 1;
      }

      if (origStart !== undefined && origEnd !== undefined && origEnd > origStart) {
        matches.push({ start: origStart, end: origEnd });
        if (matches.length >= remainingCap || (performance.now() - budget.startTime) > MAX_PASS_MS) {
          break;
        }
      }
    }

    return matches;
  }

  function createMarkElement(rule, ruleId) {
    const bgColor = rule.backgroundColor || rule.bgColor || rule.color || '#ffff00';
    const mark = document.createElement('mark');
    mark.className = HIGHLIGHT_CLASS;
    mark.setAttribute(HIGHLIGHT_ATTR, String(ruleId));
    mark.style.backgroundColor = bgColor;
    mark.style.color = getContrastColor(bgColor);
    mark.style.borderRadius = '2px';
    if (rule.bold) {
      mark.style.fontWeight = 'bold';
    }
    if (rule.italic) {
      mark.style.fontStyle = 'italic';
    }
    if (rule.underline) {
      mark.style.textDecoration = 'underline';
    }
    if (rule.fontSize !== undefined && rule.fontSize !== null && rule.fontSize !== '') {
      const size = Number(rule.fontSize);
      if (Number.isFinite(size) && size >= 8 && size <= 48) {
        mark.style.setProperty('font-size', `${size}px`, 'important');
      }
    }
    return mark;
  }

  function wrapSingleTextNodeMatches(textNode, matches, rule, ruleId, budget) {
    if (!matches.length || !textNode.parentNode) {
      return;
    }
    for (let i = matches.length - 1; i >= 0; i--) {
      if (isBudgetExceeded(budget)) break;
      const { start, end } = matches[i];
      if (start < 0 || end > textNode.nodeValue.length || start >= end) {
        continue;
      }
      const range = document.createRange();
      range.setStart(textNode, start);
      range.setEnd(textNode, end);
      const mark = createMarkElement(rule, ruleId);
      try {
        range.surroundContents(mark);
        budget.marks += 1;
      } catch (e) {
        // Ignore invalid range errors
      }
    }
  }

  function getNearestBlockContainer(node) {
    let cur = node.parentElement;
    while (cur) {
      if (BLOCK_TAGS.has(cur.tagName)) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return document.body || document.documentElement;
  }

  function collectTextNodes(root, budget) {
    const nodes = [];
    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) {
            return NodeFilter.FILTER_REJECT;
          }
          if (hasSkippedAncestor(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let current;
    while ((current = walker.nextNode()) !== null) {
      nodes.push(current);
      if ((nodes.length & 63) === 0 && (performance.now() - budget.startTime) > MAX_PASS_MS) {
        break;
      }
    }
    return nodes;
  }

  function collectRunsForAcrossElements(root, budget) {
    const runs = [];
    let currentRun = [];
    let currentBlock = null;
    let visited = 0;

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      {
        acceptNode(node) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (isSkippedElement(node)) {
              return NodeFilter.FILTER_REJECT;
            }
            if (node.tagName === 'BR') {
              return NodeFilter.FILTER_ACCEPT;
            }
            return NodeFilter.FILTER_SKIP;
          }
          if (!node.nodeValue) {
            return NodeFilter.FILTER_REJECT;
          }
          if (hasSkippedAncestor(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let current;
    while ((current = walker.nextNode()) !== null) {
      visited += 1;
      if ((visited & 63) === 0 && (performance.now() - budget.startTime) > MAX_PASS_MS) {
        break;
      }
      if (current.nodeType === Node.ELEMENT_NODE && current.tagName === 'BR') {
        if (currentRun.length > 0) {
          runs.push(currentRun);
          currentRun = [];
          currentBlock = null;
        }
        continue;
      }
      const block = getNearestBlockContainer(current);
      if (block !== currentBlock) {
        if (currentRun.length > 0) {
          runs.push(currentRun);
        }
        currentRun = [current];
        currentBlock = block;
      } else {
        currentRun.push(current);
      }
    }

    if (currentRun.length > 0) {
      runs.push(currentRun);
    }
    return runs;
  }

  function applyRuleAcrossElements(root, rule, ruleId, regex, budget) {
    const runs = collectRunsForAcrossElements(root, budget);
    const ignoreDiacritics = Boolean(rule.ignoreDiacritics);

    for (let r = 0; r < runs.length; r++) {
      if (isBudgetExceeded(budget)) break;
      const run = runs[r];
      let combined = '';
      const segments = [];

      for (let i = 0; i < run.length; i++) {
        const node = run[i];
        const text = node.nodeValue || '';
        const start = combined.length;
        combined += text;
        segments.push({ node, start, end: combined.length });
      }

      if (!combined.trim()) {
        continue;
      }

      const matches = findMatchesInText(combined, regex, ignoreDiacritics, budget);
      if (matches.length === 0) {
        continue;
      }

      for (let mIdx = matches.length - 1; mIdx >= 0; mIdx--) {
        if (isBudgetExceeded(budget)) break;
        const match = matches[mIdx];
        for (let sIdx = segments.length - 1; sIdx >= 0; sIdx--) {
          if (isBudgetExceeded(budget)) break;
          const seg = segments[sIdx];
          if (seg.end <= match.start || seg.start >= match.end) {
            continue;
          }
          const localStart = Math.max(0, match.start - seg.start);
          const localEnd = Math.min(seg.end - seg.start, match.end - seg.start);
          if (localStart >= localEnd || !seg.node.parentNode) {
            continue;
          }
          const range = document.createRange();
          range.setStart(seg.node, localStart);
          range.setEnd(seg.node, localEnd);
          const mark = createMarkElement(rule, ruleId);
          try {
            range.surroundContents(mark);
            budget.marks += 1;
          } catch (e) {
            // Ignore invalid range errors
          }
        }
      }
    }
  }

  function applyRuleSingleNode(root, rule, ruleId, regex, budget) {
    const textNodes = collectTextNodes(root, budget);
    const ignoreDiacritics = Boolean(rule.ignoreDiacritics);

    for (let i = 0; i < textNodes.length; i++) {
      if (isBudgetExceeded(budget)) break;
      const node = textNodes[i];
      const matches = findMatchesInText(node.nodeValue, regex, ignoreDiacritics, budget);
      if (matches.length > 0) {
        wrapSingleTextNodeMatches(node, matches, rule, ruleId, budget);
      }
    }
  }

  function clearHighlights() {
    const marks = document.querySelectorAll('mark.' + HIGHLIGHT_CLASS);
    if (marks.length === 0) {
      return;
    }
    const parents = new Set();
    for (let i = 0; i < marks.length; i++) {
      const mark = marks[i];
      const parent = mark.parentNode;
      if (!parent) {
        continue;
      }
      parents.add(parent);
      while (mark.firstChild) {
        parent.insertBefore(mark.firstChild, mark);
      }
      parent.removeChild(mark);
    }
    parents.forEach((parent) => {
      if (parent.isConnected) {
        parent.normalize();
      }
    });
  }

  function observeBody() {
    if (!observer || !document.body) return;
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function applyHighlights() {
    const root = document.body;
    if (!root) {
      return;
    }

    if (observer) {
      observer.disconnect();
    }
    isApplying = true;
    const budget = { startTime: performance.now(), marks: 0 };

    try {
      clearHighlights();

      if (!isEnabled || currentRules.length === 0) {
        return;
      }

      for (let i = 0; i < currentRules.length; i++) {
        if (isBudgetExceeded(budget)) break;
        const rule = currentRules[i];
        const regex = compileRuleRegex(rule);
        if (!regex) {
          continue;
        }
        const ruleId = rule.id !== undefined ? rule.id : i;
        if (rule.acrossElements) {
          applyRuleAcrossElements(root, rule, ruleId, regex, budget);
        } else {
          applyRuleSingleNode(root, rule, ruleId, regex, budget);
        }
      }
    } finally {
      isApplying = false;
      if (isEnabled && currentRules.length > 0 && observer) {
        observeBody();
      }
    }
  }

  function startObserver() {
    if (observer || !document.body || !isEnabled || currentRules.length === 0) {
      return;
    }
    observer = new MutationObserver((mutations) => {
      if (isApplying || !isEnabled || currentRules.length === 0) {
        return;
      }
      if (isExtensionMutation(mutations)) {
        return;
      }
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        applyHighlights();
      }, DEBOUNCE_MS);
    });

    observeBody();
  }

  function stopObserver() {
    clearTimeout(debounceTimer);
    debounceTimer = null;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function evaluateStateAndRun(data, isInitialLoad) {
    const enabledFlag = data.enableTextHighlighter === true;
    const activatedFlag = data.isActivated !== false;
    const rawRules = Array.isArray(data.textHighlighterRules) ? data.textHighlighterRules : [];

    if (!enabledFlag || !activatedFlag) {
      isEnabled = false;
      currentRules = [];
      stopObserver();
      if (!isInitialLoad) {
        isApplying = true;
        try {
          clearHighlights();
        } finally {
          isApplying = false;
        }
      }
      return;
    }

    const matchingRules = rawRules.filter((rule) => {
      if (!rule || rule.enabled === false) {
        return false;
      }
      const pat = String(rule.text ?? rule.pattern ?? rule.keywords ?? '');
      if (!pat.trim()) {
        return false;
      }
      return matchesLocation(rule, window.location);
    });

    isEnabled = matchingRules.length > 0;
    currentRules = isEnabled ? matchingRules : [];

    if (!isEnabled) {
      stopObserver();
      if (!isInitialLoad) {
        isApplying = true;
        try {
          clearHighlights();
        } finally {
          isApplying = false;
        }
      }
      return;
    }

    applyHighlights();
    startObserver();
  }

  function loadAndApply(isInitialLoad) {
    chrome.storage.local.get(
      ['enableTextHighlighter', 'textHighlighterRules', 'isActivated'],
      (data) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          return;
        }
        evaluateStateAndRun(data || {}, isInitialLoad);
      }
    );
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') {
      return;
    }
    if (
      Object.prototype.hasOwnProperty.call(changes, 'enableTextHighlighter') ||
      Object.prototype.hasOwnProperty.call(changes, 'textHighlighterRules') ||
      Object.prototype.hasOwnProperty.call(changes, 'isActivated')
    ) {
      loadAndApply(false);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => loadAndApply(true), { once: true });
  } else {
    loadAndApply(true);
  }
})();
