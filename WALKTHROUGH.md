# JimLogs — full walkthrough (v0.10.4)

A personal, iPhone-first workout log and progression tracker. It is a PWA written in plain TypeScript, local-first (all data lives in IndexedDB on the phone) and hosted on GitHub Pages.

- Repository: https://github.com/frimpongemanuele/logbook
- Live app: https://frimpongemanuele.github.io/logbook/
- Beta channel: https://frimpongemanuele.github.io/logbook/beta/

Personal training data is never stored in the public repo. Your backup file stays on your phone / iCloud.

---

## 1. How the project is built

| Part | What it is |
|---|---|
| `src/app.ts` | The whole UI: views, sheets, gestures, the action dispatcher (`data-a` attributes). |
| `src/domain.ts` | Pure logic: set types, progression `suggest()`, volume maths, rotation. |
| `src/db.ts` | IndexedDB wrapper (stores: exercises, programs, sessions, meta). |
| `src/data.ts` | Export: JSON backup, readable text, CSV (with exercise and session notes). |
| `src/importer.ts` | Import from Excel / CSV / text / images (OCR), builds sessions from logs. |
| `src/share.ts` | Share a program as a file/link. |
| `src/seed.ts` | The built-in exercise library (muscles, equipment, tracking type, unilateral flag). |
| `src/i18n.ts` | English and Italian dictionaries (a test checks the keys match). |
| `src/channel.ts` | Live vs Beta channel handling (separate databases: `logbook` and `logbook-beta`). |
| `web/` | HTML shell, `styles.css`, service worker `sw.js`, manifest, icons. |
| `scripts/build.mjs` | `beta` or `live` build: compiles TS and writes `beta/` or `public/`. |
| `scripts/make-icons.py` | Builds the app icons from your own logo mark. |
| `worker/` | Cloudflare Worker that sends Web Push rest alerts (optional). |
| `tests/` | Unit tests (`node --test`) and Playwright end-to-end suites. |
| `.github/workflows/pages.yml` | CI: type-check, run unit tests, deploy to GitHub Pages. |

**Two channels, one origin.** New features go to `/beta/` first, you test on the iPhone, then they are promoted to the live app. Each channel has its own database, so beta testing never touches real data.

**Release flow.** Edit → `tsc` → unit tests → Playwright suites → `node scripts/build.mjs beta` and `live` → commit → push → GitHub Actions deploys. If the deploy step fails with "No artifacts named github-pages" it is a transient GitHub problem; rerun the workflow.

---

## 2. Version history and what each step added

### Foundations (v0.5 – v0.8)
- **0.5.0** Cardio tracking, import from Excel/CSV/text/images, editable rest times, progress chart.
- **0.6.0** No status-bar blur, no zoom, swipe-to-delete, delete exercises.
- **0.7.0** AMRAP (8+), pyramid schemes, Italian set-type names, single-arm row.
- **0.8.0** Manage programs by swipe / long-press, delete programs, unilateral exercises in the library.
- **0.8.1** Stopped the iOS 26 top-edge blur; shows the plan when there is no history yet.

### Beta channel and polish (v0.9.x)
- **0.9.0** Beta channel at `/beta/`, guided tutorial, feedback form, program sharing.
- **0.9.1** Edit the plan mid-workout, workout notes, accent and colour-blind palettes, "Last time" fix.
- **0.9.2** Stopped delete buttons flashing during fast scrolling.
- **0.9.3** Treadmill speed and incline; remove an exercise from this workout only.
- **0.9.4** Rest-over alert (vibrate / beep / lock-screen notification) with settings; keypad no longer bounces.
- **0.9.5** Rename to **JimLogs** + new icon; full readable export including notes; ntfy lock-screen alerts without background audio; Web Audio beep; larger current exercise.
- **0.9.6** JimLogs push server: Cloudflare Worker with Web Push for lock-screen / Watch rest alerts.
- **0.9.7** Swipe-down to close sheets, smart RIR, remove sets by swipe or long-press, superset link marker, landscape layout, two new exercises (crossbody dumbbell fly, barbell wrist curl).
- **0.9.8 – 0.9.10** Your own logo as the app icon, drawn as a white plate inside a coloured frame so iOS's dark icon style cannot darken it.
- **0.9.11 – 0.9.13** Colour palette: orange (default) and blue kept, plus emerald, bordeaux, violet, white/mono.
- **0.9.14** Reverse-grip triceps pushdown.

