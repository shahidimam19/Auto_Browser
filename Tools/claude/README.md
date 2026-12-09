# Claude Direct API Tool

Send direct HTTP requests to `claude.ai` using session cookies automatically loaded from your latest `recordings/session_*` capture (no DOM/browser automation required).

## CLI Usage
```powershell
# Ask a quick question (prints response to stdout)
python tools/claude/claude_tool.py "Explain REST vs GraphQL in 3 bullet points"

# Generate a website and extract the HTML directly into a task folder
python tools/claude/claude_tool.py --extract-html task/my_site/index.html "Create a modern portfolio website in a single HTML file inside a ```html block."

# Use a specific recording session and save full markdown + raw SSE
python tools/claude/claude_tool.py --session session_2026-12-10_01-05-44 --out task/my_task/analyse/reply.md --raw-sse task/my_task/analyse/sse.txt "Hello!"

# Continue an existing conversation
python tools/claude/claude_tool.py --chat <conversation_uuid> "Add a dark mode toggle"
```

## Python Import Usage
```python
from tools.claude.claude_tool import ask_claude

res = ask_claude("Write a haiku about browsers.")
print(res["text"])
print(res["chat_url"])
```
