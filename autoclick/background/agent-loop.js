// background/agent-loop.js — The agentic loop with abort, confirmation, vision support
// Uses OpenAI message format consistently
// FIXED: Maintains conversation context across messages using StateManager

import { ApiClient } from './api-client.js';
import { ToolRouter } from './tool-router.js';
import { SYSTEM_PROMPT, ALL_TOOLS } from '../lib/constants.js';

export class AgentLoop {
  constructor({ provider, model, stateManager }) {
    this.provider = provider;
    this.model = model;
    this.stateManager = stateManager;
    this.client = new ApiClient();
    this.toolRouter = new ToolRouter();
    this.maxIterations = 30;
    this.aborted = false;
    this._confirmationResolve = null;
  }

  abort() {
    this.aborted = true;
    if (this._confirmationResolve) {
      this._confirmationResolve({ approved: false, reason: 'cancelled' });
      this._confirmationResolve = null;
    }
  }

  // Called by service-worker when user responds to confirmation
  resolveConfirmation(approved, reason = '') {
    if (this._confirmationResolve) {
      this._confirmationResolve({ approved, reason });
      this._confirmationResolve = null;
    }
  }

  /**
   * Get the full message history for the active conversation.
   * This ensures the AI always has the complete context.
   */
  getMessages() {
    const convId = this.stateManager.activeConversationId;
    if (!convId) return [];
    return this.stateManager.getMessages(convId);
  }

  /**
   * Add a message to the active conversation (persisted).
   */
  addMessage(message) {
    const convId = this.stateManager.activeConversationId;
    if (!convId) return;
    this.stateManager.addMessage(convId, message);
  }

  async run(userMessage, files = []) {
    this.aborted = false;

    // Ensure we have an active conversation
    if (!this.stateManager.activeConversationId) {
      this.stateManager.createConversation();
    }

    // Build user content
    const userContent = this.buildUserContent(userMessage, files);
    const userMsg = { role: 'user', content: userContent };
    this.addMessage(userMsg);

    // Save to UI display history
    await this.stateManager.saveHistory('user', userMessage);

    this.notifyUI({ type: 'AGENT_THINKING', text: 'Thinking...' });

    let iterations = 0;

    while (iterations < this.maxIterations && !this.aborted) {
      iterations++;

      // Get custom system prompt
      const { customPrompt } = await chrome.storage.sync.get(['customPrompt']);
      const fullSystem = customPrompt
        ? `${SYSTEM_PROMPT}\n\n## User's Custom Instructions:\n${customPrompt}`
        : SYSTEM_PROMPT;

      // Get full conversation messages from StateManager (persisted context)
      const messages = this.getMessages();

      // Call AI with FULL conversation history
      let response;
      try {
        response = await this.client.complete({
          provider: this.provider,
          model: this.model,
          messages,
          system: fullSystem,
          tools: ALL_TOOLS,
        });
      } catch (err) {
        this.notifyUI({ type: 'AGENT_ERROR', error: err.message });
        return;
      }

      if (this.aborted) break;

      // Build assistant message in OpenAI format
      const assistantMsg = { role: 'assistant' };
      if (response.content) assistantMsg.content = response.content;
      if (response.tool_calls) assistantMsg.tool_calls = response.tool_calls;
      this.addMessage(assistantMsg);

      // If no tool calls — agent is done
      if (response.finish_reason === 'stop' || !response.tool_calls) {
        const text = response.content || 'Task completed.';
        this.notifyUI({ type: 'AGENT_RESPONSE', content: text });
        await this.stateManager.saveHistory('assistant', text);
        return;
      }

      // Show intermediate thinking text
      if (response.content) {
        this.notifyUI({ type: 'AGENT_STEP', content: response.content });
      }

      // Process tool calls
      for (const toolCall of response.tool_calls) {
        if (this.aborted) break;

        const fnName = toolCall.function.name;
        let fnArgs;
        try {
          fnArgs = JSON.parse(toolCall.function.arguments || '{}');
        } catch {
          fnArgs = {};
        }

        // ── Handle user confirmation tool ──────────────────────────────
        if (fnName === 'ask_user_confirmation') {
          this.notifyUI({
            type: 'CONFIRMATION_REQUEST',
            toolCallId: toolCall.id,
            question: fnArgs.question,
            details: fnArgs.details || '',
          });

          // Pause and wait for user response
          const userResponse = await new Promise(resolve => {
            this._confirmationResolve = resolve;
          });

          const resultContent = userResponse.approved
            ? 'User APPROVED. Proceed with the action.'
            : `User REJECTED. Reason: ${userResponse.reason || 'No reason given'}. Do NOT proceed.`;

          this.addMessage({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: resultContent,
          });
          continue;
        }

        // ── Execute normal tool ────────────────────────────────────────
        this.notifyUI({
          type: 'TOOL_EXECUTING',
          tool: fnName,
          args: fnArgs,
        });

        let result;
        try {
          result = await this.toolRouter.execute(fnName, fnArgs);

          // ── Special handling for screenshots (vision pipeline) ────
          if (fnName === 'take_screenshot' && result.screenshot) {
            // Send screenshot as vision-compatible content to the AI
            this.addMessage({
              role: 'tool',
              tool_call_id: toolCall.id,
              content: [
                { type: 'image_url', image_url: { url: result.screenshot } },
                { type: 'text', text: 'Screenshot of the current visible page.' }
              ],
            });

            this.notifyUI({
              type: 'TOOL_RESULT',
              tool: fnName,
              args: fnArgs,
              result: { success: true, note: 'Screenshot captured and sent to AI' },
            });
            continue;
          }

          this.notifyUI({
            type: 'TOOL_RESULT',
            tool: fnName,
            args: fnArgs,
            result,
          });
        } catch (err) {
          result = { error: err.message };

          // Auto-screenshot on error if enabled
          const { screenshotOnError } = await chrome.storage.sync.get(['screenshotOnError']);
          if (screenshotOnError) {
            try {
              const ss = await this.toolRouter.execute('take_screenshot', {});
              result.errorScreenshot = 'Screenshot taken for context';
            } catch {}
          }

          this.notifyUI({
            type: 'TOOL_ERROR',
            tool: fnName,
            args: fnArgs,
            error: err.message,
          });
        }

        // Add tool result to messages (persisted)
        const resultStr = typeof result === 'string' ? result : JSON.stringify(result);
        // Truncate large results to save tokens
        const truncated = resultStr.length > 4000 ? resultStr.slice(0, 4000) + '...[truncated]' : resultStr;

        this.addMessage({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: truncated,
        });
      }

      // Continue loop for next iteration
    }

    if (this.aborted) {
      this.notifyUI({ type: 'AGENT_RESPONSE', content: '⏹️ Task cancelled by user.' });
    } else if (iterations >= this.maxIterations) {
      this.notifyUI({
        type: 'AGENT_RESPONSE',
        content: `Reached the maximum of ${this.maxIterations} steps. Try breaking the task into smaller parts.`,
      });
    }
  }

  buildUserContent(text, files) {
    if (!files || files.length === 0) return text;

    // For multimodal content with files
    const parts = [];
    if (text) parts.push({ type: 'text', text });

    for (const file of files) {
      if (file.data?.type === 'image' && file.data?.dataUrl) {
        parts.push({
          type: 'image_url',
          image_url: { url: file.data.dataUrl },
        });
        parts.push({ type: 'text', text: `[Image: ${file.name}]` });
      } else {
        parts.push({ type: 'text', text: this.buildFileContext(file) });
      }
    }

    return parts;
  }

  buildFileContext(file) {
    const { name, data } = file;
    if (!data) return `[File: ${name}]`;

    switch (data.type) {
      case 'excel':
        return `## File: ${name} (Excel)\n${data.summary}\nTotal Rows: ${data.totalRows}\n\n` +
          data.sheetNames.map(sn => {
            const s = data.sheets[sn];
            return `### Sheet: ${sn} (${s.rowCount} rows)\nColumns: ${Object.keys(s.rows[0] || {}).join(', ')}\n` +
              `Data (first 30 rows):\n\`\`\`json\n${JSON.stringify(s.rows.slice(0, 30), null, 2)}\n\`\`\``;
          }).join('\n\n');

      case 'csv':
        return `## File: ${name} (CSV)\n${data.summary}\nColumns: ${data.headers?.join(', ')}\n` +
          `Data:\n\`\`\`json\n${JSON.stringify(data.rows.slice(0, 30), null, 2)}\n\`\`\``;

      case 'json':
        return `## File: ${name} (JSON)\n${data.summary}\n\`\`\`json\n${JSON.stringify(data.data, null, 2).slice(0, 5000)}\n\`\`\``;

      case 'text':
        return `## File: ${name}\n\`\`\`\n${data.content.slice(0, 5000)}\n\`\`\``;

      case 'pdf':
        return `## File: ${name} (PDF)\n${data.text?.slice(0, 5000) || 'PDF content extracted.'}`;

      default:
        return `[File: ${name}]`;
    }
  }

  notifyUI(message) {
    chrome.runtime.sendMessage(message).catch(() => {
      // Sidebar might not be open
    });
  }
}