### The 0.10 series
- **0.10.0** History trend arrows, landing page with overall progress chart, add-exercise prompt, review for exercises added mid-workout, delete from the order sheet, yellow accent, one-file backup.
- **0.10.1** Compact landing page with a name greeting; chain-link superset marker.
- **0.10.2** Programs moved out of the tab bar into More; program-age reminder; new workouts start from last time's weight and reps.
- **0.10.3** Program start date and planned length; collapsible Programs card; the exercise strip stays on the current exercise when you reopen a workout.
- **0.10.4** Collapsible, shorter lists of discarded workouts, deleted programs and deleted exercises.

---

## 3. Feature walkthrough

### 3.1 Landing page (Today)
- Header: avatar with your initial, a two-line greeting ("Good morning," then your name) and a gear that opens More. Tap the avatar or greeting to set your name; you can also set it under More → Profile.
- The greeting follows the time of day: morning, afternoon, evening.
- **Workout card:** the next day in your rotation (day x of y), exercise and set counts, **Start workout**, **Change day** and **Empty workout**.
- **Overall progress card:** one chart for your whole training, with a toggle:
  - *Strength* — an index built from the estimated strength of all your exercises.
  - *Volume* — weekly total volume.
  It shows the percentage change between the last weeks and the weeks before.
- **Last time:** collapsed by default; expand to see what you did per exercise last session (or the plan if there is no history).
- **Program reminder card** appears here when you have been on the same program longer than its planned length (see 3.9).

### 3.2 Tab bar
Today · History · Library · More. Programs lives under More (it is still one tap away) so the bar stays short.

### 3.3 Workout screen
- **Exercise strip** at the top: each chip shows name and set progress. Finished exercises turn green. Chips in a superset show a **chain-link icon with the superset letter** in the lower-right corner. The strip re-centres on the current exercise every time the workout view is shown, including after you leave and reopen the workout.
- **Big current exercise** with tags (equipment, rest time, increment, superset partner), notes, and the set rows.
- **Set rows:** weight, reps and RIR fields, a tick button, "Last" column with what you did before, and the plan target underneath.
- **Smart editing.** Changing the weight updates the following untouched sets; changing RIR does the same (only for sets you have not edited yourself).
- **Remove a set:** swipe the row or long-press it.
- **Add set / add warm-up** buttons, edit rest time, add notes.
- **Rest bar** at the bottom: countdown, ±30 s, skip, the next set preview and a Next exercise button. "Rest done" shows when time is up.
- **Landscape layout** is supported (iOS web apps cannot lock rotation, so the layout simply adapts).
- **Sheets** (keypad, menus, order list) close by dragging down on the handle or by tapping outside.

### 3.4 Starting from last time
When a workout is built, each set takes the **weight and reps you logged for that exercise last time** (matching set by set, extra sets reuse your last set). The one exception: if you edited the target weight in the plan after that session, the new plan weight wins. This keeps accepted progression suggestions working.

### 3.5 Adding and removing exercises mid-workout
- Adding an exercise that is not in the plan asks: **only this workout**, or **this workout and the future ones of this split day**.
- The order sheet (list icon) lets you reorder and **delete** exercises; deleting a planned one asks whether to remove it from the plan too, with undo.
- Exercises added on the fly still get a progression suggestion in the review.

### 3.6 Finishing a workout: review and suggestions
After Finish you get a summary and a **review tab** with a progression tip per exercise (increase weight, add reps, hold). You can accept or refuse each one. Accepting updates the plan for that exercise; a tip for an exercise that is not in the plan says so instead of failing.

### 3.7 History
- Each workout row shows date, duration and sets, plus a **trend arrow** instead of a raw kg total: green up when volume rose compared with the previous workout of the same day, red down when it fell, a dash when the same or when it is the first.
- Open a workout to edit sets, notes and date. Swipe to delete (discarded workouts can be restored from More).

### 3.8 Programs
Reached from More → Programs.
- Create, duplicate, activate, archive and delete programs; swipe or long-press rows for actions.
- Inside a program: days (reorderable), exercises per day, set schemes (straight, AMRAP 8+, pyramid, and others), target reps range, RIR, load, rest, optional exercises, superset groups A–D.
- Share a program as a file; import plans from Excel/CSV/text/images.
- **Duration section** (inside each program): a progress bar "Week 5 of 12 · since 3 Dec", a **start date** field and a **planned length** button.

