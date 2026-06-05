// lib/token-counter.js — Estimate token count for messages

// Rough estimation: 1 token ≈ 4 characters for English text
// This is a simple approximation, not as accurate as tiktoken

export function estimateTokens(text) {
  if (!text) return 0;
  if (typeof text === 'string') {
    return Math.ceil(text.length / 4);
  }
  if (Array.isArray(text)) {
    return text.reduce((sum, item) => {
      if (item.type === 'text') return sum + estimateTokens(item.text);
      if (item.type === 'image_url') return sum + 85; // Images cost ~85 tokens
      return sum;
    }, 0);
  }
  return 0;
}

export function estimateMessageTokens(message) {
  let total = 0;

  // Role token
  total += 1;

  if (message.role === 'system') {
    total += estimateTokens(message.content);
  } else if (message.role === 'user') {
    total += estimateTokens(message.content);
  } else if (message.role === 'assistant') {
    total += estimateTokens(message.content);
    if (message.tool_calls) {
      total += JSON.stringify(message.tool_calls).length / 4;
    }
  } else if (message.role === 'tool') {
    total += estimateTokens(message.content);
  }

  return Math.ceil(total);
}

export function estimateConversationTokens(messages) {
  return messages.reduce((sum, msg) => sum + estimateMessageTokens(msg), 0);
}

export function truncateMessagesToTokenLimit(messages, maxTokens = 128000) {
  const result = [];
  let totalTokens = 0;

  // Always keep system message
  const systemMsg = messages.find(m => m.role === 'system');
  if (systemMsg) {
    result.push(systemMsg);
    totalTokens += estimateMessageTokens(systemMsg);
  }

  // Add messages from newest to oldest, respecting token limit
  const nonSystem = messages.filter(m => m.role !== 'system');
  for (let i = nonSystem.length - 1; i >= 0; i--) {
    const msg = nonSystem[i];
    const msgTokens = estimateMessageTokens(msg);
    if (totalTokens + msgTokens > maxTokens) break;
    result.unshift(msg);
    totalTokens += msgTokens;
  }

  return result;
}

// Model context window sizes (approximate)
export const MODEL_LIMITS = {
  'claude-sonnet-4': 200000,
  'claude-3.5-sonnet': 200000,
  'claude-3-opus': 200000,
  'gpt-4o': 128000,
  'gpt-4-turbo': 128000,
  'gpt-3.5-turbo': 16385,
  'llama-3.1-405b': 128000,
  'mixtral-8x22b': 64000,
  'gemini-1.5-pro': 1000000,
  'gemini-1.5-flash': 1000000,
};

export function getModelTokenLimit(model) {
  return MODEL_LIMITS[model] || 128000; // Default to 128k
}
