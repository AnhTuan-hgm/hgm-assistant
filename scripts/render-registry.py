"""Render registry/stack.md and registry/clients.md from the phase-2 JSON.

Usage: render-registry.py <dir containing stack.json and clients.json> [date]
Copies the JSON into registry/data/ and writes the two markdown tables.
"""
import json
import pathlib
import shutil
import sys

src = pathlib.Path(sys.argv[1])
today = sys.argv[2] if len(sys.argv) > 2 else "unknown date"
root = pathlib.Path(__file__).resolve().parent.parent
data = root / "registry" / "data"
data.mkdir(parents=True, exist_ok=True)

def cell(v):
    if v is None:
        return ""
    if isinstance(v, list):
        return ", ".join(str(x) for x in v if x)
    return str(v).replace("|", "\\|").replace("\n", " ").strip()

stack = json.loads((src / "stack.json").read_text())
shutil.copy(src / "stack.json", data / "stack.json")
rows = sorted(stack["repos"], key=lambda r: r["repo"].lower())
out = [
    "# Stack",
    "",
    f"Generated on {today} from `registry/data/stack.json` by `scripts/render-registry.py`.",
    "One row per local clone. `unknown` means the reader could not tell; check the repo.",
    "Paths are in `registry/projects.md`.",
    "",
    "| Repo | Framework | CMS | Hosting | Dev | Build | Deploy rule | Integrations | Notes |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
]
for r in rows:
    fw = cell(r.get("framework"))
    if r.get("framework_version") not in (None, "", "unknown"):
        fw += f" {cell(r['framework_version'])}"
    dev = cell(r.get("dev_cmd"))
    if r.get("dev_port") not in (None, "", "unknown"):
        dev += f" on {cell(r['dev_port'])}"
    out.append("| " + " | ".join([
        cell(r["repo"]), fw, cell(r.get("cms")), cell(r.get("hosting")), dev,
        cell(r.get("build_cmd")), cell(r.get("deploy_rule")), cell(r.get("integrations")), cell(r.get("notes")),
    ]) + " |")
out += ["", f"Rows: {len(rows)} of {stack.get('generated_for', '?')} clones."]
(root / "registry" / "stack.md").write_text("\n".join(out) + "\n")

clients = json.loads((src / "clients.json").read_text())
shutil.copy(src / "clients.json", data / "clients.json")
crow = sorted(clients["clients"], key=lambda c: c["name"].lower())
out = [
    "# Clients",
    "",
    f"Generated on {today} from `registry/data/clients.json` by `scripts/render-registry.py`.",
    "Links a client to its Asana projects, Supabase portal row, Netlify sites and repos.",
    "Brand, goals and Drive doc ids stay in the client roster memory; read that for substance.",
    "Asana gids open as https://app.asana.com/0/<gid>/list.",
    "",
    "| Client | Status | Website | Roster | Asana | Supabase id | Netlify | Repos | Confidence | Notes |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
]
for c in crow:
    asana = c.get("asana") or {}
    apairs = "; ".join(f"{k} {v}" for k, v in asana.items() if v)
    nl = "; ".join(f"{s.get('site')} {s.get('url', '')}".strip() for s in (c.get("netlify") or []) if s.get("site"))
    out.append("| " + " | ".join([
        cell(c["name"]), cell(c.get("status")), cell(c.get("website")), "yes" if c.get("in_roster") else "no",
        cell(apairs), cell(c.get("supabase_id")), cell(nl), cell(c.get("repos")), cell(c.get("confidence")), cell(c.get("notes")),
    ]) + " |")
out += ["", f"Rows: {len(crow)}.", "", "## Unmatched", ""]
for source, items in (clients.get("unmatched") or {}).items():
    if items:
        out.append(f"- {source}: " + "; ".join(cell(i) for i in items))
missing = clients.get("verify_missing") or []
if missing:
    out += ["", "## Flagged by the verifier", ""]
    out += [f"- {cell(m.get('key'))}: {cell(m.get('note'))}" for m in missing]
(root / "registry" / "clients.md").write_text("\n".join(out) + "\n")
print(f"stack rows {len(rows)}, client rows {len(crow)}")