### 3.9 Program reminder
- Each program has a **start date**: automatic (the date of your first logged workout on it) until you choose one, and a **planned length in weeks** (1–104).
- If a program has no length of its own, the default under More → Programs applies (Off, 8, 12 or 16 weeks).
- When the weeks on the program reach its length, Today shows a card with **Programs** and **Remind me later**; "later" hides it for 4 weeks.
- More → Programs card is collapsible and shows the active program with its week progress bar.

### 3.10 Library
Built-in exercises with muscle groups, equipment, tracking type (weight × reps, reps only, time/cardio with speed and incline) and a unilateral flag. You can add your own, archive and restore them. Added during this project: crossbody dumbbell fly, barbell wrist curl, reverse-grip triceps pushdown.

### 3.11 More
- Backup card (last backup date, **Back up now**), shown highlighted when a backup is due.
- Programs card (collapsible) with the reminder default.
- Import, Help (send feedback, show tutorial).
- Language (English / Italian), accent colour, colour-blind safe palette.
- Profile (your name) and rest-alert settings.
- **Discarded workouts, Deleted programs, Deleted exercises:** each is a collapsed card with a count. Opening one shows the latest 5; "Show all (n)" reveals the rest. Restore or delete forever from there.
- Storage status and version number.

### 3.12 Themes and colours
Dark and light follow the system or can be forced. Accent options: orange (default), blue, emerald, bordeaux, violet, yellow, white/mono. A colour-blind safe switch swaps the green/red meanings for safer colours.

### 3.13 Rest alerts (three layers)
1. **In the app:** buzz (iOS haptic trick) and a Web Audio beep that mixes with your music without pausing it.
2. **ntfy.sh:** a scheduled notification from the free ntfy service when you tick a set; cancelled if you skip. Needs the ntfy app and a private topic name.
3. **JimLogs push server (optional):** a Cloudflare Worker with a Durable Object alarm sends a standard Web Push at the end of the rest, which reaches the lock screen and Watch without the app running. Code and setup instructions are in `worker/`. Messages are encrypted (VAPID, aes128gcm); the Worker stores only a push subscription and the alarm time.

iOS limitation: web apps cannot keep running when the phone is locked, which is why layers 2 and 3 exist.

### 3.14 Backup, export and import
- **Back up now** writes **one JSON file** (everything: exercises, programs, sessions, settings). On iPhone choose Save to Files → iCloud Drive. Restore it with Import.
- A readable text export and a CSV export include exercise and session notes.
- Import accepts the JSON backup, Excel, CSV, text and photos/screenshots of plans (OCR).

### 3.15 Icon and install
- The icon is your own logo mark on a white plate inside a coloured frame, so iOS's Light/Dark/Auto icon styles never darken it.
- Install: Safari → Share → Add to Home Screen, then open from the icon. Browser storage and the Home Screen app are separate, so back up before reinstalling. The Home Screen name and icon are fixed at install time; re-add the icon after changing them.

### 3.16 Languages
Everything is translated into English and Italian, including greetings and the reminder texts. A unit test enforces that both dictionaries have exactly the same keys.

---

## 4. Testing

- `npx tsc --noEmit` — type-check.
- `node --test tests/*.test.mjs` — unit tests (domain logic, importer, share, Web Push crypto).
- Playwright suites (run against a local static server): `tests/e2e.mjs` (main flows), `tests/workout-edit.mjs`, `tests/gestures.mjs` (swipes, long-press, sheet pull-down, superset marker), `tests/progress.mjs` (landing page, name, trend arrows, reminder, prefill from last time, strip centring, collapsible bins).
- The Playwright suites that use real training data read a private starter backup that is **not** in the repo.

---

## 5. Things to know

- **Updates on iPhone:** reopen the app; if nothing changes, close it fully and open it again.
- **Backups:** the app reminds you when one is due. Keep a copy in iCloud Drive.
- **Pending decision:** the Cloudflare push server is built and documented but optional; the ntfy option works as a fallback.
- **Known iOS limits:** no vibration API, no orientation lock, JavaScript is suspended while locked.

---

## 6. Where to read everything

Full source, commit history and the build scripts are on GitHub: https://github.com/frimpongemanuele/logbook

Useful places: `src/app.ts` (UI), `src/domain.ts` (logic), `worker/README.md` (push server setup), `.github/workflows/pages.yml` (deployment), and the commit list for the per-version changes.
