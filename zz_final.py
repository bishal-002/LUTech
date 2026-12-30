import pathlib, re, urllib.parse

files = ["README.md", "docs/README.md"] + [str(p) for p in pathlib.Path("docs").rglob("*.md")]
broken = []
count = 0
for f in files:
    text = pathlib.Path(f).read_text(encoding="utf-8", errors="replace")
    base = pathlib.Path(f).parent
    for m in re.finditer(r"\[[^\]]*\]\(([^)]+)\)", text):
        raw = m.group(1)
        if raw.startswith(("http://", "https://", "mailto:")):
            continue
        t = (base / urllib.parse.unquote(raw.split("#")[0])).resolve()
        count += 1
        if not t.exists():
            broken.append((f, raw))
print(f"Links checked: {count}; broken: {len(broken)}")
for s, t in broken:
    print(f"  BROKEN {s} -> {t}")

# Secret scan
sec = {
    "cred": r"(?i)(password|secret|token|api[_-]?key)\s*[:=]\s*['\"][A-Za-z0-9+/=_\-]{8,}['\"]",
    "bearer": r"Bearer\s+[A-Za-z0-9+/=]{20,}",
    "jwt": r"eyJ[A-Za-z0-9+/=_-]{10,}",
    "mongo": r"mongodb(\+srv)?://[^/\s]+:[^@\s]+@",
    "privkey": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
}
hits = 0
for f in files:
    text = pathlib.Path(f).read_text(encoding="utf-8", errors="replace")
    for name, pat in sec.items():
        for m in re.finditer(pat, text):
            hits += 1
            print(f"SECRET {f} :: {name} :: {m.group(0)[:40]}")
print("Secret scan:", "clean" if hits == 0 else f"{hits} hits")

# Stale-statement scan (new docs only, excluding maintenance/)
patterns = [
    r"read-only probe",
    r"read-only shape inspector",
    r"Read-only index creation",
    r"index creation only",
    r"commented out",
    r"productcompatibilities",
    r"21 MongoDB collections",
    r"21 Mongoose models",
    r"21 model\b(?! files)",
]
issues = 0
for p in [pathlib.Path("README.md")] + [x for x in pathlib.Path("docs").rglob("*.md") if "maintenance" not in str(x).replace("\\", "/")]:
    text = p.read_text(encoding="utf-8", errors="replace")
    for pat in patterns:
        for m in re.finditer(pat, text, re.I):
            issues += 1
            print(f"STALE {p} :: {pat} :: {m.group(0)}")
print("Stale-statement scan:", "clean" if issues == 0 else f"{issues} issue(s)")

# Directory sanity
print("diagnostics:", sorted(x.name for x in pathlib.Path("backend/scripts/diagnostics").glob("*.js")))
print("probes:", sorted(x.name for x in pathlib.Path("backend/scripts/probes").glob("*.js")))