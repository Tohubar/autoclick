// content/custom-controls.js — Handle custom dropdowns (React Select, MUI, etc.)

window.CustomControls = {
  async selectCustomOption({ selector, description, optionText }) {
    // Step 1: Find and click the dropdown trigger
    let trigger;
    if (selector) {
      trigger = ElementFinder.querySelectorOneDeep(selector);
    }
    if (!trigger && description) {
      trigger = ElementFinder.findByDescription(description);
    }
    if (!trigger) throw new Error('Custom dropdown not found');

    trigger.scrollIntoView({ block: 'center' });
    trigger.click();
    await sleep(300);

    // Step 2: Wait for dropdown options to appear
    // Common patterns for custom dropdown option containers
    const optionSelectors = [
      '[class*="option"]', '[class*="Option"]',
      '[role="option"]', '[role="listbox"] > *',
      '[class*="menu"] [class*="item"]',
      '[class*="dropdown"] li', '[class*="dropdown"] [class*="item"]',
      '.ant-select-item', '.MuiMenuItem-root',
      '[class*="select__option"]', // React Select
      '[data-value]',
    ];

    let options = [];
    for (const sel of optionSelectors) {
      await sleep(100);
      options = Array.from(document.querySelectorAll(sel))
        .filter(el => ElementFinder.isVisible(el));
      if (options.length > 0) break;
    }

    if (options.length === 0) {
      throw new Error('Dropdown options did not appear');
    }

    // Step 3: Find and click the matching option
    const target = optionText.toLowerCase().trim();
    const match = options.find(opt => {
      const text = opt.textContent?.trim().toLowerCase();
      return text === target || text?.includes(target);
    });

    if (!match) {
      const available = options.map(o => o.textContent?.trim()).slice(0, 10).join(', ');
      throw new Error(`Option "${optionText}" not found. Available: ${available}`);
    }

    match.scrollIntoView({ block: 'center' });
    match.click();
    await sleep(200);

    return { success: true, selected: match.textContent?.trim() };
  },
};
