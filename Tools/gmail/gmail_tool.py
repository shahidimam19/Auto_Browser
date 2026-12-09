#!/usr/bin/env python3
"""Reusable Gmail analyser & controller for Auto_Browser."""

import argparse
import json
import re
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


def find_gmail_session(session_id: Optional[str] = None) -> Path:
    """Find the newest recorded session containing mail.google.com traffic."""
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
                if "mail.google.com" in line:
                    return session_dir

    raise RuntimeError("No recorded Gmail session found in recordings/.")


def analyse_gmail_session(session_id: Optional[str] = None) -> dict:
    """Analyse a recorded Gmail session for endpoints, auth tokens, cookies, and actions."""
    session_dir = find_gmail_session(session_id)
    req_file = session_dir / "requests.jsonl"
    res_file = session_dir / "responses.jsonl"
    act_file = session_dir / "actions.jsonl"
    tok_file = session_dir / "tokens.json"

    domains = Counter()
    gmail_endpoints = Counter()
    rpc_endpoints = Counter()
    ik_values = set()
    cbl_values = set()
    api_keys = set()
    cookie_names = set()
    has_sapisidhash = False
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
            if parsed.netloc:
                domains[parsed.netloc] += 1

            if "mail.google.com" in parsed.netloc:
                qs = urllib.parse.parse_qs(parsed.query)
                if "ik" in qs:
                    ik_values.update(qs["ik"])
                if "cbl" in qs:
                    cbl_values.update(qs["cbl"])
                key = f"{r.get('method', 'GET')} {parsed.path}"
                if "view" in qs:
                    key += f"?view={qs['view'][0]}"
                gmail_endpoints[key] += 1

            if "/$rpc/" in parsed.path:
                rpc_endpoints[f"{r.get('method', 'POST')} {parsed.netloc}{parsed.path}"] += 1

            for k, v in (r.get("headers") or {}).items():
                kl = k.lower()
                if kl == "x-goog-api-key" and v:
                    api_keys.add(v)
                elif kl == "authorization" and str(v).startswith("SAPISIDHASH"):
                    has_sapisidhash = True
                elif kl == "cookie" and v:
                    for part in str(v).split(";"):
                        if "=" in part:
                            cookie_names.add(part.split("=", 1)[0].strip())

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

    token_count = 0
    if tok_file.exists():
        try:
            token_count = len(json.loads(tok_file.read_text(encoding="utf-8")))
        except Exception:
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
        "ik": sorted(ik_values),
        "cbl": sorted(cbl_values),
        "has_sapisidhash": has_sapisidhash,
        "google_api_keys": sorted(api_keys),
        "cookie_names": sorted(cookie_names),
        "top_domains": domains.most_common(12),
        "gmail_endpoints": gmail_endpoints.most_common(15),
        "rpc_endpoints": rpc_endpoints.most_common(15),
        "actions": actions,
    }


def ensure_gmail_open(target_hash: Optional[str] = None) -> None:
    """Ensure the active Auto_Browser tab is on Gmail."""
    current = ab_exec("window.location.href") or ""
    if "mail.google.com" not in current:
        url = f"https://mail.google.com/mail/u/0/{target_hash or '#inbox'}"
        ab_exec(f"window.location.href = {json.dumps(url)}; 'ok'")
        time.sleep(4)
    elif target_hash:
        ab_exec(f"window.location.hash = {json.dumps(target_hash)}; 'ok'")
        time.sleep(2)


def list_threads(limit: int = 20, hash_route: Optional[str] = None) -> list:
    """Read visible email threads from Gmail's inbox/search list."""
    ensure_gmail_open(hash_route)
    js = f"""
    (() => {{
      const rows = Array.from(document.querySelectorAll('tr.zA')).slice(0, {int(limit)});
      return rows.map((row, idx) => {{
        const senderEl = row.querySelector('.yW span[email], .yW span, .zF, .yP');
        const subjEl = row.querySelector('.bog, .bqe');
        const snipEl = row.querySelector('.y2');
        const dateEl = row.querySelector('.xW span');
        return {{
          index: idx + 1,
          unread: row.classList.contains('zE'),
          sender: senderEl ? (senderEl.getAttribute('email') || senderEl.innerText).trim() : '',
          subject: subjEl ? subjEl.innerText.trim() : '',
          snippet: snipEl ? snipEl.innerText.replace(/^\\s*-\\s*/, '').trim() : '',
          date: dateEl ? (dateEl.getAttribute('title') || dateEl.innerText).trim() : ''
        }};
      }});
    }})()
    """
    return ab_exec(js) or []


