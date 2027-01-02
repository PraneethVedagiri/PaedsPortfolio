// Builds made-up Kaizen-style forms with answer boxes, for a kind of form the app has no rules
// for: a Clinical Supervisor's Trainer Report. Laid out the way Kaizen shows a form: a panel of
// "Label: value" lines at the top, the title, then each question as a heading above a grey box
// holding the answer. Only invented names, places and text. Run: node scripts/make-boxed-pdf.ts
import { writeFileSync } from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

interface Form {
  file: string;
  panel: string[];
  title: string;
  fields: [string, string][];
}

const FORMS: Form[] = [
  {
    file: '2023_Progress+_Clinical_Supervisor_Trainer_Report_2026_11_14.pdf',
    panel: ['RCPCH Curriculum Access: Core', 'Progress+ Core grade in current training post: ST2', 'Location: Imaginary General Hospital'],
    title: "2023 Progress+ Clinical Supervisor's Trainer Report",
    fields: [
      ['Date of report', '14 NOV 2026'],
      ['Clinical supervisor', 'Dr Zebedee Quillon'],
      ['Overall progress in this post', 'Meeting expectations'],
      [
        'Areas of strength',
        'Made-up text: calm and organised on busy shifts, clear handovers, and good rapport with families. Takes on extra teaching for the medical students without being asked.',
      ],
      ['Areas for development', 'Made-up text: build confidence leading the ward round and escalating early when unsure about a deteriorating patient.'],
      ['Any concerns about progress?', 'No'],
      ['Curriculum key capabilities', 'DO1 CLO1 KC1 DO4 CLO4 KC2'],
    ],
  },
  {
    file: '2023_Progress+_Clinical_Supervisor_Trainer_Report_2027_02_20.pdf',
    panel: ['RCPCH Curriculum Access: Core', 'Progress+ Core grade in current training post: ST2', 'Location: Nowhereton Ward'],
    title: "2023 Progress+ Clinical Supervisor's Trainer Report",
    fields: [
      ['Date of report', '20 FEB 2027'],
      ['Clinical supervisor', 'Dr Ottoline Fenwhistle'],
      ['Overall progress in this post', 'Above expectations'],
      ['Areas of strength', 'Made-up text: thorough assessments in the emergency department and a thoughtful approach to safety netting with parents before discharge.'],
      ['Areas for development', 'Made-up text: complete a quality improvement project and present it at the departmental meeting before the end of the post.'],
      ['Any concerns about progress?', 'No'],
      ['Curriculum key capabilities', 'DO2 CLO2 KC1'],
    ],
  },
];

const roundedRect = (x: number, y: number, w: number, h: number, r: number) =>
  `M ${x + r} ${y} L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} L ${x + r} ${y + h} Q ${x} ${y + h} ${x} ${y + h - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;

for (const f of FORMS) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([595, 842]);
  const W = 515;
  const wrap = (text: string, size: number, width: number) => {
    const out: string[] = [];
    let cur = '';
    for (const w of text.split(' ')) {
      const next = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(next, size) > width) {
        out.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) out.push(cur);
    return out;
  };
  let y = 800;
  // The panel at the top: label and value both inside one pale blue box.
  const panelH = f.panel.length * 14 + 12;
  // drawSvgPath uses a top-left origin at (x, y): the path's y grows downwards.
  page.drawSvgPath(roundedRect(0, 0, W, panelH, 4), { x: 40, y: y + 8, color: rgb(0.9, 0.95, 1), borderColor: rgb(0.6, 0.75, 0.9), borderWidth: 0.8 });
  for (const l of f.panel) {
    y -= 14;
    page.drawText(l, { x: 48, y: y + 4, size: 9, font });
  }
  y -= 30;
  page.drawText(f.title, { x: 40, y, size: 15, font: bold, color: rgb(0.1, 0.3, 0.6) });
  y -= 18;
  page.drawText('Made-up introduction: complete this report at the end of each post.', { x: 40, y, size: 9, font });
  y -= 26;
  for (const [label, answer] of f.fields) {
    page.drawText(label, { x: 40, y, size: 9, font: bold, color: rgb(0.1, 0.3, 0.6) });
    y -= 8;
    const lines = wrap(answer, 9, W - 20);
    const h = lines.length * 12 + 10;
    page.drawSvgPath(roundedRect(0, 0, W, h, 3), { x: 40, y, color: rgb(0.95, 0.95, 0.95), borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.8 });
    let ly = y - 14;
    for (const l of lines) {
      page.drawText(l, { x: 50, y: ly, size: 9, font });
      ly -= 12;
    }
    y -= h + 18;
  }
  doc.setTitle('Made-up boxed form');
  writeFileSync(new URL(`../test-fixtures/${f.file}`, import.meta.url), await doc.save());
  console.log(`wrote test-fixtures/${f.file}`);
}
