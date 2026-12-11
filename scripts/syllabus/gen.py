import json, sys
core = json.load(open(sys.argv[3]))
spec = json.load(open(sys.argv[4]))
NAMES = {1:'Professional values and behaviours',2:'Communication',3:'Clinical procedures',4:'Patient management',
 5:'Health promotion and illness prevention',6:'Leadership and team working',7:'Patient safety, including safe prescribing',
 8:'Quality improvement',9:'Safeguarding vulnerable children',10:'Education and training',11:'Research and scholarship'}
# Specialty LO5: one capability is missing its full stop in the PDF, so two were joined.
for s in spec:
    if s['n']==5:
        out=[]
        for k in s['kcs']:
            marker=' across professional groups Evaluates'
            if marker in k:
                a,b=k.split(marker)
                out += [a+' across professional groups', 'Evaluates'+b]
            else: out.append(k)
        s['kcs']=out
    s['lo']=s['lo'].replace('young people..','young people.')
def norm(t):
    return ' '.join(t.replace('•','\n•').split()).replace(' • ', '; ').replace(':;', ':').replace(': •', ':').replace('problem- solving','problem-solving').replace('decision- making','decision-making').replace('families/ carers','families/carers')
def ts(s): return json.dumps(s, ensure_ascii=False)
def emit(data, var, lines):
    lines.append(f'export const {var}: SyllabusDomain[] = [')
    for s in data:
        n=s['n']
        lines.append('  {')
        lines.append(f'    number: {n},')
        lines.append(f'    name: {ts(NAMES[n])},')
        lines.append(f'    learningOutcome: {ts(norm(s["lo"]))},')
        lines.append('    keyCapabilities: [')
        for i,k in enumerate(s['kcs'],1):
            lines.append(f'      {{ kc: {i}, text: {ts(norm(k))} }},')
        lines.append('    ],')
        lines.append('  },')
    lines.append('];')
L=['// Generated from the RCPCH PDFs; do not retype. See scripts/README in the PR for how.','']
hdr = '''// Learning outcomes and key capabilities, copied from the RCPCH syllabus PDFs by script
// (text extraction, not retyping). The numbering KC1, KC2, ... follows the order in the PDF.
// Source: {src}
import type {{ SyllabusDomain }} from './types';

'''
core_lines=[hdr.format(src='Core Syllabus for Paediatric Training 2023 V2 (RCPCH)')]
emit(core,'CORE_SYLLABUS_2023_V2',core_lines)
open(sys.argv[1],'w').write('\n'.join(core_lines)+'\n')
spec_lines=[hdr.format(src='Generic syllabus for specialty training v3, February 2026 (RCPCH)')]
emit(spec,'GENERIC_SPECIALTY_SYLLABUS_V3',spec_lines)
open(sys.argv[2],'w').write('\n'.join(spec_lines)+'\n')
