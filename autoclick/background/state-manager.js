// background/state-manager.js — Conversation state with persistence
// Full chat history system: multiple conversations, per-conversation messages & display history

export class StateManager {
  constructor() {
    this.conversations = new Map();
    this.activeConversationId = null;
    this._loaded = false;
  }

  async ensureLoaded() {
    if (this._loaded) return;
    try {
      const data = await chrome.storage.local.get(['agentState']);
      if (data.agentState) {
        const parsed = JSON.parse(data.agentState);
        if (parsed.conversations) {
          for (const [id, conv] of Object.entries(parsed.conversations)) {
            // Migrate old conversations missing new fields
            if (!conv.displayHistory) conv.displayHistory = [];
            if (!conv.title) conv.title = 'New Chat';
            if (!conv.messages) conv.messages = [];
            this.conversations.set(id, conv);
          }
        }
        this.activeConversationId = parsed.activeConversationId || null;
      }
    } catch (e) {
      console.warn('[AutoClick] State load failed:', e);
    }
    this._loaded = true;
  }

  async persist() {
    const data = {
      conversations: Object.fromEntries(this.conversations),
      activeConversationId: this.activeConversationId,
    };
    await chrome.storage.local.set({ agentState: JSON.stringify(data) });
  }

  createConversation() {
    const id = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.conversations.set(id, {
      id,
      title: 'New Chat',
      messages: [],          // API messages (for AI context)
      displayHistory: [],    // UI display messages {role, content, timestamp}
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    this.activeConversationId = id;
    this.persist();
    return id;
  }

  getConversation(id) {
    return this.conversations.get(id);
  }

  getActiveConversation() {
    if (!this.activeConversationId) return null;
    return this.conversations.get(this.activeConversationId);
  }

  // Get all conversations, sorted by most recent
  getAllConversations() {
    return Array.from(this.conversations.values())
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  // Switch to an existing conversation
  switchConversation(id) {
    if (!this.conversations.has(id)) return false;
    this.activeConversationId = id;
    this.persist();
    return true;
  }

  // Delete a single conversation
  deleteConversation(id) {
    this.conversations.delete(id);
    if (this.activeConversationId === id) {
      // Switch to most recent or null
      const all = this.getAllConversations();
      this.activeConversationId = all.length > 0 ? all[0].id : null;
    }
    this.persist();
    return this.activeConversationId;
  }

  // Rename a conversation
  renameConversation(id, newTitle) {
    const conv = this.conversations.get(id);
    if (conv) {
      conv.title = newTitle;
      this.persist();
    }
  }

  // Auto-title: use first user message as title
  autoTitle(conversationId, firstMessage) {
    const conv = this.conversations.get(conversationId);
    if (conv && conv.title === 'New Chat') {
      // Truncate to 50 chars
      conv.title = firstMessage.length > 50
        ? firstMessage.slice(0, 50) + '...'
        : firstMessage;
      this.persist();
    }
  }

  addMessage(conversationId, message) {
    const conv = this.conversations.get(conversationId);
    if (!conv) return;
    if (!conv.messages) conv.messages = [];
    conv.messages.push(message);
    conv.updatedAt = Date.now();

    // Smart trimming: keep first 2 messages (initial context) + last 148 messages
    if (conv.messages.length > 150) {
      const first2 = conv.messages.slice(0, 2);
      const recent = conv.messages.slice(-148);
      conv.messages = [...first2, { role: 'user', content: '[...earlier messages trimmed to save tokens...]' }, ...recent];
    }
    this.persist();
  }

  getMessages(conversationId) {
    return this.conversations.get(conversationId)?.messages || [];
  }

  // Save display history (what the user sees in the sidebar UI)
  saveDisplayMessage(conversationId, role, content) {
    const conv = this.conversations.get(conversationId);
    if (!conv) return;
    if (!conv.displayHistory) conv.displayHistory = [];
    conv.displayHistory.push({ role, content, timestamp: Date.now() });
    // Keep display history reasonable
    if (conv.displayHistory.length > 200) {
      conv.displayHistory = conv.displayHistory.slice(-200);
    }
    conv.updatedAt = Date.now();
    this.persist();
  }

  getDisplayHistory(conversationId) {
    return this.conversations.get(conversationId)?.displayHistory || [];
  }

  // Legacy: also maintain global conversationHistory for backward compat
  async saveHistory(role, content) {
    // Save to active conversation's display history
    if (this.activeConversationId) {
      this.saveDisplayMessage(this.activeConversationId, role, content);

      // Auto-title on first user message
      if (role === 'user') {
        this.autoTitle(this.activeConversationId, content);
      }
    }

    // Also save to global (for backward compat on reload)
    const { conversationHistory = [] } = await chrome.storage.local.get(['conversationHistory']);
    conversationHistory.push({ role, content, timestamp: Date.now() });
    if (conversationHistory.length > 100) {
      conversationHistory.splice(0, conversationHistory.length - 100);
    }
    await chrome.storage.local.set({ conversationHistory });
  }

  clear() {
    this.conversations.clear();
    this.activeConversationId = null;
    this.persist();
  }
}
