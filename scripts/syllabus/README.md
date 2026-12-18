# Regenerating the syllabus wording

`src/rules/syllabus-core-2023-v2.ts` and `src/rules/syllabus-specialty-generic-v3.ts` are
generated from the public RCPCH syllabus PDFs, so the wording matches Kaizen and is never
retyped. The PDFs themselves are not kept in the repository.

```sh
pdftotext -layout "Core Syllabus for Paediatric Training 2023 V2.pdf" core.txt
pdftotext -layout ProgressPlus-generic-syllabus-specialty-level-training-v3.pdf spec.txt
python3 scripts/syllabus/extract.py core.txt 'Curriculum Learning Outcome' > core.json
python3 scripts/syllabus/extract.py spec.txt 'Curriculum Learning Outcome' > spec.json
python3 scripts/syllabus/gen.py src/rules/syllabus-core-2023-v2.ts src/rules/syllabus-specialty-generic-v3.ts core.json spec.json
```

Check the counts afterwards (`npm test` does): core 5, 6, 6, 7, 5, 3, 7, 3, 9, 4, 6 (61);
specialty 3, 5, 4, 4, 7, 6, 3, 3, 5, 3, 4 (47). One specialty capability (domain 5)
has no full stop in the PDF, so `gen.py` splits it by hand.

## Illustrations (example cases)

`src/rules/syllabus-illustrations.ts` holds the RCPCH Illustrations for each learning outcome,
shown under "View examples" on the Capabilities screen.

```sh
python3 scripts/syllabus/illustrations.py core.txt > core-illustrations.json
python3 scripts/syllabus/illustrations.py spec.txt > spec-illustrations.json
python3 scripts/syllabus/gen_illustrations.py core-illustrations.json spec-illustrations.json > src/rules/syllabus-illustrations.ts
```

`src/rules/syllabus-illustration-map.ts` says which key capabilities each Illustration reflects,
so "View examples" shows only the cases that fit that capability. RCPCH does not give this
mapping, so it was made by an AI review of the RCPCH syllabus text alone (Illustrations against
the key capability wording); no trainee or portfolio data was used, and the app does not call
any AI. If the Illustrations change, review the map again: `npm test` fails when its shape no
longer matches.

Expected counts (`npm test` checks): core 6, 11, 9, 18, 11, 8, 6, 7, 14, 9, 10 (109);
specialty 7, 8, 6, 6, 8, 5, 5, 5, 8, 8, 7 (73).
