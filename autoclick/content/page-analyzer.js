// content/page-analyzer.js — Page structure analysis and data extraction

window.PageAnalyzer = {
  getPageContent({ maxLength = 8000 } = {}) {
    const title = document.title;
    const url = window.location.href;
    const metaDesc = document.querySelector('meta[name="description"]')?.content || '';
    const bodyText = this.getVisibleText(document.body);
    const interactive = ElementFinder.getInteractiveElements();

    return {
      url, title,
      description: metaDesc,
      interactive_elements: interactive.slice(0, 40),
      content: bodyText.slice(0, maxLength),
    };
  },

  extractData({ what }) {
    const w = what.toLowerCase();
    if (w.includes('email')) return { data: this.extractEmails() };
    if (w.includes('phone')) return { data: this.extractPhones() };
    if (w.includes('link') || w.includes('url')) return { data: this.getAllLinks() };
    if (w.includes('image')) return { data: this.getAllImages() };
    if (w.includes('table')) return { data: this.getTableData({}) };
    if (w.includes('price')) return { data: this.extractPrices() };
    if (w.includes('form')) return { data: this.getAllForms() };
    return { data: this.getVisibleText(document.body).slice(0, 5000) };
  },

  extractEmails() {
    const text = document.body.innerText;
    return [...new Set(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [])];
  },

  extractPhones() {
    const text = document.body.innerText;
    return [...new Set((text.match(/(\+?[\d\s\-().]{7,})/g) || []).map(p => p.trim()))];
  },

  extractPrices() {
    const text = document.body.innerText;
    return [...new Set(text.match(/[$£€¥₹][\d,]+(\.\d{2})?|\d+(\.\d{2})?\s*(USD|EUR|GBP|BDT|TK)/gi) || [])];
  },

  getAllLinks() {
    return Array.from(document.querySelectorAll('a[href]'))
      .map(a => ({ text: a.textContent?.trim().slice(0, 80), href: a.href, title: a.title }))
      .filter(l => l.href && !l.href.startsWith('javascript'));
  },

  getAllImages() {
    return Array.from(document.querySelectorAll('img'))
      .map(img => ({ src: img.src, alt: img.alt, width: img.width, height: img.height }))
      .filter(img => img.src);
  },

  getAllForms() {
    return Array.from(document.querySelectorAll('form')).map((form, i) => ({
      index: i,
      id: form.id,
      action: form.action,
      method: form.method,
      fields: Array.from(form.querySelectorAll('input, select, textarea'))
        .filter(f => f.type !== 'hidden')
        .map(f => ({
          name: f.name || f.id,
          type: f.type || f.tagName.toLowerCase(),
          label: document.querySelector(`label[for="${f.id}"]`)?.textContent?.trim()
            || f.closest('label')?.textContent?.trim()
            || f.placeholder
            || f.getAttribute('aria-label'),
          value: f.value,
          required: f.required,
          options: f.tagName === 'SELECT'
            ? Array.from(f.options).map(o => ({ value: o.value, text: o.text }))
            : undefined,
        })),
    }));
  },

  getTableData({ selector, limit = 5 }) {
    const tables = selector
      ? [document.querySelector(selector)]
      : Array.from(document.querySelectorAll('table')).slice(0, limit);

    return tables.filter(Boolean).map((table, i) => {
      const headers = Array.from(table.querySelectorAll('th')).map(th => th.textContent?.trim());
      const rows = Array.from(table.querySelectorAll('tbody tr, tr')).slice(headers.length > 0 ? 0 : 1).map(tr =>
        Array.from(tr.querySelectorAll('td, th')).map(td => td.textContent?.trim())
      );
      return { tableIndex: i, headers, rows: rows.slice(0, 100), rowCount: rows.length };
    });
  },

  getVisibleText(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG'].includes(parent.tagName)) return NodeFilter.FILTER_REJECT;
        try {
          const style = getComputedStyle(parent);
          if (style.display === 'none' || style.visibility === 'hidden') return NodeFilter.FILTER_REJECT;
        } catch { return NodeFilter.FILTER_REJECT; }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const texts = [];
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent?.trim();
      if (text) texts.push(text);
    }
    return texts.join(' ');
  },
};
