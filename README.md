# Horizon (`Auto_Browser`): Custom Chromium Browser & Network Recorder

**Horizon** is a modern, high-performance desktop Chromium browser with a built-in, real-time **Network Recorder**, **Chrome DevTools Protocol (CDP)** engine, and an **Inspection Dashboard**.

---

## Core Workflow: Record Once → Analyze → Automate

You don't need to describe a web workflow from scratch or hunt through DevTools manually:

1. **Record the task once** — Click **Record** and perform the task normally in Horizon. It streams every HTTP request, response body, auth token, and DOM interaction to `recordings/<session_id>/`.
2. **Analyze the session** — Inspect the captured flow locally in the built-in dashboard (or let an AI agent read `requests.jsonl`, `responses.jsonl`, `actions.jsonl`, and `tokens.json`).
3. **Repeat the automation** — Turn the recorded session into a repeatable script using the exact same endpoints, headers, and DOM steps—either via direct API calls or live browser control over CDP (`127.0.0.1:9222`).

---

## Architecture Overview

```
Auto_Browser/
├── code/                    # All application code & templates
│   ├── main.js              # Main process: WebContentsView layout, CDP debugger hooks, IPC channels
│   ├── recorder.js          # Recording engine: streams requests.jsonl, responses.jsonl & stores bodies
│   ├── interaction.js       # Element picker, click/type/scroll interaction manager
│   ├── preload.js           # Context bridge: secure IPC API for the inspector UI
│   ├── stealth_preload.js   # Anti-detection & navigator cloaking
│   ├── run.js               # Cross-platform Electron runner
│   ├── smoke_test.js        # Automated verification & test suite
│   ├── ui/                  # Browser interface & inspection dashboard
│   │   ├── index.html       # Dual-pane browser & developer tools shell
│   │   ├── home.html        # Clean browser startup homepage
│   │   ├── styles.css       # Modern dark-mode glassmorphic theme
│   │   └── app.js           # Reactive inspector, waterfall timeline, session drawer
│   └── templates/           # Automation & analysis templates
│       ├── action-recorder.js # DOM action listener injected on page load
│       ├── analyse.js       # Fast Node.js session traffic analyzer
│       ├── analyse.py       # Python session analyzer
│       └── picker-overlay.js# Element selector overlay
├── recordings/              # All saved recording sessions (requests, responses, actions, bodies)
└── task/                    # All task automations, workflows, and exports
```

---

## Key Features

### 1. Embedded Modern Chromium Engine
* Built directly on **Electron 41.7+** (powered by **Chromium 134+**).
* Full interactive browser navigation with Back, Forward, Reload, and Home controls.
* Address bar with search fallback and HTTPS SSL verification badge.
* Native Chromium DevTools toggle.

### 2. Deep Network Capture via Chrome DevTools Protocol (CDP)
Directly hooks into Chromium's low-level network subsystem using `Network.enable`:
* **`Network.requestWillBeSent`**: URL, HTTP method, headers, POST payload, initiator, resource type.
* **`Network.responseReceived`**: HTTP status code, response headers, remote IP/port, MIME type, detailed timing.
* **`Network.loadingFinished`**: Data transfer size, duration calculation.
* **`Network.getResponseBody`**: Automatically extracts response bodies (text, JSON, HTML, images, and binary).

### 3. Local Storage Architecture
* **Streaming `.jsonl` Files**: Writes records to `requests.jsonl` and `responses.jsonl` line-by-line so captures are never lost if the browser is closed unexpectedly.
* **Body Storage**: Saves request payloads and response bodies into a dedicated `bodies/` directory within the session folder.
* **Metadata**: Writes `session_meta.json` with aggregate metrics (total requests, failed requests, transfer size, duration).

### 4. Interactive Inspection Dashboard
* **Metrics Counters**: Total requests, failed count (4xx/5xx), and total transfer size.
* **Filter Toolbar**: Instant search by URL, domain, status, or method. Filter by type: `All`, `Fetch/XHR`, `Doc`, `JS`, `CSS`, `Img`, `Media`, `WS`, `Errors`.
* **Detail Inspector Panel**:
  * **Headers**: General, Response Headers, Request Headers with redaction indicators.
  * **Auth & Tokens**: Dedicated inspector tab for captured Bearer JWTs, session cookies, API keys, and auth response payloads with one-click copy and live decoded JWT claims viewer.
  * **Payload**: Decoded Query Parameters and Request Body viewer.
  * **Response**: Pretty-printed JSON, HTML/CSS/JS viewer, image preview.
  * **Timing**: Breakdown of DNS lookup, Initial connection, SSL handshake, TTFB, and download.
  * **Cookies**: Request and Response cookie tables.
  * **Raw JSONL**: Exact JSON written to disk.

### 5. Authentication Token Capture & Configurable Redaction
* **Full Token Recording (Default)**: Captures `Authorization` headers, Bearer tokens, cookies, API keys, and authentication response payloads in full unredacted format.
* **Automatic Token Export**: Discovered tokens are automatically cataloged into `tokens.json` and `analyse/tokens_captured.csv` for each session.
* **Optional Redaction Toggle**: Redaction can be toggled on/off in the Settings modal if masking sensitive credentials with `[REDACTED]` is desired.
* Adjustable body size thresholds to prevent high-memory usage on heavy media files.

### 6. HAR Export & Session History
* **HAR 1.2 Export**: Export any session directly into standard HTTP Archive (.har) format for use in Postman, Wireshark, Charles, or WebPageTest.
* **Session Manager**: Browse and reload past recorded sessions into the inspector at any time.

---

## How to Run

Clone the repository, install dependencies (this installs Electron inside `code/`), and start the browser:

```bash
git clone https://github.com/shahidimam19/Auto_Browser.git
cd Auto_Browser
npm install
npm start
```

Or run directly from `code/`:
```bash
cd code
npm install
npm start
```

---

## Always-On CDP Control (`127.0.0.1:9222`)
Auto_Browser automatically exposes Chromium's remote debugging port on `http://127.0.0.1:9222` (overridable via `AUTO_BROWSER_CDP_PORT`), allowing external scripts, Playwright/Puppeteer, or AI agents to inspect and drive open tabs via CDP.

---

## Layout Controls
* **Split Horizontal**: Browser on top, Network Inspector below.
* **Split Vertical**: Browser on left, Network Inspector on right.
* **Browser Only**: Maximizes browser browsing view.
* **Inspector Only**: Maximizes network inspection table and payload viewer.
* **Draggable Divider**: Drag the divider bar between panels to adjust split sizing.

---

## License
[MIT](LICENSE)
