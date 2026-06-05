// content/dom-tools.js — All DOM manipulation functions with contenteditable + framework support

window.DOMTools = {
  // ── Find Element (unified) ──────────────────────────────────────────────
  async findElement({ selector, description, index = 0 }) {
    if (selector) {
      const el = ElementFinder.querySelectorOneDeep(selector) ||
                 document.querySelectorAll(selector)[index];
      if (el) return el;
    }
    if (description) {
      const el = ElementFinder.findByDescription(description, index);
      if (el) return el;
    }
    throw new Error(`Element not found: ${selector || description}`);
  },

  // ── Click ────────────────────────────────────────────────────────────────
  async click({ selector, description, index = 0, force = false }) {
    const el = await this.findElement({ selector, description, index });
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(200);

    if (force) {
      el.click();
    } else {
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      el.click();
    }
    await sleep(300);
    return { success: true, element: getElementInfo(el) };
  },

  async doubleClick({ selector, description, index = 0 }) {
    const el = await this.findElement({ selector, description, index });
    el.scrollIntoView({ block: 'center' });
    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    return { success: true };
  },

  async rightClick({ selector, description }) {
    const el = await this.findElement({ selector, description });
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, button: 2 }));
    return { success: true };
  },

  async hover({ selector, description }) {
    const el = await this.findElement({ selector, description });
    el.scrollIntoView({ block: 'center' });
    el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    return { success: true };
  },

  // ── Fill Input (with contenteditable + React/Vue support) ───────────────
  async fillInput({ selector, description, value, index = 0, clearFirst = true }) {
    const el = await this.findElement({ selector, description, index });
    el.scrollIntoView({ block: 'center' });
    el.focus();
    await sleep(100);

    // Handle contenteditable elements (Gmail, Notion, Slack, etc.)
    if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
      if (clearFirst) {
        el.innerHTML = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      // Use execCommand for best framework compat
      document.execCommand('insertText', false, String(value));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { success: true, value: el.textContent };
    }

    // Standard input/textarea
    if (clearFirst) {
      // Use native setter for React compat
      this._setNativeValue(el, '');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // Type character by character for realistic input
    const strValue = String(value);
    for (const char of strValue) {
      const currentVal = el.value || '';
      this._setNativeValue(el, currentVal + char);
      el.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
      el.dispatchEvent(new KeyboardEvent('keypress', { key: char, bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new KeyboardEvent('keyup', { key: char, bubbles: true }));
      await sleep(15);
    }

    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));

    return { success: true, value: el.value };
  },

  // React/Vue native value setter
  _setNativeValue(el, value) {
    const proto = el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(el, value);
    } else {
      el.value = value;
    }
  },

  async clearInput({ selector, description }) {
    const el = await this.findElement({ selector, description });
    el.focus();
    if (el.isContentEditable) {
      el.innerHTML = '';
    } else {
      this._setNativeValue(el, '');
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { success: true };
  },

  // ── Select Option (native select only) ──────────────────────────────────
  async selectOption({ selector, description, value, label, index: optIndex }) {
    const el = await this.findElement({ selector, description });
    if (el.tagName !== 'SELECT') throw new Error('Not a <select> element. Use select_custom_option for custom dropdowns.');

    if (value !== undefined) {
      el.value = value;
    } else if (label !== undefined) {
      const opt = Array.from(el.options).find(o => o.text.trim().toLowerCase().includes(label.toLowerCase()));
      if (!opt) throw new Error(`Option "${label}" not found`);
      el.value = opt.value;
    } else if (optIndex !== undefined) {
      el.selectedIndex = optIndex;
    }

    // Use native setter for React compat
    this._setNativeValue(el, el.value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('input', { bubbles: true }));

    return { success: true, selectedValue: el.value, selectedText: el.options[el.selectedIndex]?.text };
  },

  // ── Checkbox ─────────────────────────────────────────────────────────────
  async checkCheckbox({ selector, description, checked = true }) {
    const el = await this.findElement({ selector, description });
    if (el.checked !== checked) {
      el.click();
      await sleep(100);
    }
    return { success: true, checked: el.checked };
  },

  // ── Press Key ────────────────────────────────────────────────────────────
  async pressKey({ key, selector, description, modifiers = [] }) {
    let el = document.activeElement;
    if (selector || description) {
      el = await this.findElement({ selector, description });
      el.focus();
    }

    const opts = {
      key, bubbles: true, cancelable: true,
      ctrlKey: modifiers.includes('ctrl'),
      shiftKey: modifiers.includes('shift'),
      altKey: modifiers.includes('alt'),
      metaKey: modifiers.includes('meta'),
    };

    el.dispatchEvent(new KeyboardEvent('keydown', opts));
    el.dispatchEvent(new KeyboardEvent('keypress', opts));
    el.dispatchEvent(new KeyboardEvent('keyup', opts));

    if (key === 'Enter' && el.form) el.form.requestSubmit?.() || el.form.submit?.();
    if (key === 'Tab') {
      const focusable = [...document.querySelectorAll('input,button,a,select,textarea,[tabindex]')].filter(e => ElementFinder.isVisible(e));
      const idx = focusable.indexOf(el);
      focusable[idx + 1]?.focus();
    }

    return { success: true };
  },

  // ── Scroll ───────────────────────────────────────────────────────────────
  async scroll({ direction = 'down', amount = 500, selector }) {
    const target = selector ? document.querySelector(selector) : window;
    const x = direction === 'left' ? -amount : direction === 'right' ? amount : 0;
    const y = direction === 'up' ? -amount : direction === 'down' ? amount : 0;
    target.scrollBy({ left: x, top: y, behavior: 'smooth' });
    await sleep(400);
    return { success: true, scrollY: window.scrollY };
  },

  async scrollToElement({ selector, description }) {
    const el = await this.findElement({ selector, description });
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(500);
    return { success: true };
  },

  // ── Drag and Drop ────────────────────────────────────────────────────────
  async dragAndDrop({ sourceSelector, targetSelector }) {
    const source = document.querySelector(sourceSelector);
    const target = document.querySelector(targetSelector);
    if (!source || !target) throw new Error('Source or target not found');

    const sRect = source.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();

    source.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: sRect.x + sRect.width / 2, clientY: sRect.y + sRect.height / 2 }));
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, clientX: tRect.x + tRect.width / 2, clientY: tRect.y + tRect.height / 2 }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true }));
    source.dispatchEvent(new DragEvent('dragend', { bubbles: true }));

    return { success: true };
  },

  async focusElement({ selector, description }) {
    const el = await this.findElement({ selector, description });
    el.focus();
    return { success: true };
  },

  // ── Get Element Info ─────────────────────────────────────────────────────
  async getElementText({ selector, description, all = false }) {
    if (all && selector) {
      const els = ElementFinder.querySelectorDeep(selector);
      return { texts: els.map(e => e.textContent?.trim()).filter(Boolean) };
    }
    const el = await this.findElement({ selector, description });
    return { text: el?.textContent?.trim() || '' };
  },

  async findElements({ selector, limit = 10 }) {
    const els = ElementFinder.querySelectorDeep(selector).slice(0, limit);
    return {
      count: els.length,
      elements: els.map((el, i) => ({
        index: i,
        text: el.textContent?.trim()?.slice(0, 100),
        tag: el.tagName,
        id: el.id,
        class: el.className,
        href: el.href,
        value: el.value,
      })),
    };
  },

  // ── Wait for Element ─────────────────────────────────────────────────────
  async waitForElement({ selector, timeout = 10000, visible = true }) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const check = () => {
        const el = ElementFinder.querySelectorOneDeep(selector);
        if (el && (!visible || ElementFinder.isVisible(el))) {
          return resolve({ found: true, element: getElementInfo(el) });
        }
        if (Date.now() - start > timeout) {
          return reject(new Error(`Timeout waiting for: ${selector}`));
        }
        setTimeout(check, 200);
      };
      check();
    });
  },

  async waitForText({ text, timeout = 10000 }) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const check = () => {
        if (document.body.textContent.includes(text)) {
          return resolve({ found: true });
        }
        if (Date.now() - start > timeout) {
          return reject(new Error(`Timeout waiting for text: "${text}"`));
        }
        setTimeout(check, 200);
      };
      check();
    });
  },

  // ── Clipboard ────────────────────────────────────────────────────────────
  async copyToClipboard({ text }) {
    await navigator.clipboard.writeText(text);
    return { success: true };
  },
};

// ── Helper ────────────────────────────────────────────────────────────────
function getElementInfo(el) {
  if (!el) return null;
  return {
    tag: el.tagName,
    id: el.id,
    class: typeof el.className === 'string' ? el.className : '',
    text: el.textContent?.trim()?.slice(0, 100),
    value: el.value,
    href: el.href,
    type: el.type,
    visible: ElementFinder.isVisible(el),
  };
}
