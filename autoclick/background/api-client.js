// background/api-client.js — Multi-provider API client
// Supports: OpenRouter, Anthropic (direct), OpenAI (direct), Google AI (direct)

import { PROVIDERS } from '../lib/constants.js';

export class ApiClient {
  constructor() {
    this.retryCount = 3;
    this.retryDelay = 1000;
  }

  async complete({ provider, model, messages, system, tools, maxTokens = 4096 }) {
    const config = PROVIDERS[provider];
    if (!config) throw new Error(`Unknown provider: ${provider}`);

    const apiKey = await this.getApiKey(config.keyField);
    if (!apiKey) {
      throw new Error(`API key not set for ${config.name}. Go to Settings to add your key.`);
    }

    // Route to provider-specific method
    switch (provider) {
      case 'openrouter':
      case 'openai':
        return this.callOpenAICompatible(config.baseUrl, apiKey, model, messages, system, tools, maxTokens, provider);
      case 'anthropic':
        return this.callAnthropic(apiKey, model, messages, system, tools, maxTokens);
      case 'google':
        return this.callGoogle(apiKey, model, messages, system, tools, maxTokens);
      default:
        throw new Error(`Provider ${provider} not implemented`);
    }
  }

  // ── OpenAI-Compatible (OpenRouter + OpenAI Direct) ──────────────────────
  async callOpenAICompatible(baseUrl, apiKey, model, messages, system, tools, maxTokens, provider) {
    // Build messages with system prompt
    const apiMessages = [];
    if (system) {
      apiMessages.push({ role: 'system', content: system });
    }
    apiMessages.push(...messages);

    const body = {
      model,
      max_tokens: maxTokens,
      messages: apiMessages,
    };

    if (tools?.length > 0) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    const headers = {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };

    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = 'chrome-extension://autoclick';
      headers['X-Title'] = 'AutoClick';
    }

    const data = await this.fetchWithRetry(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    return this.normalizeOpenAIResponse(data);
  }

  // ── Anthropic Direct ────────────────────────────────────────────────────
  async callAnthropic(apiKey, model, messages, system, tools, maxTokens) {
    // Convert OpenAI-format tools to Anthropic format
    const anthropicTools = tools?.map(t => ({
      name: t.function.name,
      description: t.function.description,
      input_schema: t.function.parameters,
    }));

    // Convert messages: OpenAI format → Anthropic format
    const anthropicMessages = messages.map(msg => {
      if (msg.role === 'tool') {
        return {
          role: 'user',
          content: [{
            type: 'tool_result',
            tool_use_id: msg.tool_call_id,
            content: msg.content,
          }]
        };
      }
      if (msg.role === 'assistant' && msg.tool_calls) {
        const content = [];
        if (msg.content) content.push({ type: 'text', text: msg.content });
        for (const tc of msg.tool_calls) {
          content.push({
            type: 'tool_use',
            id: tc.id,
            name: tc.function.name,
            input: JSON.parse(tc.function.arguments || '{}'),
          });
        }
        return { role: 'assistant', content };
      }
      return msg;
    });

    const body = {
      model,
      max_tokens: maxTokens,
      messages: anthropicMessages,
    };
    if (system) body.system = system;
    if (anthropicTools?.length > 0) body.tools = anthropicTools;

    const data = await this.fetchWithRetry('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(body),
    });

