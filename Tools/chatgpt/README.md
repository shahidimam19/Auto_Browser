# ChatGPT Analyse & Control Tool

Analyse recorded `chatgpt.com` sessions in `recordings/` and control your signed-in ChatGPT tab via Auto_Browser (`http://127.0.0.1:4045`).

> **Note:** `chatgpt.com` protects `/backend-api/f/conversation` with per-request Sentinel proof-of-work and Turnstile tokens, so `ask` and `read` drive your open Auto_Browser session rather than bypassing those checks over raw HTTP.

## Usage

```powershell
# 1. Analyse the latest recorded ChatGPT session (offline)
python Tools/chatgpt/chatgpt_tool.py analyse
python Tools/chatgpt/chatgpt_tool.py analyse --session session_2026-12-10_01-52-20 --json

# 2. Send a prompt in Auto_Browser (starts a new chat by default)
python Tools/chatgpt/chatgpt_tool.py ask "make an image of a smiling elephant"

# 3. Follow up in the same open chat
python Tools/chatgpt/chatgpt_tool.py ask --same-chat "make it a cartoon style"

# 4. Read the currently open conversation and any generated image URLs
python Tools/chatgpt/chatgpt_tool.py read
```
