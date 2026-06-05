// background/tool-router.js — Routes tool calls to content script or Chrome APIs

export class ToolRouter {
  constructor() {
    this.currentTabId = null;
  }

  async execute(toolName, args) {
    // Get current active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    this.currentTabId = tab?.id;

    switch (toolName) {
      // ── Navigation ──────────────────────────────────────────────────────
      case 'navigate':         return this.navigate(args);
      case 'go_back':          return this.goBack();
      case 'go_forward':       return this.goForward();
      case 'reload_page':      return this.reloadPage();
      case 'open_new_tab':     return this.openNewTab(args);
      case 'close_tab':        return this.closeTab(args);
      case 'switch_tab':       return this.switchTab(args);
      case 'get_all_tabs':     return this.getAllTabs();
      case 'get_tab_info':     return this.getTabInfo();

      // ── DOM (routed to content script) ──────────────────────────────────
      case 'click':
      case 'double_click':
      case 'right_click':
      case 'hover':
      case 'fill_input':
      case 'clear_input':
      case 'select_option':
      case 'select_custom_option':
      case 'check_checkbox':
      case 'press_key':
      case 'scroll':
      case 'scroll_to_element':
      case 'drag_and_drop':
      case 'focus_element':
      case 'upload_file':
      case 'get_page_content':
      case 'get_page_url':
      case 'extract_data':
      case 'get_element_text':
      case 'find_elements':
      case 'get_all_forms':
      case 'get_table_data':
      case 'wait_for_element':
      case 'wait_for_text':
      case 'fill_form':
      case 'submit_form':
      case 'copy_to_clipboard':
        return this.sendToContentScript(toolName, args);

      // ── Wait ────────────────────────────────────────────────────────────
      case 'wait':
        return this.wait(args);

      // ── Screenshot ──────────────────────────────────────────────────────
      case 'take_screenshot':
        return this.takeScreenshot();

      // ── Script ──────────────────────────────────────────────────────────
      case 'execute_script':
        return this.executeScript(args);

      // ── Cookies ─────────────────────────────────────────────────────────
      case 'get_cookies':      return this.getCookies(args);
      case 'set_cookie':       return this.setCookie(args);
      case 'clear_cookies':    return this.clearCookies(args);

      // ── Download ────────────────────────────────────────────────────────
      case 'download_file':    return this.downloadFile(args);

      // ── History ─────────────────────────────────────────────────────────
      case 'search_history':   return this.searchHistory(args);

      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  // ── Navigation ──────────────────────────────────────────────────────────
  async navigate({ url }) {
    if (!url.startsWith('http')) url = 'https://' + url;
    await chrome.tabs.update(this.currentTabId, { url });
    await this.waitForLoad();
    return { success: true, url };
  }

  async goBack() {
    await chrome.tabs.goBack(this.currentTabId);
    await this.waitForLoad();
    return { success: true };
  }

  async goForward() {
    await chrome.tabs.goForward(this.currentTabId);
    await this.waitForLoad();
    return { success: true };
  }

  async reloadPage() {
    await chrome.tabs.reload(this.currentTabId);
    await this.waitForLoad();
    return { success: true };
  }

  async openNewTab({ url = 'about:blank', active = true } = {}) {
    if (url && !url.startsWith('http') && url !== 'about:blank') url = 'https://' + url;
    const tab = await chrome.tabs.create({ url, active });
    if (url !== 'about:blank') await this.waitForLoad(tab.id);
    this.currentTabId = tab.id;
    return { success: true, tabId: tab.id, url };
  }

  async closeTab({ tabId } = {}) {
    await chrome.tabs.remove(tabId || this.currentTabId);
    return { success: true };
  }

  async switchTab({ tabId, index }) {
    let target;
    if (tabId) {
      target = tabId;
    } else if (index !== undefined) {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      target = tabs[index]?.id;
    }
    if (!target) return { error: 'Tab not found' };
    await chrome.tabs.update(target, { active: true });
    this.currentTabId = target;
    return { success: true, tabId: target };
  }

  async getAllTabs() {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    return tabs.map(t => ({ id: t.id, url: t.url, title: t.title, active: t.active }));
  }

  async getTabInfo() {
    const tab = await chrome.tabs.get(this.currentTabId);
    return { id: tab.id, url: tab.url, title: tab.title, favIconUrl: tab.favIconUrl };
  }

  // ── Wait ────────────────────────────────────────────────────────────────
  async wait({ milliseconds = 1000 }) {
    await new Promise(r => setTimeout(r, milliseconds));
    return { success: true, waited: milliseconds };
  }

  async waitForLoad(tabId = null) {
    return new Promise((resolve) => {
      const tid = tabId || this.currentTabId;
      const timeout = setTimeout(() => resolve({ success: true, note: 'timeout' }), 15000);
      const check = async () => {
        try {
          const tab = await chrome.tabs.get(tid);
          if (tab.status === 'complete') {
            clearTimeout(timeout);
            // Give a moment for JS to finish
            setTimeout(() => resolve({ success: true }), 300);
            return;
          }
        } catch {}
        setTimeout(check, 200);
      };
      setTimeout(check, 300);
    });
  }

  // ── Screenshot (returns base64 for vision) ──────────────────────────────
  async takeScreenshot() {
    const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });
    return { success: true, screenshot: dataUrl, type: 'image/png' };
  }

