// content/content-script.js — Main message handler for content scripts
// Receives commands from background service worker and routes to appropriate handler

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleAction(message.action, message.args)
    .then(sendResponse)
    .catch(err => sendResponse({ error: err.message }));
  return true; // Keep channel open for async
});

async function handleAction(action, args) {
  switch (action) {
    // DOM Interaction
    case 'click':              return DOMTools.click(args);
    case 'double_click':       return DOMTools.doubleClick(args);
    case 'right_click':        return DOMTools.rightClick(args);
    case 'hover':              return DOMTools.hover(args);
    case 'fill_input':         return DOMTools.fillInput(args);
    case 'clear_input':        return DOMTools.clearInput(args);
    case 'select_option':      return DOMTools.selectOption(args);
    case 'check_checkbox':     return DOMTools.checkCheckbox(args);
    case 'press_key':          return DOMTools.pressKey(args);
    case 'scroll':             return DOMTools.scroll(args);
    case 'scroll_to_element':  return DOMTools.scrollToElement(args);
    case 'drag_and_drop':      return DOMTools.dragAndDrop(args);
    case 'focus_element':      return DOMTools.focusElement(args);

    // Custom controls
    case 'select_custom_option': return CustomControls.selectCustomOption(args);

    // File upload
    case 'upload_file':        return FileUploader.uploadFile(args);

    // Page Reading
    case 'get_page_content':   return PageAnalyzer.getPageContent(args);
    case 'get_page_url':       return { url: window.location.href };
    case 'extract_data':       return PageAnalyzer.extractData(args);
    case 'get_element_text':   return DOMTools.getElementText(args);
    case 'find_elements':      return DOMTools.findElements(args);
    case 'get_all_forms':      return PageAnalyzer.getAllForms();
    case 'get_table_data':     return PageAnalyzer.getTableData(args);

    // Wait
    case 'wait_for_element':   return DOMTools.waitForElement(args);
    case 'wait_for_text':      return DOMTools.waitForText(args);

    // Forms
    case 'fill_form':          return FormFiller.fillForm(args);
    case 'submit_form':        return FormFiller.submitForm(args);

    // Clipboard
    case 'copy_to_clipboard':  return DOMTools.copyToClipboard(args);

    // Recording
    case 'start_recording':
      ActionRecorder.start();
      return { success: true };
    case 'stop_recording':
      return { success: true, steps: ActionRecorder.stop() };

    default:
      throw new Error(`Unknown action: ${action}`);
  }
}

console.log('[AutoClick] Content script loaded');
