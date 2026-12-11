import re, sys, json
txt = open(sys.argv[1]).read()
start_re = sys.argv[2]  # e.g. 'Curriculum Learning Outcome'
parts = re.split(r'\n\s*' + start_re + r' (\d+)\s*\n', txt)
out = []
for i in range(1, len(parts), 2):
    n = int(parts[i]); body = parts[i+1]
    if 'Key Capabilities' not in body: continue
    lo, rest = body.split('Key Capabilities', 1)
    kc = re.split(r'\n\s*Illustrations\s*\n', rest)[0]
    def clean(block):
        lines = []
        for l in block.split('\n'):
            l = re.sub(r'\s{3,}GPC[\s\d,]*$', '', l)
            l = re.sub(r'\s{3,}\d+(,\s?\d+)*,?$', '', l)
            if re.match(r'^\s*(GPC[\s\d,]*|\d+(,\s?\d+)*,?)$', l) and not re.match(r'^\s*\d+\s*$', l): continue
            l = re.sub(r'^\s*\d+\s*$', '', l)  # page numbers
            lines.append(l.strip())
        return lines
    def items(block):
        res, cur = [], []
        for l in clean(block):
            if not l:
                if cur: res.append(' '.join(cur)); cur = []
            else: cur.append(l)
        if cur: res.append(' '.join(cur))
        merged = []
        for it in res:
            if it.startswith('*'):
                continue  # footnote
            if merged and not re.search(r'[.*:]$', merged[-1]):
                merged[-1] += ' ' + it
            else:
                merged.append(it)
        return merged
    out.append({'n': n, 'lo': ' '.join(items(lo)), 'kcs': items(kc)})
json.dump(out, sys.stdout, indent=1, ensure_ascii=False)