def read_thread(index: Optional[int] = None) -> dict:
    """Open thread at 1-based index (if given) and extract subject, sender, and body."""
    ensure_gmail_open()
    if index is not None:
        opened = ab_exec(
            f"""
            (() => {{
              const rows = Array.from(document.querySelectorAll('tr.zA'));
              const row = rows[{int(index) - 1}];
              if (!row) return false;
              row.click();
              return true;
            }})()
            """
        )
        if not opened:
            raise RuntimeError(f"Thread index {index} not found in current Gmail list.")
        time.sleep(2)

    return ab_exec(
        """
        (() => {
          const subject = document.querySelector('h2.hP')?.innerText?.trim() || '';
          const senders = Array.from(document.querySelectorAll('.gD')).map(el => ({
            name: el.innerText.trim(),
            email: el.getAttribute('email') || ''
          }));
          const bodies = Array.from(document.querySelectorAll('.a3s.aiL, .ii.gt')).map(el => el.innerText.trim());
          return {
            url: window.location.href,
            subject,
            senders,
            body: bodies.filter(Boolean).join('\\n---\\n')
          };
        })()
        """
    )


def compose_email(to: str, subject: str, body: str, send: bool = False) -> dict:
    """Open Gmail compose dialog, fill fields, and optionally send."""
    ensure_gmail_open()
    ab_exec("document.querySelector('div[gh=\"cm\"]')?.click(); 'ok'")
    time.sleep(1.5)

    res = ab_exec(
        f"""
        (() => {{
          const toInput = document.querySelector('input[aria-label*="To" i], input[peoplekit-id], textarea[name="to"]');
          const subjInput = document.querySelector('input[name="subjectbox"]');
          const bodyBox = document.querySelector('div[aria-label="Message Body"][contenteditable="true"]');
          if (!toInput || !subjInput || !bodyBox) {{
            return {{ ok: false, to: !!toInput, subject: !!subjInput, body: !!bodyBox }};
          }}
          toInput.focus();
          toInput.value = {json.dumps(to)};
          toInput.dispatchEvent(new Event('input', {{ bubbles: true }}));
          toInput.dispatchEvent(new KeyboardEvent('keydown', {{ key: 'Enter', keyCode: 13, bubbles: true }}));

          subjInput.focus();
          subjInput.value = {json.dumps(subject)};
          subjInput.dispatchEvent(new Event('input', {{ bubbles: true }}));

          bodyBox.focus();
          bodyBox.innerText = {json.dumps(body)};
          bodyBox.dispatchEvent(new Event('input', {{ bubbles: true }}));
          return {{ ok: true }};
        }})()
        """
    )
    if not res or not res.get("ok"):
        raise RuntimeError(f"Failed to fill compose fields: {res}")

    sent = False
    if send:
        time.sleep(0.6)
        sent = bool(
            ab_exec(
                """
                (() => {
                  const btn = document.querySelector('div[aria-label^="Send"][role="button"]');
                  if (!btn) return false;
                  btn.click();
                  return true;
                })()
                """
            )
        )
    return {"composed": True, "sent": sent, "to": to, "subject": subject}


def reply_email(body: str, send: bool = False) -> dict:
    """Reply to the currently open Gmail thread."""
    ensure_gmail_open()
    ab_exec(
        """
        (() => {
          const btn = document.querySelector('span[role="link"].ams.bkH, div[aria-label="Reply"][role="button"]');
          if (btn) btn.click();
        })()
        """
    )
    time.sleep(1.2)
    filled = ab_exec(
        f"""
        (() => {{
          const box = document.querySelector('div[aria-label="Message Body"][contenteditable="true"]');
          if (!box) return false;
          box.focus();
          box.innerText = {json.dumps(body)};
          box.dispatchEvent(new Event('input', {{ bubbles: true }}));
          return true;
        }})()
        """
    )
    if not filled:
        raise RuntimeError("Could not find reply Message Body box.")

    sent = False
    if send:
        time.sleep(0.5)
        sent = bool(
            ab_exec(
                """
                (() => {
                  const btn = document.querySelector('div[aria-label^="Send"][role="button"]');
                  if (!btn) return false;
                  btn.click();
                  return true;
                })()
                """
            )
        )
    return {"replied": True, "sent": sent}


