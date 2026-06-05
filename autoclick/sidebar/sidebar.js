// sidebar/sidebar.js — AutoClick sidebar logic (with chat history)

const state = {
  isAgentRunning: false,
  isRecording: false,
  uploadedFiles: [],
  currentProvider: 'openrouter',
  currentModel: 'anthropic/claude-sonnet-4-5',
  conversations: [],
  activeConversationId: null,
  drawerOpen: false,
};

// ── Init ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  populateModelSelector();
  setupEventListeners();
  setupMessageListener();
  await loadChatHistory();
});

// ── Event Listeners ───────────────────────────────────────────────────────
function setupEventListeners() {
  document.getElementById('send-btn').addEventListener('click', sendMessage);
  document.getElementById('user-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  document.getElementById('file-upload-btn').addEventListener('click', () =>
    document.getElementById('file-input').click());
  document.getElementById('file-input').addEventListener('change', handleFileUpload);
  document.getElementById('clear-files-btn').addEventListener('click', clearFiles);
  document.getElementById('theme-btn').addEventListener('click', toggleTheme);
  document.getElementById('settings-btn').addEventListener('click', () =>
    chrome.runtime.openOptionsPage());

  // New Chat button
  document.getElementById('new-chat-btn').addEventListener('click', startNewChat);

  // History drawer
  document.getElementById('history-btn').addEventListener('click', toggleDrawer);
  document.getElementById('close-drawer-btn').addEventListener('click', toggleDrawer);
  document.getElementById('history-overlay').addEventListener('click', toggleDrawer);

  // Stop button
  document.getElementById('stop-btn').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CANCEL_AGENT' });
    setAgentStatus(false);
    state.isAgentRunning = false;
    appendMessage('system', '⏹️ Cancelled by user.');
  });

  // Model selector
  document.getElementById('model-selector').addEventListener('change', (e) => {
    const val = e.target.value;

    // Handle custom model ID
    if (val === 'custom::custom') {
      const customId = prompt(
        'Enter OpenRouter model ID:\n\nExamples:\n• meta-llama/llama-3.1-405b-instruct\n• mistralai/mixtral-8x22b-instruct\n• qwen/qwen-2.5-72b-instruct\n\nFind models at: https://openrouter.ai/models'
      );
      if (customId && customId.trim()) {
        state.currentProvider = 'openrouter';
        state.currentModel = customId.trim();
        chrome.storage.sync.set({ provider: state.currentProvider, selectedModel: state.currentModel });

        // Add as option and select it
        const selector = document.getElementById('model-selector');
        const optgroup = selector.querySelector('optgroup[label="📝 Custom"]');
        const opt = document.createElement('option');
        opt.value = `openrouter::${customId.trim()}`;
        opt.textContent = `✏️ ${customId.trim()}`;
        opt.selected = true;
        optgroup.insertBefore(opt, optgroup.firstChild);
        appendMessage('system', `Model set to: ${customId.trim()}`);
      } else {
        // Revert to previous selection
        e.target.value = `${state.currentProvider}::${state.currentModel}`;
      }
      return;
    }

    const [provider, ...modelParts] = val.split('::');
    state.currentProvider = provider;
    state.currentModel = modelParts.join('::');
    chrome.storage.sync.set({ provider: state.currentProvider, selectedModel: state.currentModel });
  });

  // Suggestion chips
  document.querySelectorAll('.suggestion-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.getElementById('user-input').textContent = chip.textContent;
      sendMessage();
    });
  });

  // Tool log toggle
  document.getElementById('tool-log-toggle').addEventListener('click', () => {
    document.getElementById('tool-log-body').classList.toggle('collapsed');
  });

  // Record button
  document.getElementById('record-btn').addEventListener('click', toggleRecording);
}

