// sidebar/components/progress-tracker.js — Track batch operation progress

export function createProgressTracker(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  let currentProgress = 0;
  let totalItems = 0;

  const tracker = document.createElement('div');
  tracker.className = 'progress-tracker hidden';

  const info = document.createElement('div');
  info.className = 'progress-info';

  const text = document.createElement('span');
  text.className = 'progress-text';
  text.textContent = 'Processing...';
  info.appendChild(text);

  const count = document.createElement('span');
  count.className = 'progress-count';
  info.appendChild(count);

  tracker.appendChild(info);

  const bar = document.createElement('div');
  bar.className = 'progress-bar';

  const fill = document.createElement('div');
  fill.className = 'progress-fill';
  bar.appendChild(fill);

  tracker.appendChild(bar);
  container.appendChild(tracker);

  return {
    start(total) {
      totalItems = total;
      currentProgress = 0;
      tracker.classList.remove('hidden');
      update();
    },

    update(count) {
      if (count !== undefined) currentProgress = count;
      else currentProgress++;

      const percent = totalItems > 0 ? (currentProgress / totalItems) * 100 : 0;
      fill.style.width = `${Math.min(percent, 100)}%`;
      text.textContent = `Processing ${currentProgress}/${totalItems}...`;
      count.textContent = `${Math.round(percent)}%`;
    },

    complete(message = 'Completed!') {
      text.textContent = message;
      fill.style.width = '100%';
      setTimeout(() => {
        tracker.classList.add('hidden');
      }, 2000);
    },

    error(message = 'Error occurred') {
      text.textContent = message;
      text.style.color = 'var(--ac-error)';
      setTimeout(() => {
        tracker.classList.add('hidden');
      }, 3000);
    },

    hide() {
      tracker.classList.add('hidden');
    }
  };
}
