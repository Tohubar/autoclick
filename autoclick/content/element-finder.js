// content/element-finder.js — Smart element detection with Shadow DOM support

window.ElementFinder = {
  // Find element by natural language description
  findByDescription(description, index = 0) {
    const desc = description.toLowerCase().trim();
    const candidates = [];

    const allElements = this.getAllElementsDeep(document);

    // Strategy 1: aria-label
    for (const el of allElements) {
      const ariaLabel = el.getAttribute?.('aria-label');
      if (ariaLabel && ariaLabel.toLowerCase().includes(desc)) {
        candidates.push({ el, score: 100 });
      }
    }

    // Strategy 2: placeholder
    for (const el of allElements) {
      const ph = el.getAttribute?.('placeholder');
      if (ph && ph.toLowerCase().includes(desc)) {
        candidates.push({ el, score: 90 });
      }
    }

    // Strategy 3: label association
    for (const label of this.querySelectorDeep('label')) {
      const text = label.textContent?.trim().toLowerCase();
      if (text && text.includes(desc)) {
        const input = label.control || document.getElementById(label.getAttribute('for'));
        if (input) candidates.push({ el: input, score: 85 });
      }
    }

    // Strategy 4: button/link text content
    for (const el of this.querySelectorDeep('button, a, [role="button"], [role="link"], [role="tab"], [role="menuitem"]')) {
      const text = el.textContent?.trim().toLowerCase();
      if (text && text.includes(desc)) {
        candidates.push({ el, score: 80 });
      }
    }

    // Strategy 5: title attribute
    for (const el of allElements) {
      const title = el.getAttribute?.('title');
      if (title && title.toLowerCase().includes(desc)) {
        candidates.push({ el, score: 75 });
      }
    }

    // Strategy 6: name/id matching
    for (const el of allElements) {
      const name = (el.getAttribute?.('name') || el.id || '').toLowerCase();
      const normalized = desc.replace(/\s+/g, '');
      if (name && (name.includes(normalized) || normalized.includes(name))) {
        candidates.push({ el, score: 70 });
      }
    }

    // Strategy 7: value attribute
    for (const el of allElements) {
      const val = el.getAttribute?.('value');
      if (val && val.toLowerCase().includes(desc)) {
        candidates.push({ el, score: 60 });
      }
    }

    // Strategy 8: data-testid, data-cy, data-qa
    for (const el of allElements) {
      for (const attr of ['data-testid', 'data-cy', 'data-qa', 'data-test']) {
        const val = el.getAttribute?.(attr);
        if (val && val.toLowerCase().includes(desc.replace(/\s+/g, '-'))) {
          candidates.push({ el, score: 65 });
        }
      }
    }

    // Deduplicate, filter visible, sort by score
    const seen = new Set();
    const visible = candidates
      .filter(c => {
        if (seen.has(c.el)) return false;
        seen.add(c.el);
        return this.isVisible(c.el);
      })
      .sort((a, b) => b.score - a.score);

    return visible[index]?.el || null;
  },

  // Check if element is visible
  isVisible(el) {
    if (!el) return false;
    if (el.offsetParent !== null) return true;
    if (el.offsetWidth > 0 || el.offsetHeight > 0) return true;
    // Check for fixed/sticky positioning
    const style = getComputedStyle(el);
    if (style.position === 'fixed' || style.position === 'sticky') return true;
    return false;
  },

  // ── Shadow DOM Deep Query ──────────────────────────────────────────────
  querySelectorDeep(selector, root = document) {
    const results = [];
    const els = root.querySelectorAll(selector);
    results.push(...els);

    // Traverse shadow roots
    const allEls = root.querySelectorAll('*');
    for (const el of allEls) {
      if (el.shadowRoot) {
        results.push(...this.querySelectorDeep(selector, el.shadowRoot));
      }
    }
    return results;
  },

  querySelectorOneDeep(selector, root = document) {
    const el = root.querySelector(selector);
    if (el) return el;

    const allEls = root.querySelectorAll('*');
    for (const host of allEls) {
      if (host.shadowRoot) {
        const found = this.querySelectorOneDeep(selector, host.shadowRoot);
        if (found) return found;
      }
    }
    return null;
  },

  // Get ALL elements including those inside Shadow DOM
  getAllElementsDeep(root = document, depth = 0) {
    if (depth > 5) return []; // Safety limit
    const results = [];
    const els = root.querySelectorAll('*');
    for (const el of els) {
      results.push(el);
      if (el.shadowRoot) {
        results.push(...this.getAllElementsDeep(el.shadowRoot, depth + 1));
      }
    }
    return results;
  },

  // Get all interactive elements for page overview
  getInteractiveElements() {
    const selectors = 'a, button, input, select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"], [role="menuitem"], [onclick], [tabindex]:not([tabindex="-1"])';
    const elements = this.querySelectorDeep(selectors);

    return elements
      .filter(el => this.isVisible(el))
      .slice(0, 100)
      .map((el, i) => ({
        index: i,
        tag: el.tagName,
        type: el.type || el.getAttribute('role') || '',
        text: (el.textContent?.trim() || el.value || el.placeholder || el.getAttribute('aria-label') || '').slice(0, 60),
        id: el.id,
        name: el.getAttribute('name') || '',
        selector: this.generateSelector(el),
      }));
  },

  // Generate a reliable CSS selector for an element
  generateSelector(el) {
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.getAttribute('name')) return `[name="${el.getAttribute('name')}"]`;
    if (el.getAttribute('aria-label')) return `[aria-label="${el.getAttribute('aria-label')}"]`;
    if (el.getAttribute('data-testid')) return `[data-testid="${el.getAttribute('data-testid')}"]`;

    const path = [];
    let current = el;
    while (current && current !== document.body && path.length < 5) {
      let selector = current.tagName.toLowerCase();
      if (current.id) {
        path.unshift(`#${CSS.escape(current.id)}`);
        break;
      }
      const siblings = Array.from(current.parentElement?.children || [])
        .filter(s => s.tagName === current.tagName);
      if (siblings.length > 1) {
        selector += `:nth-of-type(${siblings.indexOf(current) + 1})`;
      }
      path.unshift(selector);
      current = current.parentElement;
    }
    return path.join(' > ');
  }
};
