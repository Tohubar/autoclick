// background/service-worker.js — Entry point for AutoClick background
// Supports full chat history: multiple conversations, switching, deleting
import { AgentLoop } from './agent-loop.js';
import { StateManager } from './state-manager.js';
import { MacroStore } from './macro-store.js';
import { ToolRouter } from './tool-router.js';
import { startKeepAlive, stopKeepAlive } from './keep-alive.js';
import { DEFAULT_SETTINGS } from '../lib/constants.js';

const stateManager = new StateManager();
const macroStore = new MacroStore();
let activeLoop = null;
let currentConvId = null;

function getOrCreateLoop(provider, model) {
  const convId = stateManager.activeConversationId;

  if (activeLoop && currentConvId === convId) {
    activeLoop.provider = provider;
    activeLoop.model = model;
    return activeLoop;
  }

  activeLoop = new AgentLoop({
    provider: provider || 'openrouter',
    model: model || DEFAULT_SETTINGS.selectedModel,
    stateManager,
  });
  currentConvId = convId;
  return activeLoop;
}

// ── Extension Lifecycle ───────────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') {
    await chrome.storage.sync.set(DEFAULT_SETTINGS);
    chrome.tabs.create({ url: 'settings/settings.html' });
  }

  chrome.contextMenus.create({
    id: 'autoclick-ask',
    title: 'Ask AutoClick about this',
    contexts: ['selection', 'page'],
  });
});

chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// ── Message Handler ───────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(result => {
    sendResponse(result ?? { ok: true });
  }).catch(err => {
    console.error('[AutoClick] Error:', err);
    sendResponse({ error: err.message });
    chrome.runtime.sendMessage({
      type: 'AGENT_ERROR',
      error: err.message || 'An unexpected error occurred.',
    }).catch(() => {});
  });
  return true;
});

async function handleMessage(message, sender) {
  await stateManager.ensureLoaded();

  switch (message.type) {
    case 'USER_MESSAGE': {
      const { content, files, provider, model } = message;

      startKeepAlive();

      // Ensure active conversation exists
      if (!stateManager.activeConversationId) {
        stateManager.createConversation();
      }

      const loop = getOrCreateLoop(provider, model);

      // Fire-and-forget: run agent loop without blocking sendResponse
      loop.run(content, files).catch(err => {
        console.error('[AutoClick] Agent error:', err);
        chrome.runtime.sendMessage({
          type: 'AGENT_ERROR',
          error: err.message,
        }).catch(() => {});
      }).finally(() => {
        stopKeepAlive();
      });

      // Respond immediately
      return { ok: true };
    }

    case 'CANCEL_AGENT': {
      if (activeLoop) {
        activeLoop.abort();
      }
      break;
    }

    case 'CONFIRMATION_RESPONSE': {
      if (activeLoop) {
        activeLoop.resolveConfirmation(message.approved, message.reason);
      }
      break;
    }

    // ── Chat History Management ────────────────────────────────────────────

    case 'NEW_CHAT': {
      if (activeLoop) activeLoop.abort();
      stateManager.createConversation();
      activeLoop = null;
      currentConvId = null;

      // Clear global display history
      await chrome.storage.local.remove(['conversationHistory']);

      return {
        activeConversationId: stateManager.activeConversationId,
        conversations: stateManager.getAllConversations(),
      };
    }

    case 'GET_CONVERSATIONS': {
      return {
        conversations: stateManager.getAllConversations(),
        activeConversationId: stateManager.activeConversationId,
      };
    }

    case 'SWITCH_CONVERSATION': {
      if (activeLoop) activeLoop.abort();
      const switched = stateManager.switchConversation(message.conversationId);
      if (!switched) return { error: 'Conversation not found' };

      activeLoop = null;
      currentConvId = null;

      const conv = stateManager.getConversation(message.conversationId);
      return {
        activeConversationId: message.conversationId,
        displayHistory: conv?.displayHistory || [],
        conversations: stateManager.getAllConversations(),
      };
    }

    case 'DELETE_CONVERSATION': {
      const newActiveId = stateManager.deleteConversation(message.conversationId);
      activeLoop = null;
      currentConvId = null;

      const activeConv = newActiveId ? stateManager.getConversation(newActiveId) : null;
      return {
        activeConversationId: newActiveId,
        displayHistory: activeConv?.displayHistory || [],
        conversations: stateManager.getAllConversations(),
      };
    }

    case 'RENAME_CONVERSATION': {
      stateManager.renameConversation(message.conversationId, message.title);
      return { conversations: stateManager.getAllConversations() };
    }

    case 'CLEAR_CONVERSATION': {
      if (activeLoop) activeLoop.abort();
      stateManager.clear();
      activeLoop = null;
      currentConvId = null;
      await chrome.storage.local.remove(['conversationHistory']);
      break;
    }

    // ── Macro Messages ──────────────────────────────────────────────────
    case 'SAVE_MACRO': {
      const macro = await macroStore.save(message.macro);
      chrome.runtime.sendMessage({ type: 'MACRO_SAVED', macro }).catch(() => {});
      break;
    }

    case 'GET_MACROS': {
      const macros = await macroStore.getAll();
      chrome.runtime.sendMessage({ type: 'MACROS_LIST', macros }).catch(() => {});
      break;
    }

    case 'DELETE_MACRO': {
      await macroStore.remove(message.macroId);
      break;
    }

    case 'REPLAY_MACRO': {
      const macro = await macroStore.get(message.macroId);
      if (!macro) return;

      startKeepAlive();
      const router = new ToolRouter();

      for (let i = 0; i < macro.steps.length; i++) {
        const step = macro.steps[i];
        chrome.runtime.sendMessage({
          type: 'TOOL_EXECUTING',
          tool: step.action,
          args: step.args,
        }).catch(() => {});

        try {
          await router.execute(step.action, step.args);
          if (step.waitAfter) {
            await new Promise(r => setTimeout(r, step.waitAfter));
          }
        } catch (err) {
          chrome.runtime.sendMessage({
            type: 'TOOL_ERROR',
            tool: step.action,
            error: err.message,
          }).catch(() => {});
          break;
        }
      }

      stopKeepAlive();
      chrome.runtime.sendMessage({
        type: 'AGENT_RESPONSE',
        content: `✅ Macro "${macro.name}" replayed (${macro.steps.length} steps).`,
      }).catch(() => {});
      break;
    }

    // ── Recording ─────────────────────────────────────────────────────────
    case 'START_RECORDING': {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        chrome.tabs.sendMessage(tab.id, { action: 'start_recording' }).catch(() => {});
      }
      break;
    }

    case 'STOP_RECORDING': {
      const [tab2] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab2) {
        chrome.tabs.sendMessage(tab2.id, { action: 'stop_recording' }).catch(() => {});
      }
      break;
    }

    case 'RECORDED_STEPS': {
      chrome.runtime.sendMessage({
        type: 'RECORDING_COMPLETE',
        steps: message.steps,
      }).catch(() => {});
      break;
    }
  }
}

// ── Context Menu ──────────────────────────────────────────────────────────
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'autoclick-ask') {
    const text = info.selectionText || 'this page';
    await chrome.sidePanel.open({ tabId: tab.id });
    setTimeout(() => {
      chrome.runtime.sendMessage({
        type: 'CONTEXT_MENU_ASK',
        text,
      }).catch(() => {});
    }, 500);
  }
});

console.log('[AutoClick] Service worker initialized');
