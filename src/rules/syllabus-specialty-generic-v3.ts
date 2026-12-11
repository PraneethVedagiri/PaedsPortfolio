// Learning outcomes and key capabilities, copied from the RCPCH syllabus PDFs by script
// (text extraction, not retyping). The numbering KC1, KC2, ... follows the order in the PDF.
// Source: Generic syllabus for specialty training v3, February 2026 (RCPCH)
import type { SyllabusDomain } from './types';


export const GENERIC_SPECIALTY_SYLLABUS_V3: SyllabusDomain[] = [
  {
    number: 1,
    name: "Professional values and behaviours",
    learningOutcome: "Acts as a role model by taking a self-regulatory approach in ensuring professional values and behaviours, demonstrating the qualities required by a paediatrician undertaking independent practice.",
    keyCapabilities: [
      { kc: 1, text: "Demonstrates leadership in the management of relationships where religious or cultural beliefs may cause conflict between children, young people and families and healthcare professionals." },
      { kc: 2, text: "Acts as a role model to colleagues by demonstrating a flexible, holistic, reflective, evidence-based approach to practice." },
      { kc: 3, text: "Practises independently in a safe manner." },
    ],
  },
  {
    number: 2,
    name: "Communication",
    learningOutcome: "Applies communication skills in a range of contexts, for example, in multi-disciplinary teams (MDTs), with children, young people, families/carers, external agencies and other professionals, across a range of media, including legal and child protection reports.",
    keyCapabilities: [
      { kc: 1, text: "Effectively communicates with the multi-disciplinary team (MDT), children, young people and their families, where there is a range of differential diagnoses and management is uncertain." },
      { kc: 2, text: "Models and teaches effective active listening skills in consultation with children and young people." },
      { kc: 3, text: "Demonstrates to others how to manage an effective consultation, including communicating a diagnosis and prognosis effectively to children, young people and their families." },
      { kc: 4, text: "Leads MDT in a range of situations with children, young people and their families, including challenging circumstances." },
      { kc: 5, text: "Demonstrates effective communication with external agencies, including authoring legal documents and child protection reports." },
    ],
  },
  {
    number: 3,
    name: "Clinical procedures",
    learningOutcome: "Capable in the full range of clinical skills relevant within GENERAL PAEDIATRICS/ SUB SPECIALITY, including appropriately co-ordinating the skills of other health professionals, when required.",
    keyCapabilities: [
      { kc: 1, text: "Teaches, supervises and assesses junior staff undertaking clinical procedures." },
      { kc: 2, text: "Manages and co-ordinates the response to an emergency situation." },
      { kc: 3, text: "Where defined in the GENERAL PAEDIATRICS/ SUB SPECIALITY syllabus, performs the procedures relevant to that syllabus." },
      { kc: 4, text: "Demonstrates capability in taking consent for genetic and genomic testing applicable to GENERAL PAEDIATRICS / SUB SPECIALITY and discusses the results with children, young people and their families." },
    ],
  },
  {
    number: 4,
    name: "Patient management",
    learningOutcome: "Considers the full range of differential diagnosis, treatment and management options available, including new and innovative therapies, relevant within <GENERAL PAEDIATRIC/SUB-SPECIALITY>; anticipating the need for transition from paediatric services and planning accordingly.",
    keyCapabilities: [
      { kc: 1, text: "Assesses the evidence base for treatment and assessment strategies, their limitations and when to act outside them with appropriate advice." },
      { kc: 2, text: "Demonstrates leadership in encouraging children and young people to participate in their individual care, using external resources appropriately." },
      { kc: 3, text: "Supervises junior staff and supports colleagues in the assessment and management of cases which are complex or nuanced." },
      { kc: 4, text: "Anticipates the need for transition to another service, or works jointly alongside another service, to care for the baby, child or young person." },
    ],
  },
  {
    number: 5,
    name: "Health promotion and illness prevention",
    learningOutcome: "Works with the wider healthcare community promoting wellbeing, physical and mental health to improve the health of babies, children and young people.",
    keyCapabilities: [
      { kc: 1, text: "Understand the impact of wider economic, cultural and social factors which impact on mental and physical health at a population level." },
      { kc: 2, text: "Demonstrates leadership and understanding of the systems that enable clinicians to analyse data relating to the patients under their care." },
      { kc: 3, text: "Utilises local, national and international health information in order to advocate for systems and policies which promote health and reduce inequalities." },
      { kc: 4, text: "Understands contextual barriers to accessing healthcare and adapts practice to reduce these." },
      { kc: 5, text: "Demonstrates leadership in health promotion by undertaking educational and/or quality improvement activity in this area across professional groups" },
      { kc: 6, text: "Evaluates the way that patients and families use the health system and adapts their practice to encourage self-management and early engagement." },
      { kc: 7, text: "Shows involvement in the process of anticipation, prevention, preparation, detection, response (contain, delay, and mitigate), communication, research and control of an epidemic in order that the population health impacts are minimised." },
    ],
  },
  {
    number: 6,
    name: "Leadership and team working",
    learningOutcome: "Leads in multi-disciplinary teams (MDTs) promoting an open culture of learning and accountability by challenging and inspiring colleagues, supporting the development of leadership qualities and critical decision-making skills.",
    keyCapabilities: [
      { kc: 1, text: "Takes an active role in promoting the optimum use of healthcare resources." },
      { kc: 2, text: "Works closely with all professional groups involved in creating a comprehensive care pathway." },
      { kc: 3, text: "Addresses challenging behaviour within the team and retains leadership qualities in situations of stress and conflict." },
      { kc: 4, text: "Engages effectively with stakeholders such as children, young people, families, charities and other healthcare organisations to create and/or sustain a family centred service." },
      { kc: 5, text: "Works with non-clinical and managerial colleagues to promote an effective paediatric service which meets the needs of children, young people and their families." },
      { kc: 6, text: "Retains leadership qualities in situations of stress and conflict." },
    ],
  },
  {
    number: 7,
    name: "Patient safety, including safe prescribing",
    learningOutcome: "Takes responsibility for investigating, reporting, resolving and evaluating risk/hazard incidents within different paediatric healthcare settings, including communication with affected children or young people and their families/carers.",
    keyCapabilities: [
      { kc: 1, text: "Advises children, young people and their families about the importance of concordance and about the actions of medications, including their side effects." },
      { kc: 2, text: "Takes account of risks to themselves and others within the clinical environment, including those related to personal interactions and biohazards." },
      { kc: 3, text: "Participates in investigating, reporting and resolving serious incidents, including through communication with children, young people and their families." },
    ],
  },
  {
    number: 8,
    name: "Quality improvement",
    learningOutcome: "Independently applies knowledge of quality improvement (QI) processes by initiating, planning and undertaking projects and audits to improve clinical effectiveness, patient safety and patient experience.",
    keyCapabilities: [
      { kc: 1, text: "Responds appropriately to health service targets and participates in the development of clinical services." },
      { kc: 2, text: "Employs the principle of evaluation, audit, research and development to improve healthcare, including children and young people’s experiences." },
      { kc: 3, text: "Applies understanding of national and local regulatory bodies, particularly those involved in standards of professional behaviour, clinical practice and education, training and assessment." },
    ],
  },
  {
    number: 9,
    name: "Safeguarding vulnerable children",
    learningOutcome: "Independently leads the process of safeguarding for babies, children and young people, including assessment, investigations and reporting.",
    keyCapabilities: [
      { kc: 1, text: "Applies knowledge of the impact of adverse childhood experiences in working with vulnerable babies, children and young people, including those with complex needs, across a variety of clinical settings." },
      { kc: 2, text: "Applies knowledge of the role of the paediatrician as it relates to those of other agencies in the management of babies, children and young people in need of protection." },
      { kc: 3, text: "Following sudden unexpected death in babies and children (SUDIC), applies local procedures, including involvement of a rapid response team when appropriate and recognises the urgency when abuse is suspected." },
      { kc: 4, text: "Instigates appropriate medical investigations, initiating and contributing to multi-agency involvement in all forms of abuse." },
      { kc: 5, text: "Compiles and writes a range of reports required for safeguarding work, including police statements, medical reports for social services and court reports." },
    ],
  },
  {
    number: 10,
    name: "Education and training",
    learningOutcome: "Demonstrates the required knowledge, skills and attitudes to provide appropriate teaching, learning opportunities, supervision, assessment and mentorship in the paediatric healthcare setting.",
    keyCapabilities: [
      { kc: 1, text: "Evaluates teaching practice in a range of contexts using a variety of methods." },
      { kc: 2, text: "Effectively uses supervised learning events (SLEs) on colleagues to develop and facilitate their learning." },
      { kc: 3, text: "Facilitates children, young people and their families’ understanding of their condition(s)." },
    ],
  },
  {
    number: 11,
    name: "Research and scholarship",
    learningOutcome: "Demonstrates the independent development and revision of guidelines and policies, ensuring these are centred on current clinical research and evidence- based healthcare, to improve babies, children and young people’s health and paediatrics service delivery.",
    keyCapabilities: [
      { kc: 1, text: "Undertakes research and/or practises evidence-based medicine with an evaluation of the strengths and limitations." },
      { kc: 2, text: "Leads the development and revision of guidelines and procedures to improve service delivery." },
      { kc: 3, text: "Explains the purpose of research trials to children, young people and their families and identifies potentially eligible patients." },
      { kc: 4, text: "Evaluates and presents their own or other’s research findings to clinical or wider audiences." },
    ],
  },
];
