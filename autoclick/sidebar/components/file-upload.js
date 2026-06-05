// sidebar/components/file-upload.js — Handle file uploads in sidebar

export function setupFileUpload(inputId, previewId, listId, clearBtnId) {
  const input = document.getElementById(inputId);
  const preview = document.getElementById(previewId);
  const list = document.getElementById(listId);
  const clearBtn = document.getElementById(clearBtnId);
  const uploadedFiles = [];

  if (!input) return { uploadedFiles };

  input.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files);
    for (const file of files) {
      try {
        const fileData = await readFileAsBase64(file);
        uploadedFiles.push({
          name: file.name,
          size: file.size,
          type: file.type,
          data: fileData,
        });
      } catch (err) {
        console.error('[AutoClick] File read error:', err);
      }
    }
    updateFilePreview();
    input.value = ''; // Reset input
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      uploadedFiles.length = 0;
      updateFilePreview();
    });
  }

  function updateFilePreview() {
    if (!preview || !list) return;

    if (uploadedFiles.length === 0) {
      preview.classList.add('hidden');
      return;
    }

    preview.classList.remove('hidden');
    list.innerHTML = '';

    uploadedFiles.forEach((file, idx) => {
      const item = document.createElement('div');
      item.className = 'file-item';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'file-name';
      nameSpan.textContent = file.name;

      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'file-size';
      sizeSpan.textContent = formatFileSize(file.size);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'remove-file-btn';
      removeBtn.textContent = '✕';
      removeBtn.addEventListener('click', () => {
        uploadedFiles.splice(idx, 1);
        updateFilePreview();
      });

      item.appendChild(nameSpan);
      item.appendChild(sizeSpan);
      item.appendChild(removeBtn);
      list.appendChild(item);
    });
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  return { uploadedFiles, updateFilePreview };
}
