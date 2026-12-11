// Clinical phrases that point to a key capability even when the syllabus wording does not
// appear in the write-up (spec: "blue call" and "A to E" point to resuscitation). Codes are
// canonical core codes. Extend freely: this is the place to teach the matcher shorthand.

export const SYNONYMS: { phrases: string[]; codes: string[] }[] = [
  {
    phrases: ['blue call', 'crash call', 'arrest call', 'cardiac arrest', 'respiratory arrest', 'resus', 'resuscitation', 'a to e', 'a-e', 'abcde', 'abcde assessment', 'peri-arrest', 'deteriorating', 'pews', 'sepsis six', 'anaphylaxis'],
    codes: ['DO4 CLO4 KC2', 'DO3 CLO3 KC2'],
  },
  { phrases: ['bls', 'als', 'apls', 'epals', 'nls', 'cpr', 'chest compressions', 'bag and mask', 'bag valve mask', 'defibrillation'], codes: ['DO3 CLO3 KC2'] },
  { phrases: ['cannula', 'cannulation', 'venflon', 'iv access'], codes: ['DO3 CLO3 KC3'] },
  { phrases: ['lumbar puncture', 'lp', 'csf'], codes: ['DO3 CLO3 KC3'] },
  { phrases: ['uvc', 'umbilical venous', 'umbilical line', 'uac'], codes: ['DO3 CLO3 KC3', 'DO3 CLO3 KC4'] },
  { phrases: ['intraosseous', 'io access', 'io needle'], codes: ['DO3 CLO3 KC3'] },
  { phrases: ['line position', 'line tip', 'x-ray for line'], codes: ['DO3 CLO3 KC4'] },
  { phrases: ['airway adjunct', 'guedel', 'oropharyngeal airway', 'nasopharyngeal airway', 'jaw thrust', 'head tilt', 'intubation'], codes: ['DO3 CLO3 KC5'] },
  { phrases: ['neonatal airway', 'newborn life support', 'laryngeal mask', 'i-gel', 'supraglottic', 'inflation breaths'], codes: ['DO3 CLO3 KC6'] },
  { phrases: ['adrenaline autoinjector', 'epipen', 'jext', 'emergency action plan'], codes: ['DO4 CLO4 KC5'] },
  { phrases: ['handover', 'board round', 'ward round', 'mdt', 'multidisciplinary', 'nurse in charge', 'team brief', 'huddle'], codes: ['DO6 CLO6 KC1', 'DO2 CLO2 KC3'] },
  { phrases: ['led the team', 'leading the team', 'delegated', 'prioritised', 'staffing', 'busy shift', 'bed pressures'], codes: ['DO6 CLO6 KC2'] },
  { phrases: ['prescribing error', 'drug error', 'medication error', 'gentamicin', 'drug chart', 'bnfc', 'dose calculation', 'prescription'], codes: ['DO7 CLO7 KC3'] },
  { phrases: ['datix', 'incident report', 'near miss', 'never event', 'root cause'], codes: ['DO7 CLO7 KC5'] },
  { phrases: ['duty of candour', 'apologised', 'open disclosure'], codes: ['DO7 CLO7 KC6'] },
  { phrases: ['blood transfusion', 'blood product', 'group and save', 'crossmatch'], codes: ['DO7 CLO7 KC4'] },
  { phrases: ['self-harm', 'overdose', 'absconded', 'risk assessment'], codes: ['DO7 CLO7 KC7'] },
  { phrases: ['audit', 'quality improvement', 'qi project', 'pdsa', 're-audit'], codes: ['DO8 CLO8 KC2', 'DO8 CLO8 KC1'] },
  { phrases: ['governance meeting', 'm&m', 'morbidity and mortality', 'clinical governance'], codes: ['DO8 CLO8 KC3'] },
  { phrases: ['bruise', 'bruising', 'non-accidental', 'nai', 'safeguarding', 'child protection', 'social care', 'mash'], codes: ['DO9 CLO9 KC1', 'DO9 CLO9 KC2'] },
  { phrases: ['skeletal survey', 'clotting screen', 'ct head'], codes: ['DO9 CLO9 KC3'] },
  { phrases: ['body map', 'body chart'], codes: ['DO9 CLO9 KC4'] },
  { phrases: ['strategy meeting', 'case conference', 'police statement'], codes: ['DO9 CLO9 KC5'] },
  { phrases: ['looked after', 'foster', 'parental responsibility'], codes: ['DO9 CLO9 KC7'] },
  { phrases: ['sexual abuse', 'csa', 'sarc'], codes: ['DO9 CLO9 KC9', 'DO9 CLO9 KC8'] },
  { phrases: ['teaching', 'taught', 'simulation session', 'presentation to', 'medical students', 'tutorial'], codes: ['DO10 CLO10 KC1'] },
  { phrases: ['feedback form', 'teaching feedback'], codes: ['DO10 CLO10 KC3'] },
  { phrases: ['journal club', 'literature review', 'critical appraisal', 'systematic review'], codes: ['DO11 CLO11 KC1', 'DO11 CLO11 KC3'] },
  { phrases: ['gcp', 'good clinical practice'], codes: ['DO11 CLO11 KC6'] },
  { phrases: ['health promotion', 'healthy eating', 'obesity', 'smoking cessation', 'immunisation', 'vaccination', 'safe sleep'], codes: ['DO5 CLO5 KC1'] },
  { phrases: ['interpreter', 'language line', 'translated'], codes: ['DO5 CLO5 KC5', 'DO2 CLO2 KC4'] },
  { phrases: ['deprivation', 'poverty', 'inequality', 'inequalities', 'housing'], codes: ['DO5 CLO5 KC2', 'DO5 CLO5 KC3'] },
  { phrases: ['breaking bad news', 'difficult conversation', 'angry parent', 'complaint', 'anxious parent'], codes: ['DO2 CLO2 KC5'] },
  { phrases: ['uncertain diagnosis', 'differential diagnoses', 'safety net', 'safety-net'], codes: ['DO2 CLO2 KC6'] },
  { phrases: ['discharge letter', 'clinic letter', 'documentation'], codes: ['DO2 CLO2 KC2'] },
  { phrases: ['consent', 'gillick', 'fraser', 'confidentiality', 'capacity'], codes: ['DO1 CLO1 KC5', 'DO1 CLO1 KC4'] },
  { phrases: ['reflection on my limits', 'escalated to the registrar', 'escalated to consultant', 'asked for help', 'sought senior'], codes: ['DO1 CLO1 KC3', 'DO4 CLO4 KC6'] },
  { phrases: ['gp', 'primary care', 'health visitor', 'community nurse'], codes: ['DO4 CLO4 KC6'] },
  { phrases: ['developmental assessment', 'growth chart', 'centile', 'mental state', 'heeadss', 'headss'], codes: ['DO4 CLO4 KC1'] },
];

/** Kaizen "Clinical problem" and "Clinical setting" values that hint at a capability. */
export const KAIZEN_HINTS: { re: RegExp; codes: string[] }[] = [
  { re: /airway|breathing|resus|emergency|collapse/i, codes: ['DO4 CLO4 KC2', 'DO3 CLO3 KC2'] },
  { re: /safeguard|child protection/i, codes: ['DO9 CLO9 KC1'] },
  { re: /neonat|newborn|NICU|SCBU/i, codes: ['DO3 CLO3 KC6'] },
  { re: /mental health|CAMHS/i, codes: ['DO4 CLO4 KC4'] },
];