// ── Send Message ──────────────────────────────────────────────────────────
async function sendMessage() {
  if (state.isAgentRunning) return;
  const input = document.getElementById('user-input');
  const text = input.textContent.trim();
  if (!text && state.uploadedFiles.length === 0) return;

  document.getElementById('welcome-screen').style.display = 'none';
  input.textContent = '';

  appendMessage('user', text, state.uploadedFiles);

  state.isAgentRunning = true;
  setAgentStatus(true, 'Thinking...');

  chrome.runtime.sendMessage({
    type: 'USER_MESSAGE',
    content: text,
    files: state.uploadedFiles,
    provider: state.currentProvider,
    model: state.currentModel,
  });

  clearFiles();
}

// ── Message Listener ──────────────────────────────────────────────────────
function setupMessageListener() {
  chrome.runtime.onMessage.addListener((message) => {
    switch (message.type) {
      case 'AGENT_RESPONSE':
        appendMessage('assistant', message.content);
        setAgentStatus(false);
        state.isAgentRunning = false;
        break;

      case 'TOOL_EXECUTING':
        updateToolLog(message.tool, message.args, 'running');
        setAgentStatus(true, getToolStatusText(message.tool, message.args));
        break;

      case 'TOOL_RESULT':
        updateToolLog(message.tool, message.args, 'done', message.result);
        break;

      case 'TOOL_ERROR':
        updateToolLog(message.tool, message.args, 'error', message.error);
        break;

      case 'AGENT_THINKING':
        setAgentStatus(true, message.text || 'Thinking...');
        break;

      case 'AGENT_STEP':
        if (message.content) appendMessage('assistant-step', message.content);
        break;

      case 'AGENT_ERROR':
        appendMessage('error', message.error);
        setAgentStatus(false);
        state.isAgentRunning = false;
        break;

      case 'CONFIRMATION_REQUEST':
        showConfirmation(message.toolCallId, message.question, message.details);
        break;

      case 'CONTEXT_MENU_ASK':
        document.getElementById('user-input').textContent = `Tell me about: "${message.text}"`;
        sendMessage();
        break;

      case 'RECORDING_COMPLETE':
        showRecordingSaveDialog(message.steps);
        break;

      case 'CHAT_CLEARED':
        // Sync UI when background confirms new chat
        break;
    }
  });
}

// ── Confirmation Dialog ───────────────────────────────────────────────────
function showConfirmation(toolCallId, question, details) {
  const area = document.getElementById('confirmation-area');
  area.innerHTML = `
    <div class="confirmation-dialog">
      <h4>⚠️ Confirmation Required</h4>
      <p>${AutoClickUtils.escapeHtml(question)}</p>
      ${details ? `<p style="font-size:11px;color:var(--ac-text-muted)">${AutoClickUtils.escapeHtml(details)}</p>` : ''}
      <div class="confirmation-actions">
        <button class="confirm-btn confirm-approve" id="confirm-yes">✓ Approve</button>
        <button class="confirm-btn confirm-reject" id="confirm-no">✕ Reject</button>
      </div>
    </div>
  `;
  document.getElementById('confirm-yes').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CONFIRMATION_RESPONSE', approved: true });
    area.innerHTML = '';
    appendMessage('system', '✅ User approved the action.');
  });
  document.getElementById('confirm-no').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CONFIRMATION_RESPONSE', approved: false, reason: 'User rejected' });
    area.innerHTML = '';
    appendMessage('system', '❌ User rejected the action.');
  });
}

// ── Recording ─────────────────────────────────────────────────────────────
function toggleRecording() {
  state.isRecording = !state.isRecording;
  const btn = document.getElementById('record-btn');
  if (state.isRecording) {
    btn.classList.add('active');
    btn.title = 'Stop recording';
    btn.innerHTML = '⏹';
    chrome.runtime.sendMessage({ type: 'START_RECORDING' });
    appendMessage('system', '🔴 Recording started. Perform actions in the browser...');
  } else {
    btn.classList.remove('active');
    btn.title = 'Record macro';
    btn.innerHTML = '⏺';
    chrome.runtime.sendMessage({ type: 'STOP_RECORDING' });
  }
}

