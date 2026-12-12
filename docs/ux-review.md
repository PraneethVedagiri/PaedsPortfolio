# UX review (PP-36)

Written by the `ui-ux-designer` agent (`.claude/agents/ui-ux-designer.md`), walking the built app with Playwright at
390px and 1280px: first run, Set up, importing the sample Kaizen PDF, adding and editing entries, Dashboard,
Capabilities and Settings. Each item notes the card it was implemented under, or why it was left out.

## P1 (fix now)

1. **Edit and Delete disappear in a narrow window.** A CSS rule hid table column 4 below 640px, which is the
   actions column on Entries and "Why" on the Dashboard. Rule removed. *PP-37*
2. **Phone layouts** (stacked table cards, bottom tab bar): deferred, as the app is a desktop web app for now.
3. **The PDF drop zone and Restore backup cannot be reached with a keyboard.** The file inputs were `hidden`. Now
   visually hidden but focusable, with a focus ring on the drop zone and button. *PP-38*
4. **Changing tab mid-task silently loses an import review or an unsaved entry.** Now the app asks before leaving,
   and the browser warns before closing the tab. *PP-39*
5. **The Dashboard doesn't say what to do next.** Added a "Next steps" list under the tiles (Missing, then Behind,
   then Can't tell). The tiles jump to the list. "Not needed this grade" rows fold away at the end of each group.
   *PP-40*

## P2 (next)

6. **Set up shows red errors before anything is typed, and Save is greyed out with no reason.** Save is now always
   enabled. Pressing it with gaps shows a "There is a problem" summary that links to each field (NHS pattern).
   Same for the entry form. *PP-41*
7. **First run lands on a long tab bar with a "start in Set up" note that is not a link.** First run now shows a
   single welcome Set up page with no tabs, then the Dashboard. *PP-42*
8. **The import review says "2 still need checking" but not which.** Each pending entry now says what it needs, and
   the counter is a "Go to next" button. *PP-43*
9. **After importing, the user is left on an empty Import screen.** Now goes to the Dashboard with a banner. *PP-43*
10. **Suggestions say "Add some text" when text has been typed but not checked.** Now says to choose Redact or Not
    identifying first. *PP-44*
11. **Deleting an entry uses a native confirm and can't be undone.** Now deletes with a 10 second Undo. *PP-44*
12. **The privacy check missed "Royal Hospital".** Left for the privacy-check owner (feature thread), as it changes
    the guard, not the UI.

## P3 (nice to have)

13. **The entry form is very long on phones.** The 11 domain lists now sit inside one "Choose from all
    capabilities" section. *PP-44*
14. **Settings puts Delete all between routine actions.** Moved to a "Danger zone" at the bottom, with a prompt to
    back up first. *PP-42*
15. **Links aren't themed, some controls lack a focus ring, and chips are small.** Links use the accent colour,
    every control gets a focus ring, and chips are 36px high. *PP-38*
16. **The Missing tile is red when it shows 0.** Colour now shows only above 0. *PP-40*
17. **No backup reminder.** The Dashboard shows when the last backup was, if it was never or over 30 days ago.
    *PP-42*

## Navigation model (adopted)

- Tabs: **Dashboard · Import · Entries · Capabilities · Settings**. "Set up" becomes the first section of Settings,
  "Your training".
- First run: a single welcome Set up page, then the Dashboard with an empty state offering **Import your Kaizen
  PDF** or **Add an entry by hand**.
- Main loop: Dashboard → Next steps → Import or add by hand → back to Dashboard with a confirmation.

## Visual design pass (PP-45 to PP-50)

A second run of the agent, focused on look and feel ("bland and unintuitive"), led to these changes:

- **PP-45 Tokens and brand.** New teal brand colour, status colours with tinted backgrounds (AA contrast in light and
  dark), shadows, radii and a type scale. Inline SVG icons (`src/ui/Icon.tsx`), with nothing loaded from other sites.
- **PP-46 Header.** A brand bar with a logo and a context pill (grade, ARCP date, days left), plus tabs with icons.
- **PP-47 Dashboard.** A summary card with a progress ring, a one-line headline, a stacked status bar with clickable
  legend, and an ARCP countdown. Next steps become action rows, requirement groups become cards with progress bars,
  and status pills get icons. The "About these numbers" note moves to the bottom. Before any evidence is added, the
  screen shows only a start card, with no alarming counts.
- **PP-48 Capabilities.** A domain overview grid with bars. Domains are collapsed by default, and the pink error rows
  are gone. "Add evidence" and "Import PDF" buttons mean the screen is no longer a dead end.
- **PP-49 Import, Entries, Set up.** A step indicator and a large dropzone on Import. Entry type tags, code chips and
  icon buttons on Entries. Set up is grouped into "Your grade" and "ARCP dates", with rare options under "More
  options".
- **PP-50 Settings and flow gaps.** Settings is split into cards. Restore now asks before replacing everything, and an
  entry added from the Dashboard returns you there with a confirmation. Printing opens every collapsed section.
