"""Writes src/rules/syllabus-illustrations.ts from the JSON made by illustrations.py.

Usage: python3 scripts/syllabus/gen_illustrations.py core-illustrations.json spec-illustrations.json > src/rules/syllabus-illustrations.ts
"""
import json, sys

def block(name, path, source):
    data = json.load(open(path))
    out = [f'/** Source: {source} */', f'export const {name}: Record<number, string[]> = {{']
    for d in data:
        out.append(f'  {d["n"]}: [')
        out += [f'    {json.dumps(t, ensure_ascii=False)},' for t in d['items']]
        out.append('  ],')
    out.append('};')
    return '\n'.join(out)

print('// Illustrations (example scenarios) for each Curriculum Learning Outcome, copied from the')
print('// RCPCH syllabus PDFs by script (text extraction, not retyping). RCPCH gives these per')
print('// learning outcome, not per key capability. Regenerate with scripts/syllabus/gen_illustrations.py.')
print()
print(block('CORE_ILLUSTRATIONS', sys.argv[1], 'Core Syllabus for Paediatric Training 2023 V2 (RCPCH)'))
print()
print(block('SPECIALTY_ILLUSTRATIONS', sys.argv[2], 'Progress+ Generic syllabus, specialty level training v3 (RCPCH)'))