function showRecordingSaveDialog(steps) {
  const name = prompt(`Save macro? (${steps.length} steps recorded)\nEnter a name:`, `Macro ${new Date().toLocaleDateString()}`);
  if (name) {
    chrome.runtime.sendMessage({
      type: 'SAVE_MACRO',
      macro: { name, steps },
    });
    appendMessage('system', `💾 Macro "${name}" saved (${steps.length} steps).`);
  }
}

// ── UI Helpers ─────────────────────────────────────────────────────────────
function appendMessage(role, content, files = []) {
  const chatArea = document.getElementById('chat-area');
  const msgEl = document.createElement('div');
  msgEl.className = `message message-${role}`;

  let html = '';
  if (role === 'user') {
    html += `<div class="message-avatar user-avatar">You</div>`;
    html += `<div class="message-content">`;
    if (files.length > 0) {
      html += `<div class="attached-files">`;
      files.forEach(f => { html += `<span class="file-chip">📎 ${f.name}</span>`; });
      html += `</div>`;
    }
    html += `<p>${AutoClickUtils.escapeHtml(content)}</p></div>`;
  } else if (role === 'assistant') {
    html += `<div class="message-avatar agent-avatar">AC</div>`;
    html += `<div class="message-content">${markdownToHtml(content)}</div>`;
  } else if (role === 'assistant-step') {
    html += `<div class="message-step">${AutoClickUtils.escapeHtml(content)}</div>`;
  } else if (role === 'error') {
    html += `<div class="message-error">⚠️ ${AutoClickUtils.escapeHtml(content)}</div>`;
  } else if (role === 'system') {
    html += `<div class="message-step" style="color:var(--ac-accent)">${AutoClickUtils.escapeHtml(content)}</div>`;
  }

  msgEl.innerHTML = html;
  chatArea.appendChild(msgEl);
  chatArea.scrollTop = chatArea.scrollHeight;
}

function setAgentStatus(running, text = '') {
  const statusBar = document.getElementById('status-bar');
  const statusText = document.getElementById('status-text');
  const sendBtn = document.getElementById('send-btn');

  if (running) {
    statusBar.classList.remove('hidden');
    statusText.textContent = text;
    sendBtn.disabled = true;
  } else {
    statusBar.classList.add('hidden');
    sendBtn.disabled = false;
    setTimeout(() => { document.getElementById('tool-log').classList.add('hidden'); }, 2000);
  }
}

function updateToolLog(tool, args, status, result = null) {
  const toolLog = document.getElementById('tool-log');
  const toolLogBody = document.getElementById('tool-log-body');
  toolLog.classList.remove('hidden');

  const entry = document.createElement('div');
  entry.className = `tool-entry tool-${status}`;
  const icon = status === 'running' ? '⏳' : status === 'done' ? '✅' : '❌';
  entry.innerHTML = `
    <span class="tool-icon">${icon}</span>
    <span class="tool-name">${AutoClickUtils.formatToolName(tool)}</span>
    <span class="tool-args">${AutoClickUtils.formatToolArgs(args)}</span>
  `;
  toolLogBody.appendChild(entry);
  toolLogBody.scrollTop = toolLogBody.scrollHeight;
}

function getToolStatusText(tool, args) {
  const texts = {
    navigate: `Navigating to ${args?.url}...`,
    click: `Clicking "${args?.description || args?.selector}"...`,
    fill_input: `Typing into "${args?.description || args?.selector}"...`,
    get_page_content: 'Reading page...',
    take_screenshot: 'Taking screenshot...',
    extract_data: `Extracting ${args?.what}...`,
    wait_for_element: 'Waiting for element...',
    fill_form: 'Filling form...',
    submit_form: 'Submitting form...',
    upload_file: `Uploading ${args?.fileName}...`,
    select_custom_option: `Selecting "${args?.optionText}"...`,
    ask_user_confirmation: 'Waiting for your approval...',
  };
  return texts[tool] || `Running ${tool}...`;
}

// ── File Upload ───────────────────────────────────────────────────────────
async function handleFileUpload(e) {
  const files = Array.from(e.target.files);
  if (!files.length) return;
  for (const file of files) {
    const parsed = await window.parseFile(file);
    state.uploadedFiles.push({ name: file.name, type: file.type, size: file.size, data: parsed });
  }
  renderFilePreview();
  e.target.value = '';
}

