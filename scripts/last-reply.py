"""Print the last assistant text from a Claude Code transcript JSONL, stripped for speech."""
import json
import re
import sys

last = ""
for line in open(sys.argv[1], encoding="utf-8"):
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
print(s[:4000])
