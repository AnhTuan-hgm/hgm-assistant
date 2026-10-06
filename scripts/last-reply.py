"""Turn Claude output into plain speech text.

Usage: last-reply.py <transcript.jsonl> [max_chars]   last assistant text from a transcript
       last-reply.py - [max_chars]                     raw text from stdin
Strips markdown and cuts at the last sentence end before max_chars.
"""
import json
import re
import sys

src = sys.argv[1]
max_chars = int(sys.argv[2]) if len(sys.argv) > 2 else 4000

last = ""
if src == "-":
    last = sys.stdin.read()
else:
    for line in open(src, encoding="utf-8"):
        try:
            o = json.loads(line)
        except ValueError:
            continue
        if o.get("type") != "assistant":
            continue
        content = o.get("message", {}).get("content", [])
        parts = [b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text"]
        if parts:
            last = "\n".join(parts)

s = re.sub(r"```.*?```", " code omitted. ", last, flags=re.S)
s = re.sub(r"`[^`]*`", "", s)
s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
s = re.sub(r"https?://\S+", "link", s)
s = re.sub(r"[#*_>|~]+", " ", s)
s = re.sub(r"^\s*[-+]\s+", "", s, flags=re.M)
s = re.sub(r"[ \t]+", " ", s).strip()

if len(s) > max_chars:
    cut = s[:max_chars]
    end = max(cut.rfind(". "), cut.rfind(".\n"), cut.rfind("? "), cut.rfind("! "))
    s = cut[: end + 1] if end > max_chars // 2 else cut
print(s)
