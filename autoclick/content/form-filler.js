// content/form-filler.js — Standard form filling with smart field matching

window.FormFiller = {
  async fillForm({ formSelector, data }) {
    const form = formSelector
      ? document.querySelector(formSelector)
      : document.querySelector('form');
    if (!form) throw new Error('Form not found');

    const results = [];
    const fields = this.getFormFields(form);

    for (const [key, value] of Object.entries(data)) {
      const field = this.findMatchingField(fields, key);
      if (!field) {
        results.push({ key, status: 'field_not_found' });
        continue;
      }
      try {
        await this.fillField(field, value);
        results.push({ key, field: field.name || field.id, status: 'success', value });
      } catch (err) {
        results.push({ key, status: 'error', error: err.message });
      }
    }

    return { success: true, results, filledCount: results.filter(r => r.status === 'success').length };
  },

  getFormFields(form) {
    return Array.from(form.querySelectorAll('input, select, textarea'))
      .filter(el => el.type !== 'hidden' && el.type !== 'submit' && el.type !== 'button');
  },

  findMatchingField(fields, key) {
    const keyLower = key.toLowerCase().replace(/[_\s\-]/g, '');
    return fields.find(f => {
      const candidates = [
        f.name, f.id, f.placeholder,
        f.getAttribute('aria-label'),
        f.getAttribute('data-field'),
        f.closest('label')?.textContent?.trim(),
        document.querySelector(`label[for="${f.id}"]`)?.textContent?.trim(),
      ].filter(Boolean).map(s => s.toLowerCase().replace(/[_\s\-]/g, ''));
      return candidates.some(c => c.includes(keyLower) || keyLower.includes(c));
    });
  },

  async fillField(el, value) {
    el.scrollIntoView({ block: 'center' });
    el.focus();
    await sleep(50);

    if (el.tagName === 'SELECT') {
      const opt = Array.from(el.options).find(
        o => o.value === String(value) || o.text.trim().toLowerCase() === String(value).toLowerCase()
      );
      if (opt) el.value = opt.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (el.type === 'checkbox') {
      const shouldCheck = [true, 'true', 1, 'yes', 'on'].includes(value);
      if (el.checked !== shouldCheck) el.click();
    } else if (el.type === 'radio') {
      const radios = document.querySelectorAll(`input[name="${el.name}"]`);
      const radio = Array.from(radios).find(r => r.value === String(value));
      if (radio) radio.click();
    } else if (el.type === 'date') {
      el.value = AutoClickUtils.normalizeDate(value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (el.type === 'file') {
      // Skip file inputs in bulk fill — use upload_file tool instead
      return;
    } else {
      // Text/email/number/textarea — use native setter for React compat
      DOMTools._setNativeValue(el, '');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      DOMTools._setNativeValue(el, String(value));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  },

  async submitForm({ formSelector, buttonSelector }) {
    if (buttonSelector) {
      const btn = ElementFinder.querySelectorOneDeep(buttonSelector);
      if (btn) { btn.click(); return { success: true, method: 'button_click' }; }
    }

    const form = formSelector ? document.querySelector(formSelector) : document.querySelector('form');
    if (!form) throw new Error('Form not found');

    const submitBtn = form.querySelector('[type="submit"], button:not([type="button"]):not([type="reset"])');
    if (submitBtn) {
      submitBtn.click();
      return { success: true, method: 'submit_button' };
    }

    form.requestSubmit?.() || form.submit();
    return { success: true, method: 'form_submit' };
  },
};
