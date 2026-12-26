// Which key capabilities each RCPCH Illustration reflects.
//
// RCPCH lists its Illustrations (example cases) per learning outcome, not per key capability.
// This map was made by an AI review that read only the RCPCH syllabus text: each Illustration
// in src/rules/syllabus-illustrations.ts against the key capability wording in the same
// domain. No trainee entry, upload or portfolio data was read, and nothing here runs at use time.
//
// Shape: domain number -> one entry per Illustration, in the same order as the Illustrations.
// Each entry lists the KC numbers it reflects, the closest first. An empty list means the
// example speaks to the learning outcome as a whole rather than to any one capability.
// When the syllabus or its Illustrations change, review this map again (a test checks the shape).

/** Core Syllabus for Paediatric Training 2023 V2: Illustration -> KCs. */
export const CORE_ILLUSTRATION_KCS: Record<number, number[][]> = {
  1: [
    [5], // testicular torsion: consent with a step-parent
    [4, 5], // self-harm: capacity to decide on admission, confidentiality
    [2], // inoperable brain tumour: empathy and practical support
    [1, 5], // unaccompanied 13-year-old: professional duty, consent without a parent
    [1], // sources of difficulty, boundaries
    [3], // self-awareness and CPD
  ],
  2: [
    [6], // bruising and pallor: explaining concerns before a diagnosis
    [5, 1], // MMR refusal: eliciting concerns
    [4, 2], // interpreter for sepsis consent
    [6, 5], // abdominal mass: uncertainty, questions about cancer
    [2, 1], // telephone diabetes clinic with young person and parent
    [4], // translated information leaflets
    [5, 3, 4], // non-verbal autism: working with the foster carer to calm him
    [5, 1], // family wanting antibiotics
    [6, 2], // differential diagnosis, explaining test results
    [4], // HEEADSSS: name, pronouns, gender identity
    [5], // eco-distress and anxiety
  ],
  3: [
    [1], // newborn examination finds a murmur
    [2, 5, 3], // status epilepticus: APLS, airway adjuncts, IV access
    [3], // peripheral cannula
    [3], // lumbar puncture
    [3, 4], // umbilical lines and confirming their position
    [6, 2], // newborn resuscitation: airway opening, inflation breaths
    [1], // developmental assessment and genetic screen
    [3], // in-out catheter urine sample
    [1], // floppy baby assessment
  ],
  4: [
    [3, 1], // jaundiced baby: dehydration and feeding assessment
    [1, 3], // headaches and bullying
    [2, 1], // semiconscious 17-year-old
    [1, 7], // Down syndrome and poor growth
    [1], // biopsychosocial history in PAU
    [2], // raised early warning scores
    [7], // young person taking part in their own care
    [3, 1], // somatic symptoms in adolescence
    [3], // gastroenteritis: fluids and electrolytes
    [], // advising a foundation doctor on a liver test
    [6], // abdominal mass: senior and tertiary advice
    [4], // undernutrition with other professionals
    [3], // chronic constipation referred by the GP
    [2, 6], // congenital adrenal hyperplasia: resuscitation, specialist advice
    [2, 6], // DKA with cerebral oedema
    [3, 7], // neonatal hypoglycaemia, mother's feeding choice
    [1, 4], // leg pain and hypermobility (physio referral); Noonan syndrome follow-up
    [1], // ADHD rating scale
  ],
  5: [
    [3, 2], // iron deficiency: social and financial context
    [3], // dental caries: access to dental services
    [1, 3], // no immunisations
    [5, 4], // refugee child: trauma-informed approach
    [3], // ADHD and high BMI
    [1], // self-harm and bullying: online safety advice
    [4], // trust as a health-promoting organisation
    [1], // sexual health and contraception advice
    [1], // healthy eating advice
    [1], // sleep advice
    [2, 4], // asthma, air pollution and housing
  ],
  6: [
    [1, 3], // preparing parents for an MDT meeting
    [1, 2], // organising a discharge planning meeting
    [1], // working with CAMHS
    [2], // leadership roles in each post
    [3, 1], // ward rounds and handover, inclusive team
    [1], // working with the diabetes team
    [2], // preparing for middle grade
    [2], // satellite clinic during staff sickness
  ],
  7: [
    [3, 5], // root cause analysis of a medication error
    [3, 6, 5, 1], // paracetamol overdose error
    [3, 5, 6], // amoxicillin near miss in penicillin allergy
    [6, 2, 5], // wrong expressed breast milk
    [7], // substance misuse
    [3], // pharmacogenomics in epilepsy
  ],
  8: [
    [2], // delayed discharges QI project
    [2, 3], // night blood tests QI, presented at governance
    [2], // polystyrene cups QI
    [1, 2], // complaint leads to an audit
    [1, 2], // ED waiting times audit
    [3], // Datix and morbidity meeting
    [3], // shadowing unit lead and Chief Nurse
  ],
  9: [
    [1, 6], // unborn child: cannabis and domestic abuse
    [1, 2], // femoral fracture in cerebral palsy
    [1], // frequent attendances, not brought
    [2], // bruising in a two-week-old: signs and mimics
    [6, 5], // balcony fall, strategy meeting
    [2, 6], // physical chastisement, beliefs and emotional impact
    [6, 1], // stab wound, adverse childhood experiences, exploitation
    [2], // urinary symptoms and possible sexual abuse
    [2, 7], // child protection medical: consent, court orders
    [5], // medical report for court
    [], // shadowing safeguarding professionals
    [1, 2], // young person brought in after a drugs raid
    [1], // children home alone
    [7], // unaccompanied asylum seeker, looked-after child medical
  ],
  10: [
    [], // careers conversation with a consultant
    [3, 1], // seminar evaluations
    [1, 2], // adopting a speaker's methods
    [1], // teaching an FY2 lumbar puncture
    [4], // giving feedback on departmental teaching
    [], // MSF results and personal development plan
    [1], // explaining infant crying to a parent
    [1, 2], // asthma teaching adapted for a 14-year-old
    [1, 3], // climate change teaching with feedback
  ],
  11: [
    [1], // finding and appraising an article
    [1], // critiquing qualitative and quantitative research
    [6, 3], // ethical approval for a research project
    [3, 2], // presenting evidence at teaching
    [4], // governance before changing practice
    [6], // Good Medical Practice in study design
    [5], // reflection leads to looking at the evidence
    [1], // narrative and systematic reviews, meta-analysis
    [4, 2], // evidence and patient preference in medication choice
    [1], // p-values and confidence intervals
  ],
};

