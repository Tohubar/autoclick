// content/recorder.js — Record user actions as replayable macros

window.ActionRecorder = {
  recording: false,
  steps: [],
  lastTimestamp: 0,

  start() {
    this.recording = true;
    this.steps = [];
    this.lastTimestamp = Date.now();
    this.attachListeners();
    console.log('[AutoClick] Recording started');
  },

  stop() {
    this.recording = false;
    this.detachListeners();
    console.log('[AutoClick] Recording stopped:', this.steps.length, 'steps');
    // Send steps to background
    chrome.runtime.sendMessage({
      type: 'RECORDED_STEPS',
      steps: this.steps,
    });
    return this.steps;
  },

  attachListeners() {
    document.addEventListener('click', this._onClick, true);
    document.addEventListener('input', this._onInput, true);
    document.addEventListener('change', this._onChange, true);
  },

  detachListeners() {
    document.removeEventListener('click', this._onClick, true);
    document.removeEventListener('input', this._onInput, true);
    document.removeEventListener('change', this._onChange, true);
  },

  _onClick: (e) => {
    if (!ActionRecorder.recording) return;
    const el = e.target;
    // Don't record clicks on text inputs (they'll be captured by input events)
    if (['INPUT', 'TEXTAREA'].includes(el.tagName) && !['submit', 'button', 'checkbox', 'radio', 'file'].includes(el.type)) {
      return;
    }
    const selector = ElementFinder.generateSelector(el);
    const wait = Date.now() - ActionRecorder.lastTimestamp;
    ActionRecorder.steps.push({
      action: 'click',
      args: { selector, description: el.textContent?.trim().slice(0, 50) },
      waitAfter: Math.min(wait, 5000),
    });
    ActionRecorder.lastTimestamp = Date.now();
  },

  _onInput: (e) => {
    if (!ActionRecorder.recording) return;
    const el = e.target;
    if (!['INPUT', 'TEXTAREA'].includes(el.tagName)) return;
    // Debounce: update the last step if it's for the same element
    const selector = ElementFinder.generateSelector(el);
    const lastStep = ActionRecorder.steps[ActionRecorder.steps.length - 1];
    if (lastStep?.action === 'fill_input' && lastStep.args.selector === selector) {
      lastStep.args.value = el.value;
    } else {
      ActionRecorder.steps.push({
        action: 'fill_input',
        args: { selector, value: el.value },
        waitAfter: 200,
      });
    }
    ActionRecorder.lastTimestamp = Date.now();
  },

  _onChange: (e) => {
    if (!ActionRecorder.recording) return;
    const el = e.target;
    if (el.tagName === 'SELECT') {
      const selector = ElementFinder.generateSelector(el);
      ActionRecorder.steps.push({
        action: 'select_option',
        args: { selector, value: el.value, label: el.options[el.selectedIndex]?.text },
        waitAfter: 300,
      });
      ActionRecorder.lastTimestamp = Date.now();
    } else if (el.type === 'checkbox' || el.type === 'radio') {
      const selector = ElementFinder.generateSelector(el);
      ActionRecorder.steps.push({
        action: 'check_checkbox',
        args: { selector, checked: el.checked },
        waitAfter: 200,
      });
      ActionRecorder.lastTimestamp = Date.now();
    }
  },
};
