# Auto_Browser Agent Guidelines & Workspace Rules

## 1. Strict Separation Between Browser Core Code and Session Data
- **Core Browser Code**: Keep root directory and core app modules (`code/` containing `main.js`, `recorder.js`, `preload.js`, `interaction.js`, `run.js`, `smoke_test.js`, `templates/`, `ui/`) strictly for the Auto_Browser Electron application.
- **NEVER** write session-specific scraping scripts, HTML dumps, CSV exports, Excel spreadsheets, or analysis code in the project root.

## 2. Session & Task Isolation Rule
- **All code and files related to any recording session or task MUST strictly reside inside that folder:**
  `recordings/<session_id>/analyse/` (or `recordings/<session_id>/`) and `task/<task_name>/analyse/` (or `task/<task_name>/`).
- **Discussion & Task Execution**:
  Whenever discussing, inspecting, analyzing, scraping, or processing data from a specific recording session or saved task:
  1. All session/task-related scripts (e.g. Node.js scripts, Python scrapers, parser scripts) must be created and executed inside `task/<task_name>/analyse/` (or `recordings/<session_id>/analyse/`).
  2. All generated output files (e.g., `.html`, `.json`, `.csv`, `.xlsx`, `.md`, `.pdf`) must be written directly into that folder.
  3. Working directory for running any session- or task-specific analysis or export must be targeted within that folder.

## 3. Auto_Browser Capabilities & Direct CDP Control
- **Always-On CDP (`http://127.0.0.1:9222`)**: `code/main.js` automatically enables `--remote-debugging-port=9222` (overridable via `AUTO_BROWSER_CDP_PORT`) whenever Auto_Browser starts.
- **How to Control Auto_Browser**:
  - Query open tabs via `GET http://127.0.0.1:9222/json/list` (exclude `ui/index.html` and `ui/menu.html` to target the active web page tab).
  - Connect to the tab's `webSocketDebuggerUrl` using `node --experimental-websocket` and drive the page via CDP (`Page.navigate`, `DOM.enable`, `Runtime.evaluate`, `Input.insertText`).
- **Built-in Browser Functions**:
  - **Network & Token Recording** (`code/recorder.js`): Streams `requests.jsonl`, `responses.jsonl`, `bodies/`, `session_meta.json`, `tokens.json`, and HAR exports into `recordings/<session_id>/`.
  - **DOM Interaction & Action Recording** (`code/interaction.js`, `code/templates/action-recorder.js`): Captures clicks, inputs, and navigation in `actions.jsonl` and provides an element picker overlay.
  - **Stealth & Multi-Session** (`code/stealth_preload.js`): Anti-detection Chromium flags and standard Chrome user agent.
