import os, re, subprocess
from collections import Counter

ROOT = r'd:\Project\LUTech'
BE = os.path.join(ROOT, 'backend')

print('=== BRANCH ===')
r = subprocess.run(['git', '-C', ROOT, 'branch', '--show-current'], capture_output=True, text=True)
print(r.stdout.strip() or r.stderr.strip())

print('=== GIT STATUS (tracked changes only) ===')
r = subprocess.run(['git', '-C', ROOT, 'status', '--short'], capture_output=True, text=True)
print(r.stdout.strip() or '(clean)')

# Inventory
def flat(rel):
    p = os.path.join(BE, rel)
    if not os.path.isdir(p):
        return []
    return sorted(f for f in os.listdir(p) if os.path.isfile(os.path.join(p, f)))

def recursive(rel):
    p = os.path.join(BE, rel)
    out = []
    if not os.path.isdir(p):
        return out
    for dp, dn, fn in os.walk(p):
        dn[:] = [d for d in dn if d != 'node_modules']
        for f in fn:
            out.append(os.path.relpath(os.path.join(dp, f), p).replace('\\', '/'))
    return sorted(out)

counts = {}
for d in ['config','controllers','routes','services','models','jobs','utils','middleware']:
    counts[d] = len(flat(d))
for d in ['scripts','tests']:
    counts[d] = len(recursive(d))

print('\n=== FILE COUNTS ===')
for k in ['config','controllers','routes','services','models','jobs','utils','middleware','scripts','tests']:
    print(f'{k}: {counts[k]}')

print('\n=== ROOT FILES ===')
roots = sorted(f for f in os.listdir(BE) if os.path.isfile(os.path.join(BE, f)))
print(roots)

print('\n=== SUBDIRS ===')
for d in ['scripts','tests']:
    p = os.path.join(BE, d)
    if os.path.isdir(p):
        subs = sorted([x for x in os.listdir(p) if os.path.isdir(os.path.join(p, x))])
        print(f'{d}/: {subs}')

# Parse the document
DOC = os.path.join(ROOT, 'docs', 'architecture', 'RESTRUCTURE_FILE_MAP.md')
with open(DOC, 'r', encoding='utf-8') as f:
    text = f.read()

print('\n=== DOC COUNTS ===')
# middleware mentions
print('"all 13 files" in doc:', text.count('all 13 files'))
print('"all 21 files" in doc:', text.count('all 21 files'))
print('"37 fixed-location" in doc:', text.count('37 fixed-location'))
print('"13 | 0 (stay flat)" occurrences:', text.count('Middleware | 13'))
print('"Middleware | 10" in doc:', text.count('Middleware | 10'))

# Sections 3,4,5 tables: extract existing paths and destinations
def extract_section_maps(txt, sec_no):
    # find section header and table rows: | `backend/...` | `backend/...` |
    rows = []
    for m in re.finditer(r'\| `(backend/[^`]+)` \| `(backend/[^`]+)` \|', txt):
        rows.append((m.group(1), m.group(2)))
    return rows

rows3 = extract_section_maps(text, 3)  # controllers
rows4 = extract_section_maps(text, 4)  # routes
rows5 = extract_section_maps(text, 5)  # services

print('\n=== SECTION 3 controllers rows:', len(rows3))
print('=== SECTION 4 routes rows:', len(rows4))
print('=== SECTION 5 services rows:', len(rows5))

# Duplicate destination check
from collections import Counter
dests = [d for _, d in rows3 + rows4 + rows5]
dups = [k for k, v in Counter(dests).items() if v > 1]
print('\nDuplicate destinations:', dups if dups else 'NONE')

# Unique sources
srcs = [s for s, _ in rows3 + rows4 + rows5]
src_dups = [k for k, v in Counter(srcs).items() if v > 1]
print('Duplicate sources:', src_dups if src_dups else 'NONE')

# Cross-check against actual files
actual = {}
for d in ['controllers','routes','services']:
    actual[d] = set(flat(d))
print('\n=== CROSS-CHECK vs actual ===')
for d in ['controllers','routes','services']:
    listed = [s.replace('backend/' + d + '/', '') for s, _ in extract_section_maps(text, 0)]
# better: per-section
sec3_srcs = [s for s, _ in rows3]
sec3_missing = [os.path.basename(s) for s in sec3_srcs if s not in {f'backend/controllers/{x}' for x in actual['controllers']}]
sec4_srcs = [s for s, _ in rows4]
sec4_missing = [os.path.basename(s) for s in sec4_srcs if s not in {f'backend/routes/{x}' for x in actual['routes']}]
sec5_srcs = [s for s, _ in rows5]
sec5_missing = [os.path.basename(s) for s in sec5_srcs if s not in {f'backend/services/{x}' for x in actual['services']}]
print('Controllers rows whose source not in actual dir:', sec3_missing)
print('Routes rows whose source not in actual dir:', sec4_missing)
print('Services rows whose source not in actual dir:', sec5_missing)

# Files on disk not listed in any section
disk_ctrl = set(actual['controllers'])
doc_ctrl = set(os.path.basename(s) for s in sec3_srcs)
print('\nControllers on disk not in doc:', sorted(disk_ctrl - doc_ctrl) or 'NONE')
print('Controllers in doc not on disk:', sorted(doc_ctrl - disk_ctrl) or 'NONE')

disk_routes = set(actual['routes'])
doc_routes = set(os.path.basename(s) for s in sec4_srcs)
print('Routes on disk not in doc:', sorted(disk_routes - doc_routes) or 'NONE')
print('Routes in doc not on disk:', sorted(doc_routes - disk_routes) or 'NONE')

disk_svcs = set(actual['services'])
doc_svcs = set(os.path.basename(s) for s in sec5_srcs)
print('Services on disk not in doc:', sorted(disk_svcs - doc_svcs) or 'NONE')
print('Services in doc not on disk:', sorted(doc_svcs - doc_svcs) or 'NONE')
