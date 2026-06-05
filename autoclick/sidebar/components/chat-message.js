// sidebar/components/chat-message.js — Render chat messages

export function createMessageElement(role, content, files = []) {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message message-${role}`;

  // Avatar
  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = role === 'user' ? 'U' : role === 'assistant' ? 'AC' : '⚙️';
  messageDiv.appendChild(avatar);

  // Content
  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';

  const textDiv = document.createElement('div');
  textDiv.className = 'text';

  // Handle different content types
  if (typeof content === 'string') {
    textDiv.innerHTML = formatMessageText(content);
  } else if (Array.isArray(content)) {
    // Handle array content (e.g., vision with text + image)
    textDiv.innerHTML = content.map(item => {
      if (item.type === 'text') return formatMessageText(item.text);
      return '';
    }).join('');
  }

  contentDiv.appendChild(textDiv);

  // Attach files if any
  if (files && files.length > 0) {
    const filesDiv = document.createElement('div');
    filesDiv.className = 'message-files';
    files.forEach(file => {
      const chip = document.createElement('div');
      chip.className = 'file-chip';
      chip.innerHTML = `<span class="file-icon">📎</span> ${file.name || 'File'}`;
      filesDiv.appendChild(chip);
    });
    contentDiv.appendChild(filesDiv);
  }

  messageDiv.appendChild(contentDiv);
  return messageDiv;
}

function formatMessageText(text) {
  if (!text) return '';

  // Escape HTML
  let formatted = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks (```code```)
  formatted = formatted.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

  // Inline code (`code`)
  formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold (**text**)
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  // Italic (*text*)
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // Line breaks
  formatted = formatted.replace(/\n/g, '<br>');

  // URLs
  formatted = formatted.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank">$1</a>');

  return formatted;
}

export function appendMessageToChat(chatArea, role, content, files) {
  const messageEl = createMessageElement(role, content, files);
  chatArea.appendChild(messageEl);
  chatArea.scrollTop = chatArea.scrollHeight;
  return messageEl;
}
