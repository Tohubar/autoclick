// sidebar/components/tool-status.js — Display tool execution status

export function createToolEntry(toolName, args, status = 'running') {
  const entry = document.createElement('div');
  entry.className = `tool-entry tool-${status}`;

  const statusDot = document.createElement('div');
  statusDot.className = `tool-status ${status}`;
  entry.appendChild(statusDot);

  const nameSpan = document.createElement('span');
  nameSpan.className = 'tool-name';
  nameSpan.textContent = toolName;
  entry.appendChild(nameSpan);

  const argsSpan = document.createElement('span');
  argsSpan.className = 'tool-args';
  argsSpan.textContent = formatToolArgs(args);
  entry.appendChild(argsSpan);

  return entry;
}

function formatToolArgs(args) {
  if (!args) return '';
  const parts = [];
  if (args.selector) parts.push(`selector: ${truncate(args.selector, 30)}`);
  if (args.description) parts.push(`"${truncate(args.description, 20)}"`);
  if (args.url) parts.push(`url: ${truncate(args.url, 25)}`);
  if (args.value !== undefined) parts.push(`value: ${truncate(String(args.value), 15)}`);
  if (args.text !== undefined) parts.push(`text: "${truncate(args.text, 15)}"`);
  return parts.join(', ');
}

function truncate(str, maxLen) {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
}

export function updateToolLog(toolLogBody, toolName, args, status, result = null) {
  // Remove existing entry for this tool if running
  const existing = toolLogBody.querySelector(`.tool-entry.tool-running .tool-name`);
  if (existing && existing.textContent === toolName) {
    const entry = existing.closest('.tool-entry');
    entry.className = `tool-entry tool-${status}`;
    const statusDot = entry.querySelector('.tool-status');
    statusDot.className = `tool-status ${status}`;
    return entry;
  }

  // Create new entry
  const entry = createToolEntry(toolName, args, status);
  toolLogBody.insertBefore(entry, toolLogBody.firstChild);

  // Limit entries
  while (toolLogBody.children.length > 20) {
    toolLogBody.removeChild(toolLogBody.lastChild);
  }

  return entry;
}