    return this.normalizeAnthropicResponse(data);
  }

  // ── Google AI Direct ────────────────────────────────────────────────────
  async callGoogle(apiKey, model, messages, system, tools, maxTokens) {
    // Convert to Gemini format
    const contents = [];
    for (const msg of messages) {
      if (msg.role === 'system') continue;
      const role = msg.role === 'assistant' ? 'model' : 'user';
      if (typeof msg.content === 'string') {
        contents.push({ role, parts: [{ text: msg.content }] });
      } else if (msg.role === 'tool') {
        contents.push({
          role: 'function',
          parts: [{ functionResponse: { name: msg.name || 'tool', response: { result: msg.content } } }]
        });
      }
    }

    const geminiTools = tools?.length > 0 ? [{
      functionDeclarations: tools.map(t => ({
        name: t.function.name,
        description: t.function.description,
        parameters: t.function.parameters,
      }))
    }] : undefined;

    const body = {
      contents,
      generationConfig: { maxOutputTokens: maxTokens },
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    if (geminiTools) body.tools = geminiTools;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const data = await this.fetchWithRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    return this.normalizeGoogleResponse(data);
  }

  // ── Response Normalizers ────────────────────────────────────────────────
  // All normalize to: { content: string|null, tool_calls: Array|null, finish_reason: string, usage: object }

  normalizeOpenAIResponse(data) {
    if (!data.choices?.[0]) throw new Error('Empty response from API');
    const choice = data.choices[0];
    const msg = choice.message;

    return {
      content: msg.content || null,
      tool_calls: msg.tool_calls || null,
      finish_reason: choice.finish_reason, // 'stop' | 'tool_calls'
      usage: data.usage,
      _raw: msg,
    };
  }

  normalizeAnthropicResponse(data) {
    const textParts = (data.content || []).filter(b => b.type === 'text');
    const toolParts = (data.content || []).filter(b => b.type === 'tool_use');

    const tool_calls = toolParts.length > 0 ? toolParts.map(tp => ({
      id: tp.id,
      type: 'function',
      function: {
        name: tp.name,
        arguments: JSON.stringify(tp.input),
      }
    })) : null;

    return {
      content: textParts.map(b => b.text).join('\n') || null,
      tool_calls,
      finish_reason: data.stop_reason === 'tool_use' ? 'tool_calls' : 'stop',
      usage: data.usage,
      _raw: data,
    };
  }

  normalizeGoogleResponse(data) {
    const candidate = data.candidates?.[0];
    if (!candidate) throw new Error('Empty response from Google AI');

    const parts = candidate.content?.parts || [];
    const textParts = parts.filter(p => p.text);
    const funcParts = parts.filter(p => p.functionCall);

    const tool_calls = funcParts.length > 0 ? funcParts.map((fp, i) => ({
      id: `call_${Date.now()}_${i}`,
      type: 'function',
      function: {
        name: fp.functionCall.name,
        arguments: JSON.stringify(fp.functionCall.args || {}),
      }
    })) : null;

    return {
      content: textParts.map(p => p.text).join('\n') || null,
      tool_calls,
      finish_reason: tool_calls ? 'tool_calls' : 'stop',
      usage: data.usageMetadata,
      _raw: data,
    };
  }

  // ── Fetch with Retry ────────────────────────────────────────────────────
  async fetchWithRetry(url, options, attempt = 0) {
    try {
      const response = await fetch(url, options);

      if (response.status === 429 || response.status >= 500) {
        if (attempt < this.retryCount) {
          const delay = this.retryDelay * Math.pow(2, attempt);
          console.log(`[AutoClick] API ${response.status}, retrying in ${delay}ms...`);
          await new Promise(r => setTimeout(r, delay));
          return this.fetchWithRetry(url, options, attempt + 1);
        }
      }

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: { message: response.statusText } }));
        throw new Error(`API error (${response.status}): ${err.error?.message || response.statusText}`);
      }

      return await response.json();
    } catch (err) {
      if (err.name === 'TypeError' && attempt < this.retryCount) {
        // Network error — retry
        const delay = this.retryDelay * Math.pow(2, attempt);
        await new Promise(r => setTimeout(r, delay));
        return this.fetchWithRetry(url, options, attempt + 1);
      }
      throw err;
    }
  }

  // ── Helpers ─────────────────────────────────────────────────────────────
  async getApiKey(keyField) {
    const result = await chrome.storage.sync.get([keyField]);
    return result[keyField];
  }
}