function renderFilePreview() {
  const preview = document.getElementById('file-preview');
  const fileList = document.getElementById('file-list');
  if (state.uploadedFiles.length === 0) { preview.classList.add('hidden'); return; }
  preview.classList.remove('hidden');
  fileList.innerHTML = state.uploadedFiles.map((f, i) => `
    <div class="file-item">
      <span>${AutoClickUtils.getFileIcon(f.name)}</span>
      <span class="file-name">${f.name}</span>
      <span class="file-size">${AutoClickUtils.formatFileSize(f.size)}</span>
      <button onclick="removeFile(${i})" class="remove-file-btn">✕</button>
    </div>
  `).join('');
}

function removeFile(index) { state.uploadedFiles.splice(index, 1); renderFilePreview(); }
function clearFiles() { state.uploadedFiles = []; renderFilePreview(); }

// ── Chat History System ───────────────────────────────────────────────────

async function startNewChat() {
  resetChatUI();
  const resp = await chrome.runtime.sendMessage({ type: 'NEW_CHAT' });
  if (resp) {
    state.conversations = resp.conversations || [];
    state.activeConversationId = resp.activeConversationId;
    renderConversationList();
  }
  if (state.drawerOpen) toggleDrawer();
}

function resetChatUI() {
  const chatArea = document.getElementById('chat-area');
  chatArea.innerHTML = '';
  chatArea.appendChild(createWelcomeScreen());
  document.getElementById('tool-log-body').innerHTML = '';
  state.isAgentRunning = false;
  setAgentStatus(false);
}

function createWelcomeScreen() {
  const div = document.createElement('div');
  div.id = 'welcome-screen';
  div.className = 'welcome-screen';
  div.innerHTML = `
    <div class="welcome-logo">⚡</div>
    <h2>AutoClick</h2>
    <p>Your AI browser assistant. Try:</p>
    <div class="suggestions">
      <button class="suggestion-chip">Open YouTube and search for tutorials</button>
      <button class="suggestion-chip">Fill the form on this page</button>
      <button class="suggestion-chip">Extract all emails from this page</button>
      <button class="suggestion-chip">Take a screenshot of this page</button>
    </div>
  `;
  div.querySelectorAll('.suggestion-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.getElementById('user-input').textContent = chip.textContent;
      sendMessage();
    });
  });
  return div;
}

// Load active conversation on sidebar open
async function loadChatHistory() {
  const resp = await chrome.runtime.sendMessage({ type: 'GET_CONVERSATIONS' });
  if (resp) {
    state.conversations = resp.conversations || [];
    state.activeConversationId = resp.activeConversationId;
    renderConversationList();

    // Load active conversation's display history
    if (resp.activeConversationId) {
      const switchResp = await chrome.runtime.sendMessage({
        type: 'SWITCH_CONVERSATION',
        conversationId: resp.activeConversationId,
      });
      if (switchResp?.displayHistory?.length > 0) {
        document.getElementById('welcome-screen').style.display = 'none';
        switchResp.displayHistory.forEach(msg => {
          appendMessage(msg.role === 'user' ? 'user' : 'assistant', msg.content);
        });
      }
    }
  }
}

// Switch to an existing conversation
async function switchConversation(convId) {
  if (convId === state.activeConversationId) {
    if (state.drawerOpen) toggleDrawer();
    return;
  }

  resetChatUI();
  const resp = await chrome.runtime.sendMessage({
    type: 'SWITCH_CONVERSATION',
    conversationId: convId,
  });

  if (resp && !resp.error) {
    state.activeConversationId = resp.activeConversationId;
    state.conversations = resp.conversations || state.conversations;
    renderConversationList();

    if (resp.displayHistory?.length > 0) {
      document.getElementById('welcome-screen').style.display = 'none';
      resp.displayHistory.forEach(msg => {
        appendMessage(msg.role === 'user' ? 'user' : 'assistant', msg.content);
      });
    }
  }
  if (state.drawerOpen) toggleDrawer();
}