/** Progress+ Generic syllabus, specialty level training v3: Illustration -> KCs. */
export const SPECIALTY_ILLUSTRATION_KCS: Record<number, number[][]> = {
  1: [
    [2], // overdose and pregnancy, reflection
    [3], // young person brought in by police, consent and safeguarding
    [2], // obesity noticed in a constipation clinic
    [3], // unsafe night shift workload, escalation
    [3], // running a clinic and letters
    [2], // advising community nurses on death plans
    [3], // advising a GP after sexual assault
  ],
  2: [
    [1], // chronic fatigue: uncertainty about further tests
    [2], // listening to a family about an end of life plan
    [3], // coeliac diagnosis with a medical student present
    [4], // chairing an MDT video consultation
    [5], // child protection report and conference
    [3], // new type 1 diabetes: diagnosis and prognosis
    [5], // handover to the retrieval service
    [], // affirming a trans young person's name and pronouns
  ],
  3: [
    [4], // consent for genetic bloods (Turner syndrome)
    [1], // supervising an ST1 lumbar puncture
    [2], // leading a life-threatening asthma resuscitation
    [3], // cranial ultrasound
    [3], // airway management in theatre
    [4], // genomic testing and discussing results
  ],
  4: [
    [1], // dexamethasone instead of prednisolone
    [2], // learning to self-inject insulin
    [3], // teaching an ST1 about a trans young person's care
    [4, 2], // transition to adult epilepsy services
    [4], // referral to physiotherapy and cerebral palsy clinic
    [], // recognising possible genetic diagnoses
  ],
  5: [
    [5], // mental health signposting leaflet, QI forum
    [6, 4], // remote consultation evaluation, digital poverty
    [2], // British Paediatric Surveillance Unit
    [5], // health promotion admission proforma
    [7], // pandemic management
    [6], // asthma inhalers and the climate
    [1], // racism and transphobia as social determinants
    [1], // learning a new population's make-up
  ],
  6: [
    [1], // antibiotic prescribing audit
    [2], // rehabilitation MDT meeting
    [6], // aggressive parent
    [2, 4], // coordinating support for a child with sensory needs
    [1], // lower carbon inhalers
  ],
  7: [
    [3], // statement for a significant event
    [], // out-of-sync controlled drug repeat prescription
    [2], // personal protective equipment
    [], // prescribing an unfamiliar medication
    [], // switching liquid medicines to tablets
  ],
  8: [
    [2], // contaminated urine samples
    [2], // wheeze audit
    [3, 1], // safe shift working and rota rules
    [1, 2], // Facing the Future standards
    [1], // climate action QI group
  ],
  9: [
    [1], // asthma and neglect thresholds
    [2, 1], // young person with drugs brought by police
    [4, 2], // pregnant 15-year-old, multi-agency work
    [1], // interpreter offered instead of a relative
    [2], // FGM in the mother
    [5, 4], // medical report for a non-mobile child's bruise
    [4], // spiral fracture: skeletal survey and photography
    [2], // GP asks about an unexplained mark
  ],
  10: [
    [], // medical student and an angry parent
    [1], // workshop evaluations
    [], // mentoring a junior colleague
    [], // supporting an ANP's revision
    [1], // improving departmental teaching
    [2], // ward round assessment and a Mini-CEX for an ST1
    [1], // Teach the Teachers and PGCert
    [2], // CBD for an ST1
  ],
  11: [
    [1, 4], // research question on preschool wheeze, presented
    [1], // helping with a systematic review
    [2, 4], // writing a departmental guideline
    [3], // co-investigator in a reflux trial
    [3], // telling a family about an eligible trial
    [1], // BPSU surveillance study
    [2], // non-attendance policy update
  ],
};

/** The examples that reflect one capability, closest first, and the rest of the domain's. */
export function examplesForCapability(
  illustrations: string[],
  kcsByExample: number[][] | undefined,
  kc: number,
): { matched: string[]; others: string[] } {
  const ranked = illustrations
    .map((text, i) => ({ text, i, pos: kcsByExample?.[i]?.indexOf(kc) ?? -1 }))
    .filter((x) => x.pos >= 0)
    .sort((a, b) => a.pos - b.pos || a.i - b.i);
  const matched = ranked.map((x) => x.text);
  const set = new Set(matched);
  return { matched, others: illustrations.filter((t) => !set.has(t)) };
}
