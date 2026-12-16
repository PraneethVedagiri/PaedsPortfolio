"""Extracts the numbered Illustrations (example scenarios) for each Learning Outcome from
`pdftotext -layout` output of an RCPCH syllabus. Prints JSON: [{"n": 1, "items": [...]}].

Usage: python3 scripts/syllabus/illustrations.py core.txt > core-illustrations.json
"""
import json, re, sys

lines = open(sys.argv[1]).read().replace('\f', '\n').split('\n')
out, lo, i = {}, None, 0
while i < len(lines):
    m = re.match(r'^\s*Curriculum Learning Outcome (\d+)\s*$', lines[i])
    if m:
        lo = int(m.group(1))
    if lo and re.match(r'^Illustrations\s*$', lines[i]):
        items, cur = [], []
        i += 1
        while i < len(lines):
            l = lines[i]
            if re.match(r'^\d+\s*$', l) or re.match(r'^\f?\s*\d+\s*$', l):
                i += 1; continue  # page number
            if l.strip() and not l[0].isspace() and not re.match(r'^\d+\.(\s|$)', l):
                break  # back at the left margin: the section has ended
            s = l.strip().lstrip('\f').strip()
            n = re.match(r'^(\d+)\.\s*(.*)$', s)
            if n:
                if cur: items.append(' '.join(cur))
                cur = [n.group(2)] if n.group(2) else []
            elif s:
                cur.append(s)
            i += 1
        if cur: items.append(' '.join(cur))
        items = [re.sub(r'(\w)- (\w)', r'\1-\2', re.sub(r'\s+', ' ', t)).strip() for t in items]
        out.setdefault(lo, []).extend(t for t in items if t)
        continue
    i += 1
json.dump([{'n': k, 'items': v} for k, v in sorted(out.items())], sys.stdout, indent=1, ensure_ascii=False)