def toolbar_action(action_name: str) -> dict:
    """Click Back to Inbox, Archive, or Delete in Gmail."""
    selectors = {
        "back": 'div[aria-label="Back to Inbox"]',
        "archive": 'div[aria-label="Archive"]',
        "delete": 'div[aria-label="Delete"]',
    }
    sel = selectors[action_name]
    ok = ab_exec(
        f"""
        (() => {{
          const btn = document.querySelector({json.dumps(sel)});
          if (!btn) return false;
          btn.click();
          return true;
        }})()
        """
    )
    return {"action": action_name, "clicked": bool(ok)}


def main() -> int:
    parser = argparse.ArgumentParser(description="Analyse recorded Gmail sessions and control Gmail in Auto_Browser.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_ana = sub.add_parser("analyse", help="Analyse a recorded Gmail session from recordings/")
    p_ana.add_argument("--session", help="Specific recordings/<session_id> to analyse")
    p_ana.add_argument("--json", action="store_true", help="Output raw JSON")

    p_list = sub.add_parser("list", help="List visible emails in Gmail inbox")
    p_list.add_argument("--limit", type=int, default=20, help="Max rows to return")

    p_search = sub.add_parser("search", help="Search Gmail and list matching threads")
    p_search.add_argument("query", help="Gmail search query (e.g. 'from:anthropic')")
    p_search.add_argument("--limit", type=int, default=20, help="Max rows to return")

    p_read = sub.add_parser("read", help="Read an email thread by 1-based row index (or current open thread)")
    p_read.add_argument("index", nargs="?", type=int, help="1-based row index in current list")

    p_comp = sub.add_parser("compose", help="Compose a new email (draft unless --send is passed)")
    p_comp.add_argument("--to", required=True, help="Recipient email")
    p_comp.add_argument("--subject", required=True, help="Email subject")
    p_comp.add_argument("--body", required=True, help="Email body")
    p_comp.add_argument("--send", action="store_true", help="Actually click Send")

    p_rep = sub.add_parser("reply", help="Reply to the currently open thread (draft unless --send)")
    p_rep.add_argument("--body", required=True, help="Reply text")
    p_rep.add_argument("--send", action="store_true", help="Actually click Send")

    sub.add_parser("back", help="Click Back to Inbox")
    sub.add_parser("archive", help="Archive current thread/selection")
    sub.add_parser("delete", help="Delete current thread/selection")

    args = parser.parse_args()

    if args.cmd == "analyse":
        report = analyse_gmail_session(args.session)
        if args.json:
            print(json.dumps(report, indent=2))
        else:
            print(f"Session: {report['session_id']}")
            print(f"Requests: {report['total_requests']} | Responses: {report['total_responses']} | Tokens: {report['captured_tokens']}")
            print(f"Gmail ik: {', '.join(report['ik']) or '-'} | cbl: {', '.join(report['cbl']) or '-'}")
            print(f"SAPISIDHASH: {report['has_sapisidhash']} | API Keys: {len(report['google_api_keys'])} | Cookies: {len(report['cookie_names'])}")
            print("\nTop Gmail Endpoints:")
            for ep, cnt in report["gmail_endpoints"][:10]:
                print(f"  {cnt:3d}x  {ep}")
            print("\nTop Google RPCs:")
            for ep, cnt in report["rpc_endpoints"][:10]:
                print(f"  {cnt:3d}x  {ep}")
            print("\nRecorded Actions:")
            for i, a in enumerate(report["actions"], 1):
                print(f"  {i}. {a['action']} {a['selector'] or ''} -> {a['text'] or a['url']}")
        return 0

    if args.cmd == "list":
        print(json.dumps(list_threads(args.limit), indent=2, ensure_ascii=False))
        return 0

    if args.cmd == "search":
        q_hash = "#search/" + urllib.parse.quote(args.query)
        print(json.dumps(list_threads(args.limit, q_hash), indent=2, ensure_ascii=False))
        return 0

    if args.cmd == "read":
        print(json.dumps(read_thread(args.index), indent=2, ensure_ascii=False))
        return 0

    if args.cmd == "compose":
        print(json.dumps(compose_email(args.to, args.subject, args.body, args.send), indent=2))
        return 0

    if args.cmd == "reply":
        print(json.dumps(reply_email(args.body, args.send), indent=2))
        return 0

    if args.cmd in ("back", "archive", "delete"):
        print(json.dumps(toolbar_action(args.cmd), indent=2))
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
