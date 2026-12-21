# Design: review a goal's tasks before judging it

Status: implemented · 2026-12-21 (see *Decisions* at the end)

## Problem

For each goal, the weekly review asks four questions in a row:

1. `1/3 · Sailing: “Book a winter berth” — 2/5 tasks done` → Achieved / Partly / Missed
2. (Partly) how far, 0–100
3. (not Achieved) main reason
4. `Sailing: 3 unfinished task(s)` → plan them all for next week / return them all to the backlog / drop them all / leave them

You have to judge the goal before seeing its tasks. Only a count is shown ("2/5 tasks done"), never the tasks themselves. Question 4 then applies one choice to every open task. In practice the open tasks differ: one was actually done but never ticked, one belongs to next week, one is no longer needed.

## What we want

- See every task of the goal (done, open, moved on, cancelled) **before** answering anything about the goal.
- Settle each open task on its own: **done** (forgot to tick), **→ next week**, **↩ backlog**, **✖ drop**, or **leave**.
- The goal's score updates as you go, so the outcome question can suggest the right answer.
- Keep what works today:
  - **nothing is written until ✔ Save**;
  - **← Back** works on every step;
  - **Cancel** changes nothing;
  - the review still works on the iPhone.

## Proposed flow

A **task check** comes first for each goal, and for each project with tasks but no goal. The goal questions follow it:

```
for each goal (and each no-goal project with tasks):
  A. Task check        ← new: one screen with all its tasks
  B. Outcome           ← now pre-selected from the score after A
  C. How far / reason  ← unchanged
  (old question 4 "N unfinished tasks" goes away: A answered it per task)
then: wins, lessons, energy, AI summary, confirm  ← unchanged
```

### A. The task-check screen (desktop: one modal per goal)

```
┌ 1/3 · Sailing — 🎯 Book a winter berth and haul-out ────────────────┐
│ Score so far: 2/5 done · 40%                                       │
│                                                                    │
│ Done                                                               │
│  ✅ Call the marina about winter berths          ⏱ 20m              │
│  ✅ Compare quotes from 3 yards                  ⏱ 1h               │
│                                                                    │
│ Open                          [Done] [→ W52] [↩ Backlog] [✖] [Leave]│
│  ☐ Book the haul-out slot  ⏳ Thu    ( )      (•)      ( )   ( ) ( )│
│  ☐ Pay the deposit         📅 Fri   (•)       ( )      ( )   ( ) ( )│
│  ☐ Ask about mast storage           ( )       ( )      (•)   ( ) ( )│
│                                                                    │
│ Moved on earlier: Order antifouling paint (→ backlog, Wed)         │
│ Cancelled: Visit yard B (not counted)                              │
│                                                                    │
│ All open: [→ W52] [↩ Backlog] [✖ Drop] [Leave]                      │
│                                     [← Back]  [Cancel]  [Next →]   │
└────────────────────────────────────────────────────────────────────┘
```

- **Every open task starts on a default choice**, so the common case is one click on **Next**:
  - **→ next week** if the goal isn't achieved;
  - **↩ backlog** if it is achieved (see Open questions, 1).
- **Done** ticks a task you forgot. Its ✅ date is the last day of the reviewed week, so it counts in that week, not today's (today, if the week being reviewed is the current one). Choosing Done raises the score at the top straight away; **Drop** takes the task out of the count (cancelled tasks aren't counted).
- **Text and dates are read-only** here. ↗ next to a task opens the note, for a closer look.
- The *Moved on earlier* and *Cancelled* lines are only there to complete the picture. They have no buttons.
- The **All open** buttons set every row at once, the same as today's single question.
- **A task you choose Done but with no time logged** gets the existing "⏱ hands-on time" question right after this screen, but only if it has an estimate (as `log_time_on_done` works on Home).

### B. Outcome, informed by A

The outcome question is the same, but its header now uses the score after A. The matching answer comes first:

- 100% → `✅ Achieved` first;
- 1–99% → `◐ Partly (60% by tasks)` first, and *how far* is pre-filled with 60;
- 0% → `✗ Missed` first.

You can still overrule it. The score only shows how far the tasks got; the goal may matter more than its tasks.

### Projects with no goal

These get the same screen, but no outcome question follows. This replaces today's `Sailing (no goal): N unfinished task(s)` question.

## iPhone / no Modal

There's no Obsidian `Modal` without `tp.obsidian`, and on some mobile builds. There, A becomes a short run of pickers, one per open task, using the full-question picker added earlier (`askWithQuestion`):

```
1/3 · Sailing — Book a winter berth (2/5 done, 40%)
Open task 1/3: “Book the haul-out slot” ⏳ Thu
  → Plan for W52 · ✅ Actually done · ↩ Back to backlog · ✖ Drop · Leave · ⏩ Same for the rest · ← Back
```

- **⏩ Same for the rest** gives every remaining task this choice, so a long list stays quick.
- **← Back** goes to the previous task.

## Data and writes

There's no new note format. Every write already exists:

