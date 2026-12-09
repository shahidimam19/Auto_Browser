# Auto_Browser Tools

Each reusable tool lives in its own subfolder under `Tools/<tool_name>/`.

## Available Tools
- **[`claude/`](claude/README.md)** — Direct HTTP API client for `claude.ai` ([`claude_tool.py`](claude/claude_tool.py)) using session cookies captured by Auto_Browser.
- **[`gmail/`](gmail/README.md)** — Gmail session analyser & Auto_Browser controller ([`gmail_tool.py`](gmail/gmail_tool.py)) to inspect recorded Gmail traffic and list/search/read/compose/reply/archive/delete emails.
- **[`chatgpt/`](chatgpt/README.md)** — ChatGPT session analyser & Auto_Browser controller ([`chatgpt_tool.py`](chatgpt/chatgpt_tool.py)) to inspect recorded ChatGPT traffic/JWTs and send/read prompts in Auto_Browser.
