# AutoClick — AI Browser Automation Extension
## Complete Project Plan & Technical Specification v2.0

> **Purpose:** Complete, self-contained specification for building a production-grade agentic Chrome extension named **AutoClick**. Incorporates all fixes from v1.0 analysis: correct OpenRouter/OpenAI tool format, service worker lifecycle handling, multi-provider API support, dynamic form engine, file upload to pages, recording/macro system, user confirmation flow, abort mechanism, iframe/Shadow DOM support, and corporate minimalist UI design.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture](#2-architecture)
3. [Tech Stack](#3-tech-stack)
4. [File Structure](#4-complete-file-structure)
5. [Manifest Configuration](#5-manifest-configuration)
6. [Module 1 — Sidebar UI (AutoClick Design)](#6-module-1--sidebar-ui)
7. [Module 2 — Background Service Worker](#7-module-2--background-service-worker)
8. [Module 3 — Content Script (DOM Engine)](#8-module-3--content-script-dom-engine)
9. [Module 4 — Agent Tool System](#9-module-4--agent-tool-system)
10. [Module 5 — File Handler](#10-module-5--file-handler)
11. [Module 6 — Settings & Storage](#11-module-6--settings--storage)
12. [Module 7 — Multi-Provider API Client](#12-module-7--multi-provider-api-client)
13. [Module 8 — Recording & Macro System](#13-module-8--recording--macro-system)
14. [Module 9 — Dynamic Form Engine](#14-module-9--dynamic-form-engine)
15. [All Browser Automation Features](#15-all-browser-automation-features)
16. [Agent Loop Implementation](#16-agent-loop-implementation)
17. [Security & Permissions](#17-security--permissions)
18. [Implementation Phases](#18-implementation-phases)
19. [Testing Checklist](#19-testing-checklist)

---

## 1. Project Overview

### What is AutoClick?
A Chrome browser extension that acts as an **AI-powered browser automation agent**. The user opens a side panel, chats with an AI, and the AI controls the browser — navigating sites, filling forms (including dynamic/multi-step forms), extracting data, uploading files to web pages, recording actions as reusable macros, and more.

### Brand Identity
- **Name:** AutoClick
- **Tagline:** "Your AI Browser Assistant"
- **Design Philosophy:** Minimalist, corporate, professional — clean lines, muted color palette, subtle animations, no visual clutter
- **Logo Concept:** Abstract cursor/click icon with gradient accent

### Core Experience
- User opens the side panel via icon click or `Ctrl+Shift+K`
- User types: *"Go to LinkedIn and message John about the project"*
- The agent navigates, finds John, opens the message box, types the message, and sends it
- User can upload an Excel file and say: *"Fill this data into the registration form on this page"*
- The agent reads the Excel, maps fields, and fills the form row by row — handling dynamic fields that change based on previous inputs
- User can **record** their own browser actions and save them as reusable macros
- Agent asks for **confirmation** before destructive actions (submit, delete, purchase)
- User can **cancel** the agent mid-task at any time

### Key Differentiators from v1.0
| Feature | v1.0 | v2.0 (AutoClick) |
|---------|------|-------------------|
| API Format | ❌ Wrong Anthropic schema | ✅ Correct OpenAI function calling |
| Service Worker | ❌ Dies after 30s | ✅ Keep-alive + state persistence |
| Providers | OpenRouter only | ✅ Multi-provider (OpenRouter + direct keys) |
| File Upload to Pages | ❌ Not implemented | ✅ DataTransfer + Debugger API |
| Dynamic Forms | ❌ All-at-once fill | ✅ Sequential fill with mutation wait |
| User Confirmation | ❌ No implementation | ✅ Pause/approve/reject flow |
| Cancel/Abort | ❌ No way to stop | ✅ AbortController + stop button |
| iframes | ❌ Ignored | ✅ Cross-frame injection |
| Shadow DOM | ❌ Can't traverse | ✅ Deep query with shadow piercing |
| Custom Dropdowns | ❌ Native select only | ✅ React Select, MUI, etc. |
| Screenshots → AI | ❌ Broken pipeline | ✅ Proper vision input format |
| Recording/Macros | ❌ Not planned | ✅ Full record & replay system |
| Content Editable | ❌ Not supported | ✅ Gmail, Notion, Slack support |
| PDF Parsing | ❌ Stub | ✅ pdf.js integration |
| Context Management | ❌ No limits | ✅ Token tracking + truncation |
| Design | Claude-inspired | ✅ AutoClick corporate minimalist |

---

## 2. Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                        Chrome Browser                          │
│                                                                │
│  ┌──────────────────┐         ┌───────────────────────────┐   │
│  │   SIDE PANEL     │         │    ACTIVE TAB / PAGE      │   │
│  │                  │         │                            │   │
│  │  ┌────────────┐  │         │  ┌─────────────────────┐  │   │
│  │  │ AutoClick  │  │         │  │  Content Script     │  │   │
│  │  │ Chat UI    │  │         │  │  (DOM Controller)   │  │   │
│  │  │            │  │         │  │                     │  │   │
│  │  │ - Chat     │  │         │  │  - click/fill/scroll│  │   │
│  │  │ - Record   │  │         │  │  - iframes          │  │   │
│  │  │ - Macros   │  │         │  │  - Shadow DOM       │  │   │
│  │  │ - Confirm  │  │         │  │  - Dynamic forms    │  │   │
│  │  │ - Progress │  │         │  │  - File upload      │  │   │
│  │  └─────┬──────┘  │         │  │  - Recording hooks  │  │   │
│  └────────┼─────────┘         │  └─────────┬───────────┘  │   │
│           │ messages           │            │               │   │
│  ┌────────▼─────────┐         │            │               │   │
│  │   BACKGROUND     │◄────────┼────────────┘               │   │
│  │ Service Worker   │ chrome  │                            │   │
│  │                  │ .tabs   └───────────────────────────┘   │
│  │ - Agent Loop     │ .send                                    │
│  │ - Tool Router    │ Message                                  │
│  │ - Multi-Provider │                                          │
│  │ - State Persist  │  ┌───────────────────────────────────┐  │
│  │ - Keep-Alive     │  │  OFFSCREEN DOCUMENT (if needed)   │  │
│  │ - Abort Control  │  │  - Long-running operations        │  │
│  │ - Macro Store    │  │  - Heavy file parsing             │  │
│  └────────┬─────────┘  └───────────────────────────────────┘  │
└───────────┼────────────────────────────────────────────────────┘
            │ HTTPS
            ▼
┌──────────────────────────────────────────┐
│   AI Providers (Multi-Provider)          │
│                                          │
│   ┌──────────┐  ┌──────────┐            │
│   │OpenRouter │  │ Direct   │            │
│   │(unified)  │  │ API Keys │            │
│   │           │  │          │            │
│   │ All models│  │ Anthropic│            │
│   └──────────┘  │ OpenAI   │            │
│                  │ Google   │            │
│                  └──────────┘            │
└──────────────────────────────────────────┘
```

### Communication Flow

```
Sidebar UI
  │
  │ chrome.runtime.sendMessage({ type: "USER_MESSAGE", ... })
  ▼
Background Service Worker
  │
  │ Builds messages array + tools (OpenAI function calling format)
  │ Selects provider (OpenRouter / Anthropic / OpenAI / Google)
  │ Calls API with keep-alive ping running
  ▼
AI Provider
  │
  │ Returns: tool_calls OR text response
  ▼
Background Service Worker (Tool Router)
  │
  │ If tool_call "ask_user_confirmation" → pause + notify sidebar
  │ If tool_call → chrome.tabs.sendMessage(tabId, { tool, args })
  │ If aborted → stop loop immediately
  ▼
Content Script (DOM Engine)
  │
  │ Executes DOM action (with iframe/shadow DOM support)
  │ Returns result
  ▼
Background Service Worker
  │
  │ If screenshot → convert to vision image_url format
  │ Appends tool result to messages → calls API again (loop)
  ▼
  ... loop continues until AI sends text-only response (done)
  │
  │ chrome.runtime.sendMessage({ type: "AGENT_RESPONSE", ... })
  ▼
Sidebar UI (displays result, hides progress, re-enables input)
```

---

## 3. Tech Stack

| Layer | Technology | Reason |
|-------|-----------|--------|
| Extension Framework | Chrome MV3 (Manifest V3) | Required for modern Chrome extensions |
| UI | Vanilla HTML + CSS + JS | No build step, fast load, full control |
| Styling | CSS Variables + AutoClick Design System | Minimalist corporate brand |
| AI API | Multi-Provider (OpenRouter + Direct) | Flexibility, cost control |
| File Parsing | SheetJS (XLSX) + PapaParse (CSV) + pdf.js (PDF) | Client-side, no server |
| Screenshot | `chrome.tabs.captureVisibleTab` | Reliable visible tab capture |
| DOM Interaction | Content Script + MutationObserver | Reliable DOM control |
| Shadow DOM | Recursive `querySelectorDeep` | Modern web component support |
| iframe Support | `chrome.scripting.executeScript` with `allFrames` | Cross-frame automation |
| File Upload | DataTransfer API + `chrome.debugger` fallback | Upload files to web pages |
| Recording | MutationObserver + Event Listeners | Record user actions as macros |
| Storage | `chrome.storage.sync` + `chrome.storage.local` | Settings + history + macros |
| State Persistence | Background state serialization | Survive service worker restarts |
| Keep-Alive | `chrome.alarms` + periodic pings | Prevent SW termination |

---

## 4. Complete File Structure

```
autoclick/
│
├── manifest.json
│
├── background/
│   ├── service-worker.js          ← Entry point, lifecycle mgmt
│   ├── agent-loop.js              ← Agentic loop with abort/confirm
│   ├── tool-router.js             ← Routes tools to content script
│   ├── api-client.js              ← Multi-provider API client
│   ├── state-manager.js           ← Conversation state + persistence
│   ├── keep-alive.js              ← Service worker keep-alive
│   └── macro-store.js             ← Macro storage & replay engine
│
├── content/
│   ├── content-script.js          ← Message handler + coordinator
│   ├── dom-tools.js               ← All DOM manipulation
│   ├── element-finder.js          ← Smart element detection + shadow DOM
│   ├── form-filler.js             ← Standard form filling
│   ├── dynamic-form-engine.js     ← Sequential fill with mutation wait
│   ├── page-analyzer.js           ← Page structure analysis
│   ├── file-uploader.js           ← Upload files to page inputs
│   ├── recorder.js                ← Record user actions
│   └── custom-controls.js         ← Custom dropdown/datepicker handlers
│
├── sidebar/
│   ├── sidebar.html
│   ├── sidebar.js
│   ├── sidebar.css                ← AutoClick corporate design system
│   ├── components/
│   │   ├── chat-message.js
│   │   ├── tool-status.js
│   │   ├── file-upload.js
│   │   ├── model-selector.js
│   │   ├── confirmation-dialog.js ← User approval UI
│   │   ├── progress-tracker.js    ← Batch operation progress
│   │   └── macro-panel.js         ← Macro list & management
│   └── assets/
│       └── icons/
│
├── settings/
│   ├── settings.html
│   ├── settings.js
│   └── settings.css
│
├── lib/
│   ├── file-parser.js             ← Excel/CSV/PDF/image parser
│   ├── prompt-builder.js          ← System prompt + file context
│   ├── token-counter.js           ← Token estimation + truncation
│   ├── utils.js                   ← Shared utilities (sleep, etc.)
│   └── constants.js               ← Tools (OpenAI format) + prompts
│
├── vendor/
│   ├── xlsx.full.min.js
│   ├── papaparse.min.js
│   └── pdf.min.js                 ← pdf.js for PDF parsing
│
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## 5. Manifest Configuration

```json
{
  "manifest_version": 3,
  "name": "AutoClick — AI Browser Agent",
  "version": "2.0.0",
  "description": "AI-powered browser automation. Chat to control your browser — fill forms, navigate pages, extract data, and more.",

  "permissions": [
    "activeTab",
    "tabs",
    "scripting",
    "storage",
    "sidePanel",
    "downloads",
    "notifications",
    "contextMenus",
    "history",
    "bookmarks",
    "clipboardRead",
    "clipboardWrite",
    "cookies",
    "alarms",
    "offscreen"
  ],

  "host_permissions": ["<all_urls>"],

  "background": {
    "service_worker": "background/service-worker.js",
    "type": "module"
  },

  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": [
        "content/element-finder.js",
        "content/dom-tools.js",
        "content/form-filler.js",
        "content/dynamic-form-engine.js",
        "content/page-analyzer.js",
        "content/file-uploader.js",
        "content/custom-controls.js",
        "content/recorder.js",
        "content/content-script.js"
      ],
      "run_at": "document_idle",
      "all_frames": true
    }
  ],

  "side_panel": {
    "default_path": "sidebar/sidebar.html"
  },

  "action": {
    "default_title": "AutoClick",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },

  "commands": {
    "_execute_action": {
      "suggested_key": { "default": "Ctrl+Shift+K" },
      "description": "Open AutoClick side panel"
    },
    "toggle-recording": {
      "suggested_key": { "default": "Ctrl+Shift+R" },
      "description": "Start/stop recording macro"
    }
  },

  "options_page": "settings/settings.html",

  "web_accessible_resources": [
    {
      "resources": ["vendor/*", "lib/*"],
      "matches": ["<all_urls>"]
    }
  ],

  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

**Key Changes from v1.0:**
- Added `cookies`, `alarms`, `offscreen` permissions
- Added `all_frames: true` for iframe support
- Added `commands` for keyboard shortcuts
- Added new content script files (dynamic-form-engine, file-uploader, recorder, custom-controls)
- Removed `debugger` from default permissions (request at runtime when needed)

---

*Continue in Part 2: Modules 6-10 (Sidebar UI, Background, Content Script, Tools, File Handler)*