| Choice | Write (at Save) | Existing code |
|---|---|---|
| Done | `[x]` + ✅ *week end*; Tasks API when present (🔁 next occurrence) | `toggleDoneLine` / `executeToggleTaskDoneCommand` (as in `tidyPlanned`) |
| → next week | `[week:: next]`, `[from:: +this]`; out of `## Unplanned` into `## Planned` | `applyTaskAction(…, "carry")` |
| ↩ Backlog | to `## Backlog`, week and ⏳ removed, `[from:: +this]` | `applyTaskAction(…, "return")` |
| ✖ Drop | `[-]` ❌ today | `applyTaskAction(…, "drop")` |
| Leave | nothing | — |

What changes in `cmdReview`:

1. **Answers per task.**
   - Replace `ans["g0.action"]` with `ans["g0.tasks"]`, a map from task key to choice. The key is `path|raw` as loaded at the start; the line number is only a hint for `locateRaw`.
   - `x0.action` (projects with no goal) becomes `x0.tasks` the same way.
2. **A new step type** `taskCheck(group, key, first)` returns that map, or `BACK`. It goes in `steps` before each goal's `outcome` step. The existing step loop with history and ← Back works unchanged.
3. **The score preview is computed, not written.**
   - `previewScore(g, choices)` = (doneCount + #Done) ÷ counted.
   - Drop takes a task out of the count, as cancelling does today.
   - Carried and returned tasks stay counted (`[from::]`), as today.
   - The outcome step reads the preview for its label and default.
4. **Apply at Save, one task at a time.**
   - Group the choices by action and call the existing `applyTaskAction(app, tasks, action, id, nextId)`. It already locates each task by its raw line.
   - Done goes first, so a 🔁 task's next occurrence exists before anything else moves.
   - Then carry, return and drop.
   - "Carry the goal to next week" stays as it is now: if any task is carried and the goal isn't achieved, the goal is added to next week (`addGoal(…, { from })`).
5. **Old week-note tasks.**
   - `g.legacy` holds tasks nested under the goal in the week note, from older plans. They show in the same list and take the same choices.
   - Their writes keep today's code: the copy to the project note plus a `⇢` marker.

## A modal in ptrack.js

`formDialog` lives in `view.js`. The review runs as a Templater command, so it can't use it. Add a small `taskCheckModal(app, obs, group, choices)` to `ptrack.js`, next to `askWithQuestion`:

- It uses plain DOM inside `obs.Modal`: a radio group per row, the bulk buttons and a live score line.
- It resolves the choices map, `"back"`, or `null` (Cancel / Esc).
- `env.taskCheck(group, defaults)` wraps it. It falls back to the picker sequence when there's no `obs.Modal`, or on mobile if the modal proves too cramped.
- Tests pass a scripted `env.taskCheck`, the same way they script `suggest` and `prompt` today.

## Edge cases

- **A task edited between loading and Save** isn't found by `locateRaw`. Skip it, and name it in the final notice ("1 task changed since — not touched"). It isn't an error.
- **Repeating (🔁) tasks**:
  - Done: through the Tasks API, which creates the next occurrence;
  - → next week: the date moves with it;
  - Drop: the next occurrence is created (as `cancelTask` does).
- **Done project**: if the project was finished with 🏆 during the week, show its tasks without buttons. Nothing should move into a finished project.
- **A goal with no tasks** skips A and goes straight to the outcome question, as today.
- **Reviewing a past week late**: Done still uses that week's last day. → next week means the week after the reviewed one (`nextId`, as today). That may be in the past; a past-week notice warns about it, the same as the current carry does.

## Tests (`tests/review.test.js`)

- **Scripted task check**: one Done, one → next week, one ↩, one ✖, one Leave. Check each task's line after Save, and that nothing changed before Save.
- **The preview drives the outcome default**: Done on every open task → the first outcome option is Achieved.
- **Back from the outcome to the task check** keeps the choices. Cancel at the end changes nothing.
- **Done's ✅ date** is the reviewed week's Sunday, not today.
- **Fallback picker**: the "⏩ Same for the rest" path.
- **A task edited mid-review** is skipped with a notice, not a crash.
- **Projects with no goal** use the same screen.

## Work, roughly

1. `taskCheck` step, previews and per-task apply in `cmdReview`. This removes the `*.action` steps. Medium.
2. `taskCheckModal` plus the picker fallback. Medium.
3. Tests, and the User guide's "Weekly review" section. Small.

## Open questions

1. **Default for open tasks on an achieved goal:** *leave* (they stay in the week, open) or *↩ backlog*? Proposed: **↩ backlog**, since an achieved goal's leftovers are rarely next week's work.
2. **Done in the review: ask for time spent** only when the task has an estimate (proposed), or always?
3. **Show the task check for goals already reviewed** (`result::` set)? Proposed: no. They're skipped today, and that stays.

## Decisions (as implemented)

1. **Default for open tasks:** always **→ next week**. The check comes before the outcome, and an open task keeps the score below 100%, so "achieved" isn't known yet. For an achieved goal, **All open: ↩ Backlog** is one click.
2. **Time spent:** asked only for a task you mark done that has an estimate and no time yet (and `log_time_on_done` isn't `false`).
3. **Goals already reviewed** (`result::` set) are still skipped.
4. **Fallback** without an Obsidian Modal: one question for all open tasks (the old choices plus **✅ They were all done** and **☰ Decide one by one**), not a picker per task from the start. That keeps the common case one tap.
5. **Finished projects** (🏆) get no task check: nothing is moved into them.

