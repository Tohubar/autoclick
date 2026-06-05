// settings/settings.js — AutoClick settings page logic

const KEYS = [
  'openrouterApiKey', 'anthropicApiKey', 'openaiApiKey', 'googleApiKey',
  'maxSteps', 'confirmDestructive', 'showToolLog', 'screenshotOnError', 'customPrompt', 'theme'
];

document.addEventListener('DOMContentLoaded', async () => {
  const s = await chrome.storage.sync.get(KEYS);
  if (s.openrouterApiKey) document.getElementById('openrouter-key').value = s.openrouterApiKey;
  if (s.anthropicApiKey) document.getElementById('anthropic-key').value = s.anthropicApiKey;
  if (s.openaiApiKey) document.getElementById('openai-key').value = s.openaiApiKey;
  if (s.googleApiKey) document.getElementById('google-key').value = s.googleApiKey;
  if (s.maxSteps) document.getElementById('max-steps').value = s.maxSteps;
  if (s.confirmDestructive !== undefined) document.getElementById('confirm-destructive').checked = s.confirmDestructive;
  if (s.showToolLog !== undefined) document.getElementById('show-tool-log').checked = s.showToolLog;
  if (s.screenshotOnError !== undefined) document.getElementById('screenshot-on-error').checked = s.screenshotOnError;
  if (s.customPrompt) document.getElementById('custom-prompt').value = s.customPrompt;
  if (s.theme) document.getElementById('theme').value = s.theme;

  document.getElementById('save-btn').addEventListener('click', async () => {
    await chrome.storage.sync.set({
      openrouterApiKey: document.getElementById('openrouter-key').value.trim(),
      anthropicApiKey: document.getElementById('anthropic-key').value.trim(),
      openaiApiKey: document.getElementById('openai-key').value.trim(),
      googleApiKey: document.getElementById('google-key').value.trim(),
      maxSteps: parseInt(document.getElementById('max-steps').value),
      confirmDestructive: document.getElementById('confirm-destructive').checked,
      showToolLog: document.getElementById('show-tool-log').checked,
      screenshotOnError: document.getElementById('screenshot-on-error').checked,
      customPrompt: document.getElementById('custom-prompt').value.trim(),
      theme: document.getElementById('theme').value,
    });
    const msg = document.getElementById('saved-msg');
    msg.style.display = 'inline';
    setTimeout(() => msg.style.display = 'none', 2000);
  });

  document.getElementById('clear-all-btn').addEventListener('click', async () => {
    if (confirm('Delete ALL data including history and macros?')) {
      await chrome.storage.local.clear();
      alert('All data cleared.');
    }
  });
});
