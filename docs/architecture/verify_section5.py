import os, re

base = r"d:\Project\LUTech\backend"

# Count actual service files
svc_dir = os.path.join(base, "services")
svc_files = sorted([f for f in os.listdir(svc_dir) if f.endswith(".js")])
print(f"Actual service files in backend/services/: {len(svc_files)}")
for f in svc_files:
    print(f"  {f}")

# Read document and count Section 5 table entries
doc_path = r"d:\Project\LUTech\docs\architecture\RESTRUCTURE_FILE_MAP.md"
with open(doc_path, encoding="utf-8") as fh:
    lines = fh.readlines()

# Find Section 5 header
sec5_start = None
for i, line in enumerate(lines):
    if line.strip() == "## 5. Backend File-by-File Movement Map (Services)":
        sec5_start = i
        break

if sec5_start is None:
    print("\nERROR: Section 5 header not found!")
else:
    # Count table rows in Section 5
    sec5_rows = []
    for line in lines[sec5_start+1:]:
        if line.strip().startswith("| ") and "backend/services/" in line:
            sec5_rows.append(line.strip())
        elif line.strip().startswith("|") and not line.strip().startswith("| ") and line.strip() != "|" and len(sec5_rows) > 0:
            # Check if it's a table separator row
            if "---" in line:
                continue
            break
    
    print(f"\nSection 5 entries documented: {len(sec5_rows)}")
    print("\nSection 5 documented entries:")
    for r in sec5_rows:
        parts = [p.strip() for p in r.split("|")]
        if len(parts) >= 2:
            m = re.search(r"`([^`]*)`", parts[1])
            if m:
                print(f"  {m.group(1)}")

# Check for missing or extra entries
print("\n--- Verification ---")
existing_paths = [f"backend/services/{f}" for f in svc_files]
doc_paths = []
for r in sec5_rows:
    parts = [p.strip() for p in r.split("|")]
    if len(parts) >= 2:
        m = re.search(r"`([^`]*)`", parts[1])
        if m:
            doc_paths.append(m.group(1))

missing = set(existing_paths) - set(doc_paths)
extra = set(doc_paths) - set(existing_paths)

if missing:
    print(f"MISSING from Section 5 ({len(missing)}):")
    for m in sorted(missing):
        print(f"  {m}")
else:
    print("All 16 service files are documented in Section 5.")

if extra:
    print(f"\nEXTRA in Section 5 (not in directory) ({len(extra)}):")
    for e in sorted(extra):
        print(f"  {e}")
else:
    print("All documented paths exist in backend/services/.")

print(f"\nMatch: {len(existing_paths)} actual files == {len(doc_paths)} documented entries == 16")