// sidebar/components/macro-panel.js — Display and manage macros

export function setupMacroPanel(panelId, listId) {
  const panel = document.getElementById(panelId);
  const list = document.getElementById(listId);
  if (!panel || !list) return;

  let macros = [];

  async function loadMacros() {
    const response = await chrome.runtime.sendMessage({ type: 'GET_MACROS' });
    macros = response?.macros || [];
    renderMacros();
  }

  function renderMacros() {
    list.innerHTML = '';

    if (macros.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'macro-empty';
      empty.textContent = 'No macros recorded yet.';
      list.appendChild(empty);
      return;
    }

    macros.forEach((macro, idx) => {
      const item = document.createElement('div');
      item.className = 'macro-item';

      const info = document.createElement('div');
      info.className = 'macro-info';

      const name = document.createElement('div');
      name.className = 'macro-name';
      name.textContent = macro.name || `Macro ${idx + 1}`;
      info.appendChild(name);

      const meta = document.createElement('div');
      meta.className = 'macro-meta';
      meta.textContent = `${macro.steps?.length || 0} steps • ${new Date(macro.createdAt).toLocaleDateString()}`;
      info.appendChild(meta);

      item.appendChild(info);

      const actions = document.createElement('div');
      actions.className = 'macro-actions';

      const playBtn = document.createElement('button');
      playBtn.className = 'macro-action-btn play';
      playBtn.textContent = '▶️';
      playBtn.title = 'Play macro';
      playBtn.addEventListener('click', () => playMacro(macro));

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'macro-action-btn delete';
      deleteBtn.textContent = '🗑️';
      deleteBtn.title = 'Delete macro';
      deleteBtn.addEventListener('click', () => deleteMacro(macro.id));

      actions.appendChild(playBtn);
      actions.appendChild(deleteBtn);
      item.appendChild(actions);

      list.appendChild(item);
    });
  }

  async function playMacro(macro) {
    if (!confirm(`Play macro "${macro.name || 'Untitled'}"?`)) return;

    await chrome.runtime.sendMessage({
      type: 'PLAY_MACRO',
      macroId: macro.id,
    });
  }

  async function deleteMacro(macroId) {
    if (!confirm('Delete this macro?')) return;

    await chrome.runtime.sendMessage({
      type: 'DELETE_MACRO',
      macroId,
    });

    await loadMacros();
  }

  // Initial load
  loadMacros();

  // Listen for updates
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'MACRO_UPDATED') {
      loadMacros();
    }
  });

  return { loadMacros, renderMacros };
}
