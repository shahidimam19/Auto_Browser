#!/usr/bin/env python3
"""Reusable ChatGPT session analyser & Auto_Browser controller."""

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Optional

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
RECORDINGS_DIR = ROOT_DIR / "recordings"
AUTOMATION_URL = "http://127.0.0.1:4045"

_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def ab_post(endpoint: str, payload: dict, timeout: int = 30) -> dict:
    """Call Auto_Browser's local automation server."""
    req = urllib.request.Request(
        f"{AUTOMATION_URL}{endpoint}",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with _OPENER.open(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as e:
        raise RuntimeError(
            f"Could not reach Auto_Browser at {AUTOMATION_URL}. Make sure Auto_Browser is running (`npm start`)."
        ) from e


def ab_exec(script: str):
    res = ab_post("/exec", {"script": script})
    if not res.get("success"):
        raise RuntimeError(f"Auto_Browser exec failed: {res}")
    return res.get("result")


def find_chatgpt_session(session_id: Optional[str] = None) -> Path:
    """Find the newest recorded session containing chatgpt.com traffic."""
    if not RECORDINGS_DIR.exists():
        raise FileNotFoundError(f"Recordings directory not found: {RECORDINGS_DIR}")

    if session_id:
        p = RECORDINGS_DIR / session_id
        if not p.exists():
            raise FileNotFoundError(f"Session not found: {p}")
        return p

    candidates = sorted(
        [p for p in RECORDINGS_DIR.iterdir() if p.is_dir() and p.name.startswith("session_")],
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    for session_dir in candidates:
        req_file = session_dir / "requests.jsonl"
        if not req_file.exists():
            continue
        with open(req_file, "r", encoding="utf-8") as f:
            for line in f:
                if "chatgpt.com" in line:
                    return session_dir

    raise RuntimeError("No recorded ChatGPT session found in recordings/.")


def analyse_chatgpt_session(session_id: Optional[str] = None) -> dict:
    """Analyse a recorded ChatGPT session for endpoints, JWT claims, cookies, and actions."""
    session_dir = find_chatgpt_session(session_id)
    req_file = session_dir / "requests.jsonl"
    res_file = session_dir / "responses.jsonl"
    act_file = session_dir / "actions.jsonl"
    tok_file = session_dir / "tokens.json"

    endpoints = Counter()
    cookie_names = set()
    sentinel_headers = set()
    total_requests = 0

    with open(req_file, "r", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            try:
                r = json.loads(line)
            except json.JSONDecodeError:
                continue
            total_requests += 1
            url = r.get("url", "")
            parsed = urllib.parse.urlparse(url)
            if "chatgpt.com" in parsed.netloc and "/backend-api/" in parsed.path:
                endpoints[f"{r.get('method', 'GET')} {parsed.path}"] += 1

            for k, v in (r.get("headers") or {}).items():
                kl = k.lower()
                if kl.startswith("openai-sentinel-"):
                    sentinel_headers.add(k)
                elif kl == "cookie" and v:
                    for part in str(v).split(";"):
                        if "=" in part:
                            cookie_names.add(part.split("=", 1)[0].strip())

    jwt_profile = {}
    token_count = 0
    if tok_file.exists():
        try:
            tokens = json.loads(tok_file.read_text(encoding="utf-8"))
            token_count = len(tokens)
            for t in tokens:
                if t.get("isJwt") and isinstance(t.get("jwtPayload"), dict) and "https://api.openai.com/profile" in t["jwtPayload"]:
                    p = t["jwtPayload"]
                    prof = p.get("https://api.openai.com/profile") or {}
                    auth = p.get("https://api.openai.com/auth") or {}
                    jwt_profile = {
                        "email": prof.get("email"),
                        "name": prof.get("name"),
                        "plan_type": auth.get("chatgpt_plan_type"),
                        "user_id": auth.get("chatgpt_user_id"),
                        "exp": p.get("exp"),
                    }
                    break
        except Exception:
            pass

    actions = []
    if act_file.exists():
        with open(act_file, "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    try:
                        a = json.loads(line)
                        actions.append(
                            {
                                "action": a.get("action"),
                                "url": a.get("url"),
                                "selector": (a.get("target") or {}).get("selector"),
                                "text": ((a.get("target") or {}).get("text") or "")[:100],
                            }
                        )
                    except json.JSONDecodeError:
                        pass

    response_count = 0
    if res_file.exists():
        with open(res_file, "r", encoding="utf-8") as f:
            response_count = sum(1 for line in f if line.strip())

    return {
        "session_id": session_dir.name,
        "total_requests": total_requests,
        "total_responses": response_count,
        "captured_tokens": token_count,
        "account": jwt_profile,
        "cookie_names": sorted(cookie_names),
        "sentinel_headers": sorted(sentinel_headers),
        "backend_endpoints": endpoints.most_common(15),
        "actions": actions,
    }


def read_current_conversation() -> dict:
    """Read messages and generated image URLs from the open ChatGPT tab."""
    return ab_exec(
        """
        (() => {
          let msgs = Array.from(document.querySelectorAll('[data-message-author-role]')).map(el => ({
            role: el.getAttribute('data-message-author-role'),
            text: el.innerText.trim(),
            images: Array.from(el.querySelectorAll('img')).map(img => img.src).filter(s => s && !s.startsWith('data:'))
          }));
          if (!msgs.length) {
            msgs = Array.from(document.querySelectorAll('main article, [data-testid^="conversation-turn"]')).map((el, idx) => ({
              role: idx % 2 === 0 ? 'user' : 'assistant',
              text: el.innerText.trim(),
              images: Array.from(el.querySelectorAll('img')).map(img => img.src).filter(s => s && !s.startsWith('data:'))
            }));
          }
          const allImages = Array.from(document.querySelectorAll('main img')).filter(i => i.naturalWidth > 200).map(i => ({
            src: i.src,
            alt: i.alt,
            width: i.naturalWidth,
            height: i.naturalHeight
          }));
          return {
            url: window.location.href,
            title: document.title,
            isStreaming: !!document.querySelector('button[aria-label*="Stop" i], button[data-testid="stop-button"]'),
            messages: msgs,
            images: allImages
          };
        })()
        """
    )


def ask_chatgpt(prompt: str, new_chat: bool = True, timeout: int = 120) -> dict:
    """Send a prompt to ChatGPT via Auto_Browser and wait for the response."""
    current = ab_exec("window.location.href") or ""
    if new_chat or "chatgpt.com" not in current:
        ab_exec("window.location.href = 'https://chatgpt.com/'; 'ok'")
        time.sleep(3)

    composer_sel = 'div[aria-label="Ask ChatGPT"], div.ProseMirror[contenteditable="true"]'
    ab_post("/waitForElement", {"selector": composer_sel, "timeout": 15000})
    ab_post("/click", {"selector": composer_sel})
    time.sleep(0.4)

    ab_exec(
        f"""
        (() => {{
          const el = document.querySelector({json.dumps(composer_sel)});
          if (!el) return false;
          el.focus();
          document.execCommand('selectAll', false, null);
          document.execCommand('insertText', false, {json.dumps(prompt)});
          return true;
        }})()
        """
    )
    time.sleep(0.6)

    sent = ab_exec(
        """
        (() => {
          const btn = document.querySelector('button[aria-label="Send"], button[data-testid="send-button"]');
          if (btn && !btn.disabled) { btn.click(); return true; }
          return false;
        })()
        """
    )
    if not sent:
        ab_post("/pressKey", {"key": "Enter"})

    deadline = time.time() + timeout
    last_text_len = 0
    stable = 0
    latest = {}

    while time.time() < deadline:
        time.sleep(3)
        latest = read_current_conversation() or {}
        msgs = latest.get("messages") or []
        assistant_msgs = [m for m in msgs if m.get("role") == "assistant"]
        last_msg = assistant_msgs[-1] if assistant_msgs else {}
        cur_len = len(last_msg.get("text") or "") + len(last_msg.get("images") or []) * 100
        if not latest.get("isStreaming") and cur_len > 0:
            if cur_len == last_text_len:
                stable += 1
            else:
                stable = 0
            if stable >= 2:
                break
        last_text_len = cur_len

    return latest


def main() -> int:
    parser = argparse.ArgumentParser(description="Analyse recorded ChatGPT sessions and control ChatGPT in Auto_Browser.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_ana = sub.add_parser("analyse", help="Analyse a recorded ChatGPT session from recordings/")
    p_ana.add_argument("--session", help="Specific recordings/<session_id> to analyse")
    p_ana.add_argument("--json", action="store_true", help="Output raw JSON")

    p_ask = sub.add_parser("ask", help="Send a prompt to ChatGPT in Auto_Browser")
    p_ask.add_argument("prompt", help="Prompt text")
    p_ask.add_argument("--same-chat", action="store_true", help="Send in the current open chat instead of starting a new chat")
    p_ask.add_argument("--timeout", type=int, default=120, help="Max seconds to wait for completion")

    sub.add_parser("read", help="Read messages and image URLs from the currently open ChatGPT tab")

    args = parser.parse_args()

    if args.cmd == "analyse":
        report = analyse_chatgpt_session(args.session)
        if args.json:
            print(json.dumps(report, indent=2))
        else:
            acc = report.get("account") or {}
            print(f"Session: {report['session_id']}")
            print(f"Requests: {report['total_requests']} | Responses: {report['total_responses']} | Tokens: {report['captured_tokens']}")
            if acc:
                print(f"Account: {acc.get('email')} (plan: {acc.get('plan_type')})")
            print(f"Cookies: {len(report['cookie_names'])} | Sentinel Headers: {', '.join(report['sentinel_headers']) or '-'}")
            print("\nBackend Endpoints:")
            for ep, cnt in report["backend_endpoints"]:
                print(f"  {cnt:3d}x  {ep}")
            print("\nRecorded Actions:")
            for i, a in enumerate(report["actions"], 1):
                print(f"  {i}. {a['action']} -> {a['text'] or a['url']}")
        return 0

    if args.cmd == "ask":
        res = ask_chatgpt(args.prompt, new_chat=not args.same_chat, timeout=args.timeout)
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0

    if args.cmd == "read":
        print(json.dumps(read_current_conversation(), indent=2, ensure_ascii=False))
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
