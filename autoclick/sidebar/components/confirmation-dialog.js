// sidebar/components/confirmation-dialog.js — Handle user confirmation requests

export function showConfirmationDialog(containerId, toolCallId, question, details = '') {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '';

  const dialog = document.createElement('div');
  dialog.className = 'confirmation-dialog';

  const title = document.createElement('h4');
  title.textContent = '⚠️ Confirmation Required';
  dialog.appendChild(title);

  const questionP = document.createElement('p');
  questionP.textContent = question;
  dialog.appendChild(questionP);

  if (details) {
    const detailsP = document.createElement('p');
    detailsP.style.fontSize = '12px';
    detailsP.style.color = 'var(--ac-text-secondary)';
    detailsP.textContent = details;
    dialog.appendChild(detailsP);
  }

  const actions = document.createElement('div');
  actions.className = 'confirmation-actions';

  const approveBtn = document.createElement('button');
  approveBtn.className = 'btn-approve';
  approveBtn.textContent = '✓ Approve';
  approveBtn.addEventListener('click', () => {
    resolveConfirmation(toolCallId, true);
    container.innerHTML = '';
  });

  const rejectBtn = document.createElement('button');
  rejectBtn.className = 'btn-reject';
  rejectBtn.textContent = '✗ Reject';
  rejectBtn.addEventListener('click', () => {
    const reason = prompt('Reason for rejection (optional):') || 'User rejected';
    resolveConfirmation(toolCallId, false, reason);
    container.innerHTML = '';
  });

  actions.appendChild(approveBtn);
  actions.appendChild(rejectBtn);
  dialog.appendChild(actions);

  container.appendChild(dialog);
}

function resolveConfirmation(toolCallId, approved, reason = '') {
  chrome.runtime.sendMessage({
    type: 'CONFIRMATION_RESPONSE',
    toolCallId,
    approved,
    reason,
  });
}