// Delete a conversation
async function deleteConversation(convId, e) {
  e.stopPropagation();
  if (!confirm('Delete this chat?')) return;

  const resp = await chrome.runtime.sendMessage({
    type: 'DELETE_CONVERSATION',
    conversationId: convId,
  });

  if (resp) {
    state.conversations = resp.conversations || [];
    state.activeConversationId = resp.activeConversationId;
    renderConversationList();

    // If deleted the active one, load the new active
    if (convId === state.activeConversationId || !state.activeConversationId) {
      resetChatUI();
      if (resp.displayHistory?.length > 0) {
        document.getElementById('welcome-screen').style.display = 'none';
        resp.displayHistory.forEach(msg => {
          appendMessage(msg.role === 'user' ? 'user' : 'assistant', msg.content);
        });
      }
    }
  }
}

// ── History Drawer ────────────────────────────────────────────────────────
function toggleDrawer() {
  state.drawerOpen = !state.drawerOpen;
  document.getElementById('history-drawer').classList.toggle('hidden', !state.drawerOpen);
  document.getElementById('history-overlay').classList.toggle('hidden', !state.drawerOpen);
}

function renderConversationList() {
  const list = document.getElementById('conversation-list');
  if (state.conversations.length === 0) {
    list.innerHTML = '<div class="no-chats">No previous chats</div>';
    return;
  }

  list.innerHTML = state.conversations.map(conv => {
    const isActive = conv.id === state.activeConversationId;
    const date = formatRelativeDate(conv.updatedAt);
    const title = AutoClickUtils.escapeHtml(conv.title || 'New Chat');
    return `
      <div class="conv-item ${isActive ? 'conv-active' : ''}" data-id="${conv.id}">
        <div class="conv-info">
          <div class="conv-title">${title}</div>
          <div class="conv-date">${date}</div>
        </div>
        <button class="conv-delete" data-id="${conv.id}" title="Delete">🗑</button>
      </div>
    `;
  }).join('');

  // Attach click handlers
  list.querySelectorAll('.conv-item').forEach(el => {
    el.addEventListener('click', () => switchConversation(el.dataset.id));
  });
  list.querySelectorAll('.conv-delete').forEach(btn => {
    btn.addEventListener('click', (e) => deleteConversation(btn.dataset.id, e));
  });
}