  // ── Script Execution (via chrome.scripting, not new Function) ───────────
  async executeScript({ code }) {
    const results = await chrome.scripting.executeScript({
      target: { tabId: this.currentTabId },
      func: (codeStr) => {
        try {
          return eval(codeStr);
        } catch (e) {
          return { error: e.message };
        }
      },
      args: [code],
      world: 'MAIN', // Run in page context for full access
    });
    return { success: true, result: results[0]?.result };
  }

  // ── Cookies ─────────────────────────────────────────────────────────────
  async getCookies({ name } = {}) {
    const tab = await chrome.tabs.get(this.currentTabId);
    if (name) {
      const cookie = await chrome.cookies.get({ url: tab.url, name });
      return { cookie };
    }
    const cookies = await chrome.cookies.getAll({ url: tab.url });
    return { cookies: cookies.map(c => ({ name: c.name, value: c.value, domain: c.domain })) };
  }

  async setCookie({ name, value, domain, path = '/' }) {
    const tab = await chrome.tabs.get(this.currentTabId);
    await chrome.cookies.set({ url: tab.url, name, value, domain, path });
    return { success: true };
  }

  async clearCookies() {
    const tab = await chrome.tabs.get(this.currentTabId);
    const cookies = await chrome.cookies.getAll({ url: tab.url });
    for (const c of cookies) {
      await chrome.cookies.remove({ url: tab.url, name: c.name });
    }
    return { success: true, cleared: cookies.length };
  }

  // ── Download ────────────────────────────────────────────────────────────
  async downloadFile({ url, filename }) {
    const id = await chrome.downloads.download({ url, filename, saveAs: false });
    return { success: true, downloadId: id };
  }

  // ── History ─────────────────────────────────────────────────────────────
  async searchHistory({ query, maxResults = 20 }) {
    const items = await chrome.history.search({ text: query, maxResults });
    return { items: items.map(i => ({ url: i.url, title: i.title, visitCount: i.visitCount })) };
  }

  // ── Content Script Communication ────────────────────────────────────────
  async sendToContentScript(action, args) {
    try {
      const result = await chrome.tabs.sendMessage(this.currentTabId, { action, args });
      return result;
    } catch (err) {
      // Content script not injected — inject and retry
      try {
        await chrome.scripting.executeScript({
          target: { tabId: this.currentTabId, allFrames: true },
          files: [
            'lib/utils.js',
            'content/element-finder.js',
            'content/dom-tools.js',
            'content/form-filler.js',
            'content/dynamic-form-engine.js',
            'content/page-analyzer.js',
            'content/file-uploader.js',
            'content/custom-controls.js',
            'content/recorder.js',
            'content/content-script.js',
          ],
        });
        await new Promise(r => setTimeout(r, 200));
        return await chrome.tabs.sendMessage(this.currentTabId, { action, args });
      } catch (retryErr) {
        throw new Error(`Cannot communicate with page. It may be a chrome:// page or restricted. Error: ${retryErr.message}`);
      }
    }
  }
}
