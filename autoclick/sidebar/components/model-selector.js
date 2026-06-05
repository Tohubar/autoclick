// sidebar/components/model-selector.js — Populate and manage model selector

const MODEL_GROUPS = {
  'OpenRouter': [
    { value: 'openrouter::anthropic/claude-sonnet-4', label: 'Claude Sonnet 4' },
    { value: 'openrouter::anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
    { value: 'openrouter::openai/gpt-4o', label: 'GPT-4o' },
    { value: 'openrouter::openai/gpt-4-turbo', label: 'GPT-4 Turbo' },
    { value: 'openrouter::meta-llama/llama-3.1-405b', label: 'Llama 3.1 405B' },
    { value: 'openrouter::mistralai/mixtral-8x22b', label: 'Mixtral 8x22B' },
  ],
  'Anthropic': [
    { value: 'anthropic::claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
    { value: 'anthropic::claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
    { value: 'anthropic::claude-3-opus-20240229', label: 'Claude 3 Opus' },
  ],
  'OpenAI': [
    { value: 'openai::gpt-4o', label: 'GPT-4o' },
    { value: 'openai::gpt-4-turbo', label: 'GPT-4 Turbo' },
    { value: 'openai::gpt-3.5-turbo', label: 'GPT-3.5 Turbo' },
  ],
  'Google': [
    { value: 'google::gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
    { value: 'google::gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
  ],
  'Custom': [
    { value: 'custom::custom', label: '✏️ Enter Custom Model ID...' },
  ],
};

export function populateModelSelector(selectorId, currentProvider, currentModel) {
  const selector = document.getElementById(selectorId);
  if (!selector) return;

  selector.innerHTML = '';

  for (const [groupName, models] of Object.entries(MODEL_GROUPS)) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = groupName;

    models.forEach(model => {
      const option = document.createElement('option');
      option.value = model.value;
      option.textContent = model.label;
      if (model.value === `${currentProvider}::${currentModel}`) {
        option.selected = true;
      }
      optgroup.appendChild(option);
    });

    selector.appendChild(optgroup);
  }
}

export function parseModelValue(value) {
  const [provider, ...modelParts] = value.split('::');
  return {
    provider,
    model: modelParts.join('::'),
  };
}
