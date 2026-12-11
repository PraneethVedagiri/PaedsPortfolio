# Paeds Portfolio

A personal web app for a UK paediatric trainee. It shows what is still missing from the
portfolio before the next ARCP, compared with the RCPCH Progress+ requirements for the
trainee's grade, and adjusted for time left and LTFT percentage.

## Privacy rule

Nothing leaves the device. There is no server, no analytics, no cloud AI and nothing is
loaded from other sites. Everything is stored in the browser (IndexedDB). The built site
carries a Content Security Policy that blocks requests to any other address. Never put
real portfolio content in this repository: tests use made-up fixture data only.

## What phase 1 does

- **Set up**: grade, start date, LTFT percentage and periods, time out of programme, last
  and next ARCP, CCT date. Shows which rulebook applies.
- **Entries**: add, edit and delete assessments, reports, courses and exams by hand,
  with their Kaizen key capability codes (tick boxes, or paste codes such as
  `DO4 CLO4 KC2, DO3 CLO3 KC3.3`; only the codes are kept). No free-text fields yet.
- **Dashboard**: each requirement with its status (Done, On track, Behind, Missing,
  Not needed this grade, Can't tell), count, reason and RCPCH source link; concerns
  flags at the top; Copy gap summary (codes and counts only); prints cleanly.
- **Capabilities**: the 11 domains with their learning outcomes and the 61 core key
  capabilities in RCPCH wording, with evidence counts; capabilities with none are
  highlighted. The four mandatory procedures are tracked as KC3.1 to KC3.4. At ST5 to ST7
  the generic specialty capabilities are listed too.
- **Settings**: download backup, restore backup, delete all data, rulebook sources.

- **Import PDF**: reads the Kaizen "All ePortfolio Report" PDF on the device with PDF.js.
  Names, GMC numbers and Location lines are dropped as it is read. A review screen shows
  every entry found, with unrecognised ones at the top. Before any free text is kept, the
  de-identification guard flags likely names, places, dates of birth, NHS numbers,
  postcodes and similar. Each alert must be redacted or marked "Not identifying".
  Safeguarding CbDs get a stricter check and always need reading. Re-importing a newer
  PDF skips entries already imported.

Not yet: the keyword matcher and the in-browser model (phase 5).

## Where things live

| What | File |
| --- | --- |
| RCPCH rules for 2026/27 (one file; edit this to update rules) | `src/rules/rulebook-2026-27.ts` |
| Status rules, pace and capability coverage | `src/domain/gapCheck.ts`, `src/domain/pace.ts` |
| Capability code reading (`KC2`, `KC3.3`) | `src/domain/capabilities.ts` |
| Learning outcome and key capability wording (generated from the RCPCH PDFs) | `src/rules/syllabus-*.ts`, `scripts/syllabus/` |
| Copy gap summary and its safety check | `src/domain/gapSummary.ts` |
| Kaizen PDF reading rules (edit this when Kaizen's layout changes) | `src/import/kaizenRules.ts` |
| De-identification guard and its word lists | `src/privacy/` |
| Made-up sample report used in tests | `src/test/kaizenSample.ts`, `test-fixtures/` (`node scripts/make-sample-pdf.ts`) |
| Storage (the only module that saves anything) | `src/storage/` |
| Screens | `src/ui/` |

Every number in the rulebook must be checked against the original RCPCH Assessment
table PDF before the app is used for a real ARCP. Rows marked Uncertain are shown as
such in the app.

## Running it

Needs Node.js 20 or later.

```sh
npm install
npm run dev      # local development server
npm test         # unit tests
npm run build    # static site in dist/
npm run preview  # serve the built site locally
```
