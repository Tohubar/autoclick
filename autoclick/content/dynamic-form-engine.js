// content/dynamic-form-engine.js — Sequential fill for dynamic forms
// Handles forms where changing one field updates/reveals other fields

window.DynamicFormEngine = {
  // Fill form fields one at a time, waiting for DOM changes between each
  async fillSequential({ formSelector, fields, waitBetween = 500 }) {
    const form = formSelector
      ? document.querySelector(formSelector)
      : document.querySelector('form');
    if (!form) throw new Error('Form not found');

    const results = [];

    for (const { key, value } of fields) {
      // Re-scan form fields each time (they may have changed)
      const currentFields = FormFiller.getFormFields(form);
      const field = FormFiller.findMatchingField(currentFields, key);

      if (!field) {
        results.push({ key, status: 'field_not_found' });
        continue;
      }

      try {
        await FormFiller.fillField(field, value);
        results.push({ key, status: 'success', value });
      } catch (err) {
        results.push({ key, status: 'error', error: err.message });
        continue;
      }

      // Wait for possible DOM mutations (dependent fields updating)
      await this.waitForMutations(form, waitBetween);
    }

    return {
      success: true,
      results,
      filledCount: results.filter(r => r.status === 'success').length,
    };
  },

  // Wait for DOM mutations or timeout
  waitForMutations(container, timeout = 500) {
    return new Promise(resolve => {
      let resolved = false;
      let mutationTimer = null;

      const observer = new MutationObserver(() => {
        // Reset timer on each mutation (debounce)
        clearTimeout(mutationTimer);
        mutationTimer = setTimeout(() => {
          if (!resolved) {
            resolved = true;
            observer.disconnect();
            resolve();
          }
        }, 200);
      });

      observer.observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });

      // Max wait timeout
      setTimeout(() => {
        if (!resolved) {
          resolved = true;
          observer.disconnect();
          resolve();
        }
      }, timeout);
    });
  },
};
