// lib/utils.js — Shared utilities for AutoClick
// Available in both content scripts and sidebar

window.AutoClickUtils = {
  sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  },

  escapeHtml(text) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(text || ''));
    return div.innerHTML;
  },

  truncate(str, maxLen) {
    if (!str) return '';
    return str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
  },

  formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  },

  getFileIcon(name) {
    const ext = name.split('.').pop().toLowerCase();
    const icons = {
      xlsx: '📊', xls: '📊', csv: '📋', pdf: '📄', txt: '📝',
      json: '🔧', png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️'
    };
    return icons[ext] || '📎';
  },

  formatToolName(tool) {
    return tool.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  },

  formatToolArgs(args) {
    if (!args) return '';
    const key = args.url || args.selector || args.description || args.what || args.value || '';
    return key ? `→ ${this.truncate(String(key), 40)}` : '';
  },

  generateId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  },

  normalizeDate(value) {
    try {
      const d = new Date(value);
      if (!isNaN(d)) return d.toISOString().split('T')[0];
    } catch {}
    return String(value);
  },

  // Estimate token count (rough: 4 chars ≈ 1 token)
  estimateTokens(text) {
    if (!text) return 0;
    if (typeof text === 'object') text = JSON.stringify(text);
    return Math.ceil(text.length / 4);
  },

  // Deep clone with size limit
  safeStringify(obj, maxLen = 2000) {
    try {
      const str = JSON.stringify(obj);
      return str.length > maxLen ? str.slice(0, maxLen) + '...[truncated]' : str;
    } catch {
      return '[unserializable]';
    }
  }
};

// Make sleep globally available for content scripts
if (typeof window !== 'undefined') {
  window.sleep = AutoClickUtils.sleep;
}
