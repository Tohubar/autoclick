// content/file-uploader.js — Upload files to web page file inputs using DataTransfer API

window.FileUploader = {
  async uploadFile({ selector, description, fileName, mimeType, base64Data }) {
    // Find the file input
    let input;
    if (selector) {
      input = ElementFinder.querySelectorOneDeep(selector);
    }
    if (!input && description) {
      input = ElementFinder.findByDescription(description);
    }
    if (!input) {
      // Try finding any visible file input
      const fileInputs = ElementFinder.querySelectorDeep('input[type="file"]');
      input = fileInputs.find(el => ElementFinder.isVisible(el)) || fileInputs[0];
    }
    if (!input) throw new Error('File input not found');

    // Convert base64 to File object
    const byteChars = atob(base64Data);
    const byteArray = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
      byteArray[i] = byteChars.charCodeAt(i);
    }
    const blob = new Blob([byteArray], { type: mimeType || 'application/octet-stream' });
    const file = new File([blob], fileName, { type: mimeType || 'application/octet-stream' });

    // Use DataTransfer to set files
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;

    // Fire all relevant events
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));

    // Some frameworks need a drop event
    const dropEvent = new DragEvent('drop', {
      bubbles: true,
      dataTransfer: dt,
    });
    input.dispatchEvent(dropEvent);

    return {
      success: true,
      fileName,
      fileSize: blob.size,
    };
  },
};