function formatRelativeDate(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

// ── Model Selector (Dynamic — fetches from OpenRouter) ────────────────────
let allOpenRouterModels = []; // Cache

async function populateModelSelector() {
  const selector = document.getElementById('model-selector');

  // Show quick defaults first while we fetch full list
  const quickDefaults = [
    { value: 'openrouter::anthropic/claude-sonnet-4-5', label: '⭐ Claude Sonnet 4.5' },
    { value: 'openrouter::anthropic/claude-opus-4', label: '⭐ Claude Opus 4' },
    { value: 'openrouter::openai/gpt-4o', label: '⭐ GPT-4o' },
    { value: 'openrouter::google/gemini-2.5-pro', label: '⭐ Gemini 2.5 Pro' },
    { value: 'openrouter::google/gemini-2.5-flash', label: '⭐ Gemini 2.5 Flash' },
    { value: 'openrouter::deepseek/deepseek-r1', label: '⭐ DeepSeek R1' },
  ];

  const directModels = [
    { value: 'anthropic::claude-sonnet-4-5-20250514', label: '🔑 Anthropic Direct' },
    { value: 'openai::gpt-4o', label: '🔑 OpenAI Direct' },
    { value: 'google::gemini-2.5-pro', label: '🔑 Google Direct' },
  ];

  // Render quick defaults immediately
  renderModelOptions(selector, quickDefaults, directModels, []);

  // Set saved value
  const current = `${state.currentProvider}::${state.currentModel}`;
  if (selector.querySelector(`option[value="${current}"]`)) {
    selector.value = current;
  }

  // Fetch full OpenRouter model list in background
  fetchOpenRouterModels(selector, quickDefaults, directModels);
}

async function fetchOpenRouterModels(selector, quickDefaults, directModels) {
  try {
    const apiKey = (await chrome.storage.sync.get(['openrouterApiKey'])).openrouterApiKey;
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

    const res = await fetch('https://openrouter.ai/api/v1/models', { headers });
    if (!res.ok) return;
    const data = await res.json();

    // Filter & sort: only models that support tools, sorted by name
    allOpenRouterModels = (data.data || [])
      .filter(m => m.id && m.name)
      .sort((a, b) => a.name.localeCompare(b.name));

    // Group by provider prefix
    const grouped = {};
    const recommendedIds = new Set(quickDefaults.map(d => d.value.split('::')[1]));

    for (const model of allOpenRouterModels) {
      // Skip already-recommended models
      if (recommendedIds.has(model.id)) continue;

      const provider = model.id.split('/')[0] || 'other';
      const providerName = provider.charAt(0).toUpperCase() + provider.slice(1);
      if (!grouped[providerName]) grouped[providerName] = [];

      grouped[providerName].push({
        value: `openrouter::${model.id}`,
        label: model.name,
        context: model.context_length ? `${Math.round(model.context_length / 1024)}K` : '',
        pricing: model.pricing?.prompt ? `$${(parseFloat(model.pricing.prompt) * 1000000).toFixed(2)}/M` : '',
      });
    }

    renderModelOptions(selector, quickDefaults, directModels, grouped);

    // Restore selection
    const current = `${state.currentProvider}::${state.currentModel}`;
    if (selector.querySelector(`option[value="${CSS.escape(current)}"]`) ||
        selector.querySelector(`option[value="${current}"]`)) {
      selector.value = current;
    }

    console.log(`[AutoClick] Loaded ${allOpenRouterModels.length} models from OpenRouter`);
  } catch (err) {
    console.warn('[AutoClick] Could not fetch OpenRouter models:', err.message);
  }
}

function renderModelOptions(selector, quickDefaults, directModels, grouped) {
  let html = '';

  // ⭐ Recommended
  html += `<optgroup label="⭐ Recommended">`;
  html += quickDefaults.map(m => `<option value="${m.value}">${m.label}</option>`).join('');
  html += `</optgroup>`;

  // 🔑 Direct API
  html += `<optgroup label="🔑 Direct API Keys">`;
  html += directModels.map(m => `<option value="${m.value}">${m.label}</option>`).join('');
  html += `</optgroup>`;

  // 📝 Custom model ID
  html += `<optgroup label="📝 Custom">`;
  html += `<option value="custom::custom">✏️ Enter custom model ID...</option>`;
  html += `</optgroup>`;

  // All OpenRouter models grouped by provider
  if (typeof grouped === 'object' && Object.keys(grouped).length > 0) {
    for (const [provider, models] of Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0]))) {
      html += `<optgroup label="🌐 ${provider} (${models.length})">`;
      html += models.map(m => {
        const suffix = m.context ? ` [${m.context}]` : '';
        return `<option value="${m.value}">${m.label}${suffix}</option>`;
      }).join('');
      html += `</optgroup>`;
    }
  }

  selector.innerHTML = html;
}

// ── Settings ──────────────────────────────────────────────────────────────
async function loadSettings() {
  const result = await chrome.storage.sync.get(['selectedModel', 'provider', 'theme']);
  if (result.provider) state.currentProvider = result.provider;
  if (result.selectedModel) state.currentModel = result.selectedModel;
  if (result.theme) document.body.className = `theme-${result.theme}`;
}

function toggleTheme() {
  const isDark = document.body.classList.contains('theme-dark');
  const newTheme = isDark ? 'light' : 'dark';
  document.body.className = `theme-${newTheme}`;
  chrome.storage.sync.set({ theme: newTheme });
  document.getElementById('theme-btn').textContent = isDark ? '🌙' : '☀️';
}

// ── Markdown Parser ───────────────────────────────────────────────────────
function markdownToHtml(text) {
  if (!text) return '';
  return text
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code class="lang-$1">$2</code></pre>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    .replace(/\n/g, '<br>');
}
