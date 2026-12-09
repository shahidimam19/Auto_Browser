# Gmail Analyse & Control Tool

Analyse recorded Gmail sessions in `recordings/` and control your signed-in Gmail tab via Auto_Browser (`http://127.0.0.1:4045`).

## Usage

```powershell
# 1. Analyse the latest recorded Gmail session (offline, no browser needed)
python Tools/gmail/gmail_tool.py analyse
python Tools/gmail/gmail_tool.py analyse --session session_2026-12-10_01-34-22 --json

# 2. List inbox emails (requires Auto_Browser running)
python Tools/gmail/gmail_tool.py list --limit 15

# 3. Search emails
python Tools/gmail/gmail_tool.py search "from:anthropic"

# 4. Read an email (1-based row index from list/search, or omit index for currently open email)
python Tools/gmail/gmail_tool.py read 1

# 5. Compose an email (creates draft by default; add --send to send)
python Tools/gmail/gmail_tool.py compose --to "user@example.com" --subject "Hello" --body "Hi there!"
python Tools/gmail/gmail_tool.py compose --to "user@example.com" --subject "Hello" --body "Hi there!" --send

# 6. Reply to currently open email / toolbar actions
python Tools/gmail/gmail_tool.py reply --body "Thanks!" --send
python Tools/gmail/gmail_tool.py back
python Tools/gmail/gmail_tool.py archive
python Tools/gmail/gmail_tool.py delete
```
