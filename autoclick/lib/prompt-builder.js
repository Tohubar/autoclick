// lib/prompt-builder.js — Build system prompts and file context


export function buildSystemPrompt(customPrompt = '', model = '') {
  const basePrompt = `You are AutoClick, an AI browser automation agent built into a Chrome extension. You control the user's browser by calling tools.

## Your Capabilities:
- Navigate to any URL, manage tabs and windows
- Click, type, scroll, hover on any element (by CSS selector OR natural language description)
- Fill forms automatically — including complex dynamic/multi-step forms where fields change based on previous inputs
- Upload files to web page file inputs
- Extract data from pages (emails, prices, tables, links, etc.)
- Take screenshots to visually verify what's on screen
- Execute JavaScript on pages
- Manage cookies, localStorage, clipboard
- Process uploaded Excel/CSV/PDF/JSON files for data entry

## How to Work:
1. FIRST: Take a screenshot or get_page_content to understand the current state
2. Plan your steps before acting
3. Use "description" parameter to find elements by natural language (e.g., "Login button", "Email field") — this is often more reliable than CSS selectors
4. After clicking or navigating, ALWAYS wait briefly then verify the page updated correctly
5. If an action fails, try alternative approaches: different selector, scroll first, wait for element, or use execute_script
6. For dynamic forms (where one field changes another), fill ONE FIELD AT A TIME using fill_input, wait 500ms between fields, and re-check the form structure
7. For batch data entry from files, process one row at a time and report progress
8. ALWAYS ask for user confirmation before: submitting forms, making purchases, deleting data, sending messages. Use the ask_user_confirmation tool.

## Rules:
- NEVER submit/delete/purchase without asking the user first via ask_user_confirmation
- If unsure about an element, get_page_content first to see the page structure
- Take screenshots when visual confirmation helps
- Be concise in responses — narrate key steps briefly
- If a task has multiple rows/items, report progress: "Completed 3/50: John Smith"
- When you encounter a CAPTCHA or login wall, tell the user to handle it manually

## Current Date: ${new Date().toLocaleDateString()}`;

  let fullPrompt = basePrompt;

  if (customPrompt) {
    fullPrompt += `\n\n## User's Custom Instructions:\n${customPrompt}`;
  }

  return fullPrompt;
}

export function buildFileContext(files) {
  if (!files || files.length === 0) return '';

  const parts = ['\n\n## Uploaded Files Context:\n'];

  files.forEach((file, idx) => {
    parts.push(`\n### File ${idx + 1}: ${file.name} (${file.type}, ${file.size} bytes)\n`);

    if (file.parsedData) {
      if (file.parsedData.type === 'excel' || file.parsedData.type === 'csv') {
        parts.push(`Type: ${file.parsedData.type.toUpperCase()}\n`);
        parts.push(`Rows: ${file.parsedData.rowCount}\n`);
        parts.push(`Summary: ${file.parsedData.summary}\n`);

        // Include first few rows as sample
        if (file.parsedData.rows && file.parsedData.rows.length > 0) {
          parts.push('\nSample data (first 3 rows):\n');
          const sampleRows = file.parsedData.rows.slice(0, 3);
          sampleRows.forEach(row => {
            parts.push(JSON.stringify(row) + '\n');
          });
        }
      } else if (file.parsedData.type === 'pdf') {
        parts.push(`Type: PDF\n`);
        parts.push(`Pages: ${file.parsedData.numPages}\n`);
        parts.push(`Text preview: ${file.parsedData.text?.slice(0, 500)}\n`);
      } else if (file.parsedData.type === 'json') {
        parts.push(`Type: JSON\n`);
        parts.push(`Data: ${JSON.stringify(file.parsedData.data, null, 2).slice(0, 1000)}\n`);
      } else {
        parts.push(`Type: ${file.parsedData.type}\n`);
        parts.push(`Content preview: ${file.parsedData.text?.slice(0, 500)}\n`);
      }
    } else {
      parts.push('(File data not yet parsed)\n');
    }
  });

  return parts.join('');
}

export function buildUserMessage(content, files = []) {
  let fullMessage = content || '';

  if (files && files.length > 0) {
    const fileContext = buildFileContext(files);
    fullMessage += fileContext;
  }

  return fullMessage;
}

export function shouldTruncateMessages(messages, model) {
  const totalTokens = estimateConversationTokens(messages);
  const limit = getModelTokenLimit(model);
  const threshold = limit * 0.9; // 90% of limit

  return totalTokens > threshold;
}

export function getModelTokenLimit(model) {
  const limits = {
    'claude-sonnet-4': 200000,
    'claude-3.5-sonnet': 200000,
    'gpt-4o': 128000,
    'gpt-4-turbo': 128000,
    'gemini-1.5-pro': 1000000,
  };

  // Try exact match first
  if (limits[model]) return limits[model];

  // Try partial match
  for (const [key, limit] of Object.entries(limits)) {
    if (model.includes(key)) return limit;
  }

  return 128000; // Default
}
