// lib/constants.js — Tool definitions (OpenAI function calling format) + System Prompt
// CRITICAL: OpenRouter uses OpenAI format, NOT Anthropic format

export const SYSTEM_PROMPT = `You are AutoClick, an AI browser automation agent built into a Chrome extension. You control the user's browser by calling tools.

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


// All tools in OpenAI function calling format
export const ALL_TOOLS = [
  // ── Navigation ──────────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'navigate',
      description: 'Navigate to a URL in the current tab',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Full URL to navigate to (https://...)' }
        },
        required: ['url']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'go_back',
      description: 'Go back to the previous page (browser back button)',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'go_forward',
      description: 'Go forward to the next page',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'reload_page',
      description: 'Reload the current page',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'open_new_tab',
      description: 'Open a new browser tab, optionally with a URL',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'URL to open (default: blank tab)' },
          active: { type: 'boolean', description: 'Make it the active tab (default: true)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'close_tab',
      description: 'Close a browser tab',
      parameters: {
        type: 'object',
        properties: {
          tabId: { type: 'number', description: 'Tab ID to close (current tab if omitted)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'switch_tab',
      description: 'Switch to a different browser tab by ID or index',
      parameters: {
        type: 'object',
        properties: {
          tabId: { type: 'number', description: 'Tab ID to switch to' },
          index: { type: 'number', description: 'Tab index (0-based)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_all_tabs',
      description: 'List all open tabs in the current window with their IDs, URLs, and titles',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_tab_info',
      description: 'Get detailed info about the current tab',
      parameters: { type: 'object', properties: {} }
    }
  },

  // ── DOM Interaction ──────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'click',
      description: 'Click on an element. Use either CSS selector or natural language description.',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string', description: 'CSS selector' },
          description: { type: 'string', description: 'Natural language description (e.g. "Login button", "Submit")' },
          index: { type: 'number', description: 'Index if multiple match (0-based, default: 0)' },
          force: { type: 'boolean', description: 'Force click even if hidden' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'double_click',
      description: 'Double-click on an element',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'right_click',
      description: 'Right-click on an element (context menu)',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'hover',
      description: 'Hover over an element (triggers dropdowns, tooltips)',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'fill_input',
      description: 'Type text into an input field, textarea, or contenteditable element. Simulates realistic keystrokes for framework compatibility.',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string', description: 'CSS selector' },
          description: { type: 'string', description: 'Field description (e.g. "Email field")' },
          value: { type: 'string', description: 'Text to type' },
          clearFirst: { type: 'boolean', description: 'Clear existing text first (default: true)' },
          index: { type: 'number', description: 'Index if multiple fields match' }
        },
        required: ['value']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'clear_input',
      description: 'Clear an input field completely',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'select_option',
      description: 'Select an option from a native <select> dropdown. For custom dropdowns (React Select, MUI), use select_custom_option instead.',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' },
          value: { type: 'string', description: 'Option value attribute' },
          label: { type: 'string', description: 'Option visible text' },
          index: { type: 'number', description: 'Option index (0-based)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'select_custom_option',
      description: 'Select an option from a custom dropdown (React Select, MUI, Ant Design, etc.). Clicks the trigger, waits for options, then clicks matching option.',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string', description: 'CSS selector for the dropdown trigger/container' },
          description: { type: 'string', description: 'Description of the dropdown' },
          optionText: { type: 'string', description: 'Text of the option to select' }
        },
        required: ['optionText']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'check_checkbox',
      description: 'Check or uncheck a checkbox or radio button',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' },
          checked: { type: 'boolean', description: 'true=check, false=uncheck' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'press_key',
      description: 'Press a keyboard key (Enter, Tab, Escape, ArrowDown, etc.) with optional modifiers',
      parameters: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Key name: Enter, Tab, Escape, ArrowDown, Backspace, etc.' },
          selector: { type: 'string', description: 'Element to focus before pressing' },
          description: { type: 'string' },
          modifiers: {
            type: 'array',
            items: { type: 'string', enum: ['ctrl', 'shift', 'alt', 'meta'] },
            description: 'Modifier keys to hold'
          }
        },
        required: ['key']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'scroll',
      description: 'Scroll the page or a specific element',
      parameters: {
        type: 'object',
        properties: {
          direction: { type: 'string', enum: ['up', 'down', 'left', 'right'] },
          amount: { type: 'number', description: 'Pixels to scroll (default: 500)' },
          selector: { type: 'string', description: 'Scroll inside this element (default: page)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'scroll_to_element',
      description: 'Scroll to bring a specific element into view',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'drag_and_drop',
      description: 'Drag an element and drop onto another',
      parameters: {
        type: 'object',
        properties: {
          sourceSelector: { type: 'string' },
          targetSelector: { type: 'string' }
        },
        required: ['sourceSelector', 'targetSelector']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'focus_element',
      description: 'Focus on an element',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'upload_file',
      description: 'Upload a file to a file input on the page. The file data must be provided as base64.',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string', description: 'CSS selector for the file input' },
          description: { type: 'string', description: 'Description of the file input' },
          fileName: { type: 'string' },
          mimeType: { type: 'string' },
          base64Data: { type: 'string', description: 'File content as base64 string' }
        },
        required: ['fileName', 'base64Data']
      }
    }
  },

  // ── Page Reading ─────────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'get_page_content',
      description: 'Get the page text, URL, title, and a list of interactive elements. Use this to understand what is on the page.',
      parameters: {
        type: 'object',
        properties: {
          maxLength: { type: 'number', description: 'Max chars of text (default: 8000)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_page_url',
      description: 'Get the current page URL',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'extract_data',
      description: 'Extract specific data: "emails", "phone numbers", "prices", "all links", "all images", "table data", "form fields"',
      parameters: {
        type: 'object',
        properties: {
          what: { type: 'string', description: 'What to extract' }
        },
        required: ['what']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_element_text',
      description: 'Get the text content of a specific element',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          description: { type: 'string' },
          all: { type: 'boolean', description: 'Get text from ALL matching elements' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'find_elements',
      description: 'Find all elements matching a CSS selector, return their info',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          limit: { type: 'number', description: 'Max results (default: 10)' }
        },
        required: ['selector']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_all_forms',
      description: 'Get all forms on the page with their field names, types, labels, and current values',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_table_data',
      description: 'Extract data from HTML tables as structured JSON',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string', description: 'CSS selector for specific table' },
          limit: { type: 'number', description: 'Max tables (default: 5)' }
        }
      }
    }
  },

  // ── Wait & Sync ─────────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'wait_for_element',
      description: 'Wait until a DOM element appears on the page. Use after navigation or clicks that trigger loading.',
      parameters: {
        type: 'object',
        properties: {
          selector: { type: 'string' },
          timeout: { type: 'number', description: 'Max wait ms (default: 10000)' },
          visible: { type: 'boolean', description: 'Require visible (default: true)' }
        },
        required: ['selector']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'wait_for_text',
      description: 'Wait until specific text appears on the page',
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          timeout: { type: 'number' }
        },
        required: ['text']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'wait',
      description: 'Wait for a specified number of milliseconds',
      parameters: {
        type: 'object',
        properties: {
          milliseconds: { type: 'number' }
        },
        required: ['milliseconds']
      }
    }
  },

  // ── Screenshot & Visual ─────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'take_screenshot',
      description: 'Take a screenshot of the visible page. The image will be sent back so you can see what is on screen.',
      parameters: { type: 'object', properties: {} }
    }
  },

  // ── Form Tools ──────────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'fill_form',
      description: 'Fill an entire form at once. Best for simple static forms. For dynamic forms where fields change based on input, use fill_input one field at a time instead.',
      parameters: {
        type: 'object',
        properties: {
          formSelector: { type: 'string', description: 'CSS selector for form (default: first form)' },
          data: {
            type: 'object',
            description: 'Field name/label → value mapping. E.g. {"First Name": "John", "Email": "john@example.com"}',
            additionalProperties: { type: 'string' }
          }
        },
        required: ['data']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'submit_form',
      description: 'Submit a form by clicking its submit button',
      parameters: {
        type: 'object',
        properties: {
          formSelector: { type: 'string' },
          buttonSelector: { type: 'string', description: 'CSS selector for submit button' }
        }
      }
    }
  },

  // ── Script Execution ────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'execute_script',
      description: 'Execute JavaScript on the current page and return the result',
      parameters: {
        type: 'object',
        properties: {
          code: { type: 'string', description: 'JavaScript code to execute' }
        },
        required: ['code']
      }
    }
  },

  // ── Cookies & Storage ───────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'get_cookies',
      description: 'Get cookies for the current page',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Specific cookie name (optional)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'set_cookie',
      description: 'Set a cookie',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          value: { type: 'string' },
          domain: { type: 'string' },
          path: { type: 'string' }
        },
        required: ['name', 'value']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'clear_cookies',
      description: 'Clear all cookies for the current page',
      parameters: { type: 'object', properties: {} }
    }
  },

  // ── Clipboard ───────────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'copy_to_clipboard',
      description: 'Copy text to clipboard',
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string' }
        },
        required: ['text']
      }
    }
  },

  // ── Download ────────────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'download_file',
      description: 'Download a file from a URL',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string' },
          filename: { type: 'string' }
        },
        required: ['url']
      }
    }
  },

  // ── History ─────────────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'search_history',
      description: 'Search browser history',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          maxResults: { type: 'number', description: 'Default: 20' }
        },
        required: ['query']
      }
    }
  },

  // ── User Interaction ────────────────────────────────────────────────────
  {
    type: 'function',
    function: {
      name: 'ask_user_confirmation',
      description: 'Ask the user for confirmation before performing a destructive action (submit form, make purchase, delete data, send message). The agent will pause until the user responds.',
      parameters: {
        type: 'object',
        properties: {
          question: { type: 'string', description: 'What to ask the user' },
          details: { type: 'string', description: 'Additional context about what will happen' }
        },
        required: ['question']
      }
    }
  },
];

// Provider configurations
export const PROVIDERS = {
  openrouter: {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyField: 'openrouterApiKey',
    models: [
      { id: 'anthropic/claude-sonnet-4-5', name: 'Claude Sonnet 4.5', recommended: true },
      { id: 'anthropic/claude-opus-4', name: 'Claude Opus 4' },
      { id: 'openai/gpt-4o', name: 'GPT-4o' },
      { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini' },
      { id: 'google/gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
      { id: 'google/gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
      { id: 'deepseek/deepseek-r1', name: 'DeepSeek R1' },
    ]
  },
  anthropic: {
    name: 'Anthropic (Direct)',
    baseUrl: 'https://api.anthropic.com/v1',
    keyField: 'anthropicApiKey',
    models: [
      { id: 'claude-sonnet-4-5-20250514', name: 'Claude Sonnet 4.5' },
      { id: 'claude-opus-4-20250514', name: 'Claude Opus 4' },
    ]
  },
  openai: {
    name: 'OpenAI (Direct)',
    baseUrl: 'https://api.openai.com/v1',
    keyField: 'openaiApiKey',
    models: [
      { id: 'gpt-4o', name: 'GPT-4o' },
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini' },
      { id: 'gpt-4.1', name: 'GPT-4.1' },
    ]
  },
  google: {
    name: 'Google AI (Direct)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyField: 'googleApiKey',
    models: [
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
    ]
  }
};

export const DEFAULT_SETTINGS = {
  provider: 'openrouter',
  selectedModel: 'anthropic/claude-sonnet-4-5',
  maxSteps: 30,
  typingSpeed: 20,
  confirmDestructive: true,
  showToolLog: true,
  screenshotOnError: true,
  theme: 'dark',
  customPrompt: '',
};
