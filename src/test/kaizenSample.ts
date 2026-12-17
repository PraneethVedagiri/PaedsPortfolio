// A made-up Kaizen report, laid out like the entries described in the build spec.
// Every name, place and case detail here is invented. Never paste real portfolio text here.

export const SAMPLE_NAMES = {
  trainee: 'Zebedee Quillon',
  assessor: 'Ottoline Fenwhistle',
  location: 'Imaginary General Hospital, Nowhereton',
};

export const SAMPLE_PAGES: string[][] = [
  [
    'All ePortfolio Report',
    'Generated on: 10 DEC, 2026',
    'RCPCH Curriculum Access: RCPCH Progress+ Core curriculum',
    'Progress+ Core grade in current training post: ST2',
    `Location: ${SAMPLE_NAMES.location}`,
    'CBD (Case Based Discussion) assessment',
    'Brief clinical summary of the case',
    'Infant with bronchiolitis needing high flow. Discussed with Dr Fenwhistle on the ward.',
    'Clinical setting: Ward',
    'Clinical Problem: Airway or breathing',
    'Please record your initial reflections on this event here:',
    'I learnt to reassess after each intervention.',
    'Are you intending to link to key capabilities from more than two domains? No',
    'Please select your domain(s)',
    '2023 RCPCH Progress+ Curriculum Core Level Learning outcomes',
    'Conducts a clinical assessment of babies, children and young people (DO4 CLO4)',
    'Now select key capabilities',
    '2023 Progress+ Core Level Domain 04 Key Capabilities',
    'Key Capability 2: Recognises the potential life-threatening events (DO4 CLO4 KC2), Key Capability 3: Recognises and manages a range of common childhood presentations (DO4 CLO4 KC3)',
    `Section filled in by: ${SAMPLE_NAMES.assessor}`,
    'FILLED IN ON: 8 JUN, 2026',
    'Areas of strength and suggestions for development: Comments',
    'Clear structured assessment.',
    'Agreed Learning Objectives',
    'Read the bronchiolitis guideline.',
    'Are there any significant concerns which should be discussed with the educational supervisor? No',
    "Assessor's position: Consultant",
  ],
  [
    '2023 Progress+ Directly Observed Procedural Skills',
    'Event occured on: 12/07/2026',
    'Created on: 12/07/2026',
    'Lumbar puncture in a febrile neonate on the neonatal unit.',
    'About',
    `Full Name: ${SAMPLE_NAMES.trainee}`,
    'GMC Number: 0000000',
    `Section filled in by: ${SAMPLE_NAMES.assessor}`,
    'FILLED IN ON: 13 JUL, 2026',
    'Is this DOPS for a mandatory or optional procedure: Mandatory',
    'Mandatory DOPS: Lumbar puncture',
    'Initial reflections',
    'Positioning was key; second attempt successful.',
    'Key Capability 3.3: Undertakes key procedure of lumbar puncture (DO3 CLO3 KC3.3)',
    'Technical ability: Meets expectations',
    "Have you rated any section(s) as 'Needs improvement'? No",
    'DOPS capability indicator: Competent to perform unsupervised',
    'Time take to observe and feedback (in minutes): 20',
  ],
  [
    'Safeguarding Case Based Discussion',
    'Date occurred on: 03/09/2026',
    'Please insert a brief summary of the case and the reasons why safeguarding concerns were raised.',
    "Bruise on a non-mobile infant. Mum's partner J brought the baby in. Seen with Ottoline.",
    'Category of abuse: Physical',
    'Please record your initial reflections on this event here:',
    'Followed the bruising protocol and discussed with the named doctor.',
    'Key Capability 1: Recognises and acts upon safeguarding concerns (DO9 CLO9 KC1)',
    'Are there any significant concerns which should be discussed with the educational supervisor? Yes',
    'LEADER Case Based Discussion',
    'Date occurred on: 05/10/2026',
    'Full reflections on case/ event',
    'Led the morning handover.',
    'Key Capability 2: Develops leadership (DO6 CLO6 KC2)',
    'Mystery Feedback',
    'Something unknown here.',
  ],
];

/** A made-up single-form Mini-CEX export, as Kaizen downloads one form at a time. The
 * "Areas to consider" heading starts page 2, which used to split the entry in two. */
export const SAMPLE_MINI_CEX_FILE = '2023_Progress+_Mini-CEX_-_Mini_Clinical_Evaluation_Exercise_2026_12_16.pdf';
export const SAMPLE_MINI_CEX_PAGES: string[][] = [
  [
    '2023 Progress+ Mini-CEX - Mini Clinical Evaluation Exercise',
    'Event occurred on: 04/02/2026',
    'Brief clinical summary of the case',
    'Attended a delivery for a term baby, born in good condition. Reviewed with Dr Fenwhistle.',
    'Key Capability 1: Undertakes resuscitation (DO3 CLO3 KC1)',
    `Section filled in by: ${SAMPLE_NAMES.assessor}`,
    'FILLED IN ON: 6 FEB, 2026',
  ],
  [
    'Areas to consider for discussion and feedback',
    'Good structured approach to the newborn check.',
    "Assessor's position: Consultant",
  ],
];
