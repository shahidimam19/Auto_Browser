#!/usr/bin/env python3
"""Reusable direct-API client for claude.ai using captured Auto_Browser session cookies."""

import argparse
import gzip
import json
import os
import re
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Optional

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
RECORDINGS_DIR = ROOT_DIR / "recordings"

DEFAULT_HEADERS = {
    "Accept-Language": "en-US,en;q=0.9",
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.6778.205 Safari/537.36"
    ),
    "accept": "text/event-stream",
    "anthropic-client-platform": "web_claude_ai",
    "content-type": "application/json",
    "origin": "https://claude.ai",
    "accept-encoding": "gzip",
}

SKIP_HEADERS = {
    ":authority",
    ":method",
    ":path",
    ":scheme",
    "content-length",
    "accept-encoding",
}


def find_claude_session_context(session_id: Optional[str] = None) -> dict:
    """Locate org_uuid, headers, and template payload from recorded sessions."""
    if not RECORDINGS_DIR.exists():
        raise FileNotFoundError(f"Recordings directory not found: {RECORDINGS_DIR}")

    if session_id:
        candidates = [RECORDINGS_DIR / session_id]
    else:
        candidates = sorted(
            [p for p in RECORDINGS_DIR.iterdir() if p.is_dir() and p.name.startswith("session_")],
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )

    for session_dir in candidates:
        req_file = session_dir / "requests.jsonl"
        if not req_file.exists():
            continue

        best_req = None
        fallback_req = None
        with open(req_file, "r", encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                try:
                    item = json.loads(line)
                except json.JSONDecodeError:
                    continue
                url = item.get("url", "")
                if "claude.ai/api/organizations/" not in url:
                    continue
                headers = item.get("headers") or {}
                cookie_val = next((v for k, v in headers.items() if k.lower() == "cookie"), "")
                if "sessionKey=" in cookie_val:
                    if "/completion" in url:
                        best_req = item
                        break
                    if not fallback_req:
                        fallback_req = item

        chosen = best_req or fallback_req
        if not chosen:
            continue

        m = re.search(r"/api/organizations/([0-9a-fA-F-]+)", chosen.get("url", ""))
        org_uuid = m.group(1) if m else None
        if not org_uuid:
            continue

        headers = {
            k: v
            for k, v in (chosen.get("headers") or {}).items()
            if k.lower() not in SKIP_HEADERS
        }
        headers["accept"] = "text/event-stream"
        headers["accept-encoding"] = "gzip"
        headers["content-type"] = "application/json"

        template_body = {}
        post_file = chosen.get("postDataFile")
        if post_file and (session_dir / post_file).exists():
            try:
                template_body = json.loads((session_dir / post_file).read_text(encoding="utf-8"))
            except Exception:
                template_body = {}

        return {
            "session_id": session_dir.name,
            "org_uuid": org_uuid,
            "headers": headers,
            "template_body": template_body,
        }

    raise RuntimeError(
        "No recorded session with a claude.ai 'sessionKey=' cookie was found in recordings/. "
        "Record a session on claude.ai first or pass --cookie and --org."
    )


def parse_sse_text(sse_text: str) -> str:
    """Assemble assistant text from a claude.ai SSE response stream."""
    chunks = []
    for line in sse_text.splitlines():
        if not line.startswith("data: "):
            continue
        data_str = line[6:].strip()
        if not data_str or data_str == "[DONE]":
            continue
        try:
            ev = json.loads(data_str)
        except json.JSONDecodeError:
            continue

        if ev.get("type") == "content_block_delta":
            delta = ev.get("delta") or {}
            if delta.get("type") == "text_delta" and delta.get("text"):
                chunks.append(delta["text"])
        elif isinstance(ev.get("completion"), str):
            chunks.append(ev["completion"])
    return "".join(chunks)


def extract_html_block(text: str) -> Optional[str]:
    """Extract the largest ```html ... ``` or <!DOCTYPE html> code block from markdown."""
    blocks = re.findall(r"```(?:html)?\s*(.*?)```", text, flags=re.DOTALL | re.IGNORECASE)
    html_blocks = [b.strip() for b in blocks if "<html" in b.lower() or "<!doctype html" in b.lower()]
    if html_blocks:
        return max(html_blocks, key=len)
    return max((b.strip() for b in blocks), key=len) if blocks else None


def ask_claude(
    prompt: str,
    *,
    session_id: Optional[str] = None,
    conversation_id: Optional[str] = None,
    model: Optional[str] = None,
    cookie: Optional[str] = None,
    org_uuid: Optional[str] = None,
    timeout: int = 180,
) -> dict:
    """Send a direct completion request to claude.ai and return response metadata + text."""
    ctx = None
    if not (cookie and org_uuid):
        ctx = find_claude_session_context(session_id)

    resolved_org = org_uuid or ctx["org_uuid"]
    headers = dict(DEFAULT_HEADERS)
    if ctx:
        headers.update(ctx["headers"])
    if cookie:
        headers["cookie"] = cookie

    conv_uuid = conversation_id or str(uuid.uuid4())
    human_uuid = str(uuid.uuid4())
    assistant_uuid = str(uuid.uuid4())
    headers["Referer"] = f"https://claude.ai/chat/{conv_uuid}"

    template = (ctx or {}).get("template_body") or {}
    chosen_model = model or template.get("model", "claude-sonnet-5-5")

    payload = {
        "prompt": prompt,
        "timezone": template.get("timezone", "Asia/Calcutta"),
        "locale": template.get("locale", "en-US"),
        "model": chosen_model,
        "effort": template.get("effort", "medium"),
        "thinking_mode": template.get("thinking_mode", "auto"),
        "turn_message_uuids": {
            "human_message_uuid": human_uuid,
            "assistant_message_uuid": assistant_uuid,
        },
        "attachments": [],
        "files": [],
        "sync_sources": [],
        "completion_request_id": human_uuid,
        "rendering_mode": "messages",
        "tools": [],
    }

    if not conversation_id:
        payload["create_conversation_params"] = template.get(
            "create_conversation_params",
            {
                "name": "",
                "model": chosen_model,
                "include_conversation_preferences": True,
                "paprika_mode": None,
                "compass_mode": None,
                "tool_search_mode": "auto",
                "is_temporary": False,
                "enabled_imagine": True,
            },
        )

    url = f"https://claude.ai/api/organizations/{resolved_org}/chat_conversations/{conv_uuid}/completion"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw_bytes = resp.read()
            if resp.headers.get("Content-Encoding") == "gzip":
                raw_bytes = gzip.decompress(raw_bytes)
            sse_text = raw_bytes.decode("utf-8", errors="replace")
            status = resp.status
    except urllib.error.HTTPError as e:
        err_bytes = e.read()
        if e.headers.get("Content-Encoding") == "gzip":
            try:
                err_bytes = gzip.decompress(err_bytes)
            except Exception:
                pass
        raise RuntimeError(
            f"Claude API HTTP {e.code}: {err_bytes.decode('utf-8', errors='replace')[:800]}"
        ) from e

    text = parse_sse_text(sse_text)
    return {
        "status": status,
        "conversation_id": conv_uuid,
        "chat_url": f"https://claude.ai/chat/{conv_uuid}",
        "session_used": ctx["session_id"] if ctx else None,
        "model": chosen_model,
        "text": text,
        "sse": sse_text,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Send a direct request to claude.ai using captured Auto_Browser session cookies."
    )
    parser.add_argument("prompt", nargs="?", help="Prompt text to send to Claude")
    parser.add_argument("--prompt-file", help="Read prompt text from a file")
    parser.add_argument("--session", help="Specific recordings/<session_id> to load cookies from")
    parser.add_argument("--chat", help="Existing conversation UUID to continue")
    parser.add_argument("--model", help="Model override (e.g. claude-sonnet-5-5)")
    parser.add_argument("--cookie", default=os.environ.get("CLAUDE_COOKIE"), help="Cookie header override")
    parser.add_argument("--org", default=os.environ.get("CLAUDE_ORG_UUID"), help="Organization UUID override")
    parser.add_argument("--out", help="Save full markdown response to file")
    parser.add_argument("--extract-html", help="Extract ```html block and save to file")
    parser.add_argument("--raw-sse", help="Save raw SSE stream to file")
    parser.add_argument("--timeout", type=int, default=180, help="Request timeout in seconds")
    args = parser.parse_args()

    prompt = args.prompt
    if args.prompt_file:
        prompt = Path(args.prompt_file).read_text(encoding="utf-8")
    if not prompt:
        parser.error("Provide a prompt argument or --prompt-file.")

    result = ask_claude(
        prompt,
        session_id=args.session,
        conversation_id=args.chat,
        model=args.model,
        cookie=args.cookie,
        org_uuid=args.org,
        timeout=args.timeout,
    )

    print(
        f"[OK] status={result['status']} session={result['session_used']} "
        f"chat={result['chat_url']}",
        file=sys.stderr,
    )

    if args.raw_sse:
        Path(args.raw_sse).parent.mkdir(parents=True, exist_ok=True)
        Path(args.raw_sse).write_text(result["sse"], encoding="utf-8")

    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(result["text"], encoding="utf-8")

    if args.extract_html:
        html = extract_html_block(result["text"])
        if not html:
            print("WARNING: No HTML code block found in response.", file=sys.stderr)
            return 2
        Path(args.extract_html).parent.mkdir(parents=True, exist_ok=True)
        Path(args.extract_html).write_text(html, encoding="utf-8")
        print(f"[HTML] Saved {len(html)} chars to {args.extract_html}", file=sys.stderr)

    if not args.out and not args.extract_html:
        print(result["text"])

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
