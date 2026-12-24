# Tracker — user guide

Everything the tracker does, how to use it, and where it keeps your data. For installing it (plugins, the iPhone shortcut, Google Calendar setup) see [[Start here]].

---

## Contents

1. [The idea](#1-the-idea)
2. [Getting started](#2-getting-started)
3. [Concepts](#3-concepts)
4. [The weekly rhythm](#4-the-weekly-rhythm)
5. [Capture and the inbox](#5-capture-and-the-inbox)
6. [Planning a week](#6-planning-a-week)
7. [Doing the week](#7-doing-the-week)
8. [Time, estimates and capacity](#8-time-estimates-and-capacity)
9. [Google Calendar](#9-google-calendar)
10. [The weekly review](#10-the-weekly-review)
11. [Projects](#11-projects)
12. [Objectives and key results](#12-objectives-and-key-results)
13. [Routines](#13-routines)
14. [Analytics and the week note](#14-analytics-and-the-week-note)
15. [The local model](#15-the-local-model)
16. [On the iPhone](#16-on-the-iphone)
17. [Commands](#17-commands)
18. [Settings](#18-settings)
19. [The note format](#19-the-note-format)
20. [Where your data lives](#20-where-your-data-lives)
21. [Troubleshooting](#21-troubleshooting)

---

## 1. The idea

You have many projects and only so much time. Each week you:

- pick **5–7 projects** and set **one goal** for each: one concrete outcome you can check by Sunday;
- plan the **tasks** that reach those goals, with a day, a deadline and an estimate;
- **capture** anything that comes up into one inbox, and let a **local model** sort it into the right project;
- on Sunday, **review** each goal: achieved, partly, or missed, and why.

Projects have a **priority** from 1 (top) to 5 (someday). Planning follows it: finish the top projects instead of moving every project a little. Dashboards show your progress, your real capacity, and where your weeks went.

Everything is plain Markdown in your vault. It works on the Mac and the iPhone. The model runs on your own computer; nothing is sent anywhere unless you connect Google Calendar.

### The notes you'll use

| Note | What it's for |
|---|---|
| **Home** (`Tracker/Home`) | Doing the week: today's tasks and events, this week's goals, the next days, next week at a glance |
| **Planning** (`Tracker/Planning`) | Planning next week (or adjusting this one): goals, tasks, estimates vs capacity, a check by the model |
| **Inbox** (`Tracker/Inbox`) | Everything you capture |
| **Classified inbox** (`Tracker/Classified inbox`) | The model's sorting of the inbox, for you to check before it's filed |
| **Week notes** (`Tracker/Weeks/2026-W49`) | One per week: the goals, their tasks and progress, the review |
| **Project notes** | One per project, in your own project folders: tasks, objectives, a dashboard |
| **Projects** (`Tracker/Projects`) | All projects: priority, status, description quality |
| **Active projects** (`Tracker/Active projects`) | Active projects as cards, by priority |
| **Analytics** (`Tracker/Analytics`) | Trends over the last weeks |
| **Config** (`Tracker/Config`) | All settings |

---

## 2. Getting started

1. **Install** the `Tracker` folder and the three plugins (Dataview with JavaScript queries on, Templater with the twelve command files under *Template hotkeys*, Tasks). Details: [[Start here]] sections 1–2.
2. Open **Home** and press **Register projects**. Pick the folders that hold your project folders; then mark each folder *Active*, *Backlog* or *Not a project*. Each project gets a root note with the tracker's properties and sections.
3. Give each active project a one-line **description** in its properties. The inbox sorter relies on it more than on anything else.
4. In **Projects**, set each project's **priority** (1 = top … 5 = someday) and **status**.
5. Optional: install **Ollama** and a model for the inbox sorter and the checks ([[Start here]] section 4), and connect **Google Calendar** (section 11 there).
6. Open **Planning** and plan your first week.

To update the tracker later: run `scripts/update-vault.py` from the repository (Terminal), then reload Obsidian. Your projects, weeks, inbox and settings are kept.

---

## 3. Concepts

### Projects
- A **project** is a folder inside one of your project folders (`project_roots`), with a **root note** of the same name (`Sailing/Sailing.md`). The project is named after its folder. Its other notes are left alone.
- **Properties** (frontmatter): `status` (active · backlog · done), `priority` (1–5, unset = 3), `scope` (the parent folder, e.g. personal / common), `description`, `objective`, `keywords`. A finished project also has `finished` (date) and `achievement`.
- **Sections** in the root note:
  - `## Objectives`: the project's objectives and key results.
  - `## Planned`: tasks picked for a week, marked `[week:: 2026-W49]`.
  - `## Unplanned`: tasks added during a week that weren't in the plan.
  - `## Backlog`: everything not planned yet.
  - `## Notes & ideas`: ideas from the inbox.
  - `## Done`: finished and cancelled tasks, moved there by planning and the review.
- A **routine project** (`kind: routine`) holds recurring tasks and is always part of every week. See [Routines](#13-routines).

### Weeks and goals
- Weeks are ISO weeks (`2026-W49`, Monday to Sunday).
- A **week note** holds only the **goals**: `- 🎯 Book the winter berth [project:: [[Sailing]]]`. One goal per project per week.
- A goal's **progress** = tasks done ÷ (tasks planned − tasks cancelled) for that project in that week.

### Tasks
- Tasks are normal Tasks-plugin tasks and stay in their project notes. Dates use its emoji: `⏳` scheduled (the day you'll do it), `📅` due (the deadline), `🛫` start, `➕` created, `✅` done, `❌` cancelled. Priority: `🔺 ⏫ 🔼 🔽`. Repeat: `🔁`.
- **Planned** for a week = it has `[week:: …]`. Planned in advance → `## Planned`. Came up during the week → `## Unplanned`, with `[unplanned:: …]`. Both count toward the goal; Analytics shows the split.
- **Carried over**: when a task moves to a later week, the week it left is kept in `[from:: …]`. That week still counts it as *planned, not done*, so your history stays honest.
- **Cancelled**: `- [-] … [reason:: …] ❌ date`. It counts as neither done nor planned.
- **Time**: `[est:: 2h]` estimate, `[active:: 1h30m]` hands-on time spent, `[passive:: 3h]` time it took without you (waiting, drying). `[time:: 14:30]` = a set time, which puts the task in Google Calendar.
- Every task the tracker adds gets a `➕` created date.

### Priority and focus
- Planning lists projects by priority, and within a priority the ones you're already working on and closest to done first.
- Projects with priority 1 to `focus_priority` (default 2) are flagged when they're not in the week's plan. Lower priorities are never flagged: leaving them alone while you finish the top ones is the point.

---

## 4. The weekly rhythm

| When | Where | What you do |
|---|---|---|
| Any time | **Capture** (button or command) | Write down anything, one item per line |
| When convenient | **Process inbox** → Classified inbox → **Apply inbox** | The model sorts the inbox; you check, correct and file it |
| During the week | **Home** | Work through today; tick tasks and events; log time; move or cancel what won't happen |
| During the week | **Planning** | Draft next week: goals, tasks, estimates; check the plan with the model |
| Sunday | **Weekly review** | Score each goal, deal with unfinished tasks, note wins and lessons |
| Start of week | **Planning** / **Plan week** | Finish the plan if you haven't |

---

## 5. Capture and the inbox

### Capture
- **Capture** asks for text and adds one inbox item per line to `Tracker/Inbox`, with today's created date. You can type Tasks emoji (`📅 2026-12-12`, `⏫`) right away.
- Or write in the Inbox note directly: `- [ ] items`, and also free text: paragraphs, pasted notes, links. The model splits free text into separate items.

### Process inbox
**Process inbox** sends the whole inbox to the local model and writes the result to **Classified inbox**. *The inbox itself isn't changed yet.* Items are sorted into four kinds:

| Kind | Goes to | Line in the Classified inbox |
|---|---|---|
| ☐ **Task**: something to do | a project's `## Backlog` (or `## Planned` with a `[week::]`) | `- ☐ Book the haul-out [to:: [[Sailing]]] 📅 2026-12-20` |
| 💡 **Idea**: think about later | a project's `## Notes & ideas` | `- 💡 Post about weekly reviews [to:: [[Blog]]]` |
| 📎 **Reference**: information to keep | a reference note in `reference_folder` (one per topic: Travel, Recipes…) | `- 📎 Naschmarkt is best on Saturdays [to:: [[Travel]]]` |
| 💶 **Spending**: money already spent | `finance_file`, under *Unprocessed* | `- 💶 Groceries [amount:: 86.4] [currency:: EUR] [date:: 2026-12-05] [category:: groceries]` |

- References never go into projects: a place to visit goes to Travel even if you have a trip project. When no reference note fits, the model proposes a new one (`[new:: reference note]`).
- The model also adds ⏫/🔽 for clearly urgent or unimportant tasks and a 📅 when the item names a deadline.
- `[check:: unsure]` marks items the model was less sure about than `llm_flag_below`.
- The summary at the top counts what goes where.

### Checking and correcting
- **✎ on each item** (the *Items* list at the top of the Classified inbox): change what it is (task, idea, reference, spending) and where it goes (a project, a reference note, or a new note's name).
- Or edit the note itself: change `[to:: …]`, move a line to another section to change its kind, fix the text or amount, delete lines, add `[week:: 2026-W49]` to plan a task for that week.

### Apply inbox
**Apply inbox** (button in the Classified inbox, or run Process inbox again) files everything:
- First a form lists **every item** (spendings aside), each with two dropdowns: what it is (☐ task · 💡 idea · 📎 reference) and where it goes — any active or backlog project, a reference note, *❓ Choose later*, *⏸ Leave in the inbox* or *🗑 Delete*. Each starts where the model put it; items it wasn't sure about are marked. Picking a project for a reference makes it an idea, and a reference note for a task makes it a reference. A filter box narrows the list. *Next →* goes on; *Cancel* (or Esc) changes nothing.
- Items still at `[to:: none]`, set to *Choose later*, or pointing to a project that doesn't exist, are then asked about one by one. You can pick a project, create a **＋ new project** (name, folder, one-line description), pick or create a reference note, change the kind, **leave it in the inbox**, or **delete** it.
- Every menu has **← Back**, and the last step is *✔ Apply* / *← Back to the form* / *✖ Cancel*. Nothing is written before that.
- Spendings go to the finance note, plus **one** task *Process N new spending(s)*, which is updated rather than repeated.
- The inbox is then cleared. What it held is appended to `Tracker/Inbox archive`. Items you chose to leave stay, and so does anything added to the inbox after you processed it.

### The model learns from your corrections
- At **Apply**, each filed item is compared with what the model said, whether you changed it with ✎ or by editing the note. Every difference is logged.
- The card **🧪 Learning from your corrections** (in the Classified inbox) shows how often the model was right in recent runs and your latest corrections.
- **Automatically**: your latest corrections (`llm_feedback_examples`, default 8) go into the prompt as examples, so similar items are sorted your way next time.
- **Suggest improvements** (from 3 corrections): the model reads all corrections, finds the patterns and proposes:
  - **better descriptions and keywords** for projects and reference notes, shown as a diff; **✔ Apply** writes them into the note's properties;
  - **extra sorting rules**; **✔ Add** puts them in `llm_inbox_rules` in Config. *Your extra rules* lists them, with ✕ to remove one.
- If you rewrite an item's text before applying, it can't be matched to the model's answer and isn't logged.

---

## 6. Planning a week

### The Planning note
Open **Planning** from Home. It plans **next week** by default; the tab at the top switches to **this week**.

**At the top**
- Buttons: **Plan week (step by step)**, **Weekly review**, **New project**.
- Numbers: goals, tasks, **≈ Estimated** (with how many tasks have no estimate), **Capacity** (your average tracked time per week over the last 4 weeks), **Load** (estimate ÷ capacity).
- **Needs attention**: unreviewed past weeks, top-priority projects not in the plan, tasks without a goal, goals without tasks.

**One card per project**, by priority, the ones already in the plan first:
- **🎯 Set a goal**, or **✎** edit / **✕** remove the goal. Removing a goal keeps its tasks planned.
- **＋ Task** adds a new task planned for that week (see the form below).
- The week's tasks, with the usual task buttons, and **↩** to send one back to the backlog.
- **Backlog**: pick a task for the week with **→ W50**.
- **Done**: what's already finished.

### 🗓 Check the plan with the local model
**Check with the local model** reviews the whole plan:
- Is each goal one concrete outcome you can reach by Sunday?
- Do the tasks cover the goal?
- Are the top priorities in?
- Does the estimated time fit your capacity?

It answers with a verdict and a summary, then:
- **better goal wordings** shown as a diff, which you **✔ Apply** or skip;
- **gaps** with suggested tasks and estimates, which you **Add** to the week in one click.

Nothing changes until you press a button. The check is kept until you clear it, and says when the plan changed since.

### Plan week and Plan project (step by step)
The same planning, as a series of menus. Use them from Planning, a project page, or the command palette.
- **Plan week**: choose this week or next week. Then for each project: write the goal, then pick tasks from its backlog or type new ones. Picking a project that already has a goal offers *＋ add or pick tasks* or *✎ edit the goal*.
- **Plan project**: the same for one project.
- **Before picking**, it asks which open tasks in `## Planned` are actually done (*Not yet* is the default; Esc stops asking), and moves finished ones to `## Done`.
- **For each task**, it asks:
  - a **day** (⏳ scheduled), Mon–Sun or none (`plan_schedule_tasks`);
  - a **deadline** (📅), a day of the week, another date, or none (`plan_due_dates`);
  - an **estimate** (`plan_estimates`);
  - whether it has a **set time**, which puts it in Google Calendar (`plan_times`).
- The pickers show the running total: *✔ Done — 4 task(s) planned for W50 · ≈ 6h estimated*.
- From weekday `plan_next_week_from` (default Friday) on, Plan week suggests next week first.

### ＋ Add task (the form)
The **＋ Add task** button on Home, in Planning and on project pages opens one form:

| Field | |
|---|---|
| Project | on Home only (the other places know the project) |
| Task | one per line to add several; start with a verb |
| Plan for | *Backlog*, *This week · planned*, *This week · unplanned* (came up during the week), *Next week · planned* |
| ⏳ Day | optional; quick buttons Today, Tomorrow, Next Mon |
| 📅 Deadline | optional; quick buttons Sunday, Next Sunday, End of month |
| ≈ Estimate | optional; 15m, 30m, 1h, 2h, 4h |
| 🕒 Set time | optional; `14:30` or `14:30-15:30`; needs a day; goes to Google Calendar |

Where the task goes:
- planned for a week → `## Planned` with `[week::]`;
- unplanned → `## Unplanned` with `[week::]` and `[unplanned::]`;
- otherwise → `## Backlog`.

### Add tasks (unplanned)
The **Add tasks** command does the same as Plan project for *this* week, in menus, but the tasks go to `## Unplanned`. Nothing is tidied first.

---

## 7. Doing the week

### Home
From top to bottom:
- **Buttons**: Capture, Process inbox, ＋ Add task, Add tasks (unplanned), and a link to Planning.
- **This week**:
  - the goals with their progress bars;
  - the routine score;
  - **⏱ tracked** time (hover it for the split);
  - ↑ ↓ on each goal reorders the projects. This moves the goal lines in the week note, and the task lists follow the same order.
- **Tasks from …**: a dropdown that filters the page's tasks by project. It lists every project with tasks on Home and how many (tasks without a project are under *Inbox* or their note's name). Pick one and *Focus tasks*, *Outside this week's focus* and *Next week* show only that project; calendar events are hidden meanwhile. **✕ Show all** clears it. The choice stays until you clear it or restart Obsidian.
- **Focus tasks**: only tasks from this week's projects and your routines.
  - **Today**: tasks scheduled or due today, or overdue, with today's calendar events. Order: all-day events first, then timed tasks and events by time, then *any time today*.
  - **Routines today**: routines without a deadline or high priority, in a compact list.
  - **Any day this week**: this week's tasks with no day.
  - **Next 7 days**: by day (`upcoming_days`). Once next week is planned, its tasks are included.
  - Tasks with a 📅 deadline come first, then by priority, then by day.
- **⚠ Outside this week's focus**: tasks from other projects or notes that are due or scheduled in the next days, grouped by project, overdue ones in red.
- **Next week**: next week's goals and the tasks picked for them.
- **Inbox**: how many items are waiting, and a link to the Classified inbox when one is ready.
- **Sync** next to *Today* syncs the calendar.

The page updates only the parts that change. Your scroll position, open sections and the Planning tab stay where they were, also when Obsidian refreshes the view after a file changes.

### Task row buttons
These appear on tasks on Home, week notes, project pages and Planning:

| Button | What it does |
|---|---|
| ☐ | Tick it done (through the Tasks plugin: ✅ date, 🔁 next occurrence). If it has an estimate, it asks how long it took (`log_time_on_done`; Cancel skips). |
| 🕒 | Set a time of day (→ Google Calendar), or *Any time* to remove it |
| ⏱ | Estimate and time spent (see [Time](#8-time-estimates-and-capacity)) |
| ✎ | The Tasks plugin's edit form: dates, priority, recurrence |
| ⏭ | Not this week: move it to **next week**, with an optional day (Mon–Sat). It stays planned and counts as carried over (`[from:: …]`). An unplanned task moves into `## Planned`. |
| ↩ | **Postpone**: back to the project's `## Backlog`, with an optional reason (kept as a note under the task). It's on every open task planned for a week: Home, the week note, Planning, the project page. Plan it again from the backlog when its time comes. |
| ✖ | **Cancel** it, with an optional reason. It moves to `## Done` as `[-]`, and a repeating task gets its next occurrence. |
| ↗ | Open the note at that task |

### Calendar events as to-dos
Each calendar event on Home has a checkbox. Ticking it writes a done line in the week note's `## Events` section; a timed event's length counts as time spent. All-day events count no time, and a multi-day event is ticked per day. Untick to remove the line.

### Moving, returning, cancelling: what counts
| You… | The task | This week counts it as |
|---|---|---|
| tick it | `[x]` with ✅ | done |
| ⏭ move it to next week | `[week::]` = next week, `[from::]` = this week | planned, not done |
| ↩ postpone it to the backlog | to `## Backlog`, week and ⏳ removed, `[from::]` = this week | planned, not done |
| ↩ return a task of a week that hasn't started | to `## Backlog`, week removed | no longer planned (you just changed the plan) |
| ✖ cancel it | `[-]` in `## Done` | neither (left out of progress; counted as cancelled) |

---

## 8. Time, estimates and capacity

- **Estimate** `[est:: 2h]`: the hands-on time you expect. Planning asks for it; the Planning note and project pages list planned tasks without one.
- **Active** `[active:: 1h30m]`: hands-on time actually spent.
- **Passive** `[passive:: 3h]`: time it took without you. It's kept apart so it doesn't spoil your estimates.
- **Durations**: `45m`, `2h`, `1h30m`, `1.5h`, `1:30`; a plain number is minutes.

**Logging time**
- **⏱** on a task row opens a form with +15m / +30m / +1h / +2h buttons for active and passive time, and the estimate.
- **Log time** (command) does the same for the task under the cursor, or lets you pick one of this or last week's tasks.
- Ticking a task with an estimate asks how long it took.
- The **weekly review** first offers to log time for done tasks that have none, one by one.
- The **week note** lists done tasks without time spent, each with ⏱.

**Tracked time and capacity**
- **Tracked** (Home and the week note) adds up everything logged in a week:
  - tasks picked for the week;
  - other tasks done that week;
  - routines (logged time, or their estimate);
  - calendar events you ticked.
- **Capacity** is your average tracked time per week over the last 4 weeks. Planning compares the next week's estimates with it (**Load**).

**Where to see it**
- **Week note**: *Time* (active vs estimate, passive, estimate accuracy), per goal too.
- **Project page**: time over the last 16 weeks.
- **Analytics**: *Time · estimates vs spent* per week and per project. *Actual / est.* = time spent ÷ estimate on done tasks: 150% means things take you 1.5× longer than you think.

---

## 9. Google Calendar

Optional; setup in [[Start here]] section 11.

- A task with a day (⏳ or 📅) and a **set time** (`[time:: 14:30]` or `[time:: 14:30-15:30]`) becomes an event in `calendar_id`. Without an end time, the event lasts as long as the estimate, or `calendar_default_minutes`.
- **Set the time** with 🕒 on a task row, in the ＋ Add task form, while planning, or by typing the field.
- **Sync** runs when you press *Sync* on Home, run **Sync calendar**, or open Home after `calendar_sync_minutes`. It works both ways:

| If you… | then… |
|---|---|
| change the task's time, day or text | the event follows |
| tick the task | the event becomes “✓ …” |
| move the event in Google Calendar | the task's day and time follow (if both changed, the task wins) |
| delete the event, or make it all-day | the task keeps its day but loses its time |
| cancel the task, remove its time or day, or delete it | the event is deleted |

- A repeating task gets an event per occurrence.
- **Home** shows your other events (`calendar_id` and `calendar_show`) among the day's tasks, each with a checkbox (see [Doing the week](#7-doing-the-week)).
- The sign-in is made on the Mac and syncs with the vault, so the iPhone uses it too. If it expires, **Sync calendar** on the Mac signs in again.

---

## 10. The weekly review

Run **Weekly review** on Sunday (from Planning or the command palette). For the current or a past unreviewed week:

1. **Time**: done tasks without time spent are offered for logging, one by one (Esc stops, empty skips).
2. **Each goal's tasks first** (the *task check*). One screen shows them all: done, open, moved on earlier, cancelled. For each open task pick:
   - **✅ Done**: you did it but didn't tick it. It's dated the reviewed week's last day, so it counts in that week. If it has an estimate, the review asks how long it took (empty skips).
   - **→ next week**: planned for next week, counted as carried over. The goal is carried too, unless you call it achieved.
   - **↩ Backlog**: back to the project's backlog.
   - **✖ Drop**: cancelled, left out of the score.
   - **Leave**: nothing changes.

   Every open task starts on **→ next week**; **All open** sets them all at once. The score at the top follows your choices. On the Mac it's one form per goal. Without it (e.g. on some iPhones) you get one question for all of them, with **☰ Decide one by one**.
3. **Then the goal**: achieved, partly (with a %), or missed, judged with the score your choices give. The matching answer comes first and *partly* is pre-filled with that %. Then the main reason it fell short: *no time, blocked, deprioritized, underestimated, motivation, unclear*.

   Projects with picked tasks but no goal get the task check only.
4. **Wins**, **lessons**, **energy** (1–5), and an optional short **summary** by the local model (Mac only).
5. **✔ Save the review**. Every question has **← Back**, and nothing is saved before the last step (*✖ Cancel* changes nothing).

On saving:
- the scores and reasons are written into the week note (`[result::]`, `[miss::]`);
- each task gets what you chose for it (a task you edited in the note during the review is left alone, and the final message says so);
- finished tasks move to `## Done` in each project;
- the week's routine score is recorded.

It ends by offering to plan next week.

---

## 11. Projects

### The project page
Each project's root note shows a dashboard:
- **← previous · Active projects · next →** to step through active projects by priority.
- The objective, weeks in focus, average goal score, a 16-week focus strip.
- **Planned**:
  - this and next week's goal and tasks;
  - **＋ Add task** and *Pick tasks*;
  - planned tasks without an estimate, each with ⏱.
- **Recent goals** with scores and reasons.
- **🧭 Objectives & key results** (see [below](#12-objectives-and-key-results)).
- **✨ Refine backlog** (local model):
  - **clearer wording** for vague tasks: a verb first, short, specific, with names, numbers, links and tags kept;
  - **merges** of tasks that are the same work.

  Each proposal is a diff. **✔ Apply** makes it, **Skip** drops it. A merge keeps one task and notes the others under it as `(merged) …`. A task edited since the proposal is marked *changed since* and can't be applied.
- **🔍 Tasks vs goals** (local model): **Analyze** compares the open tasks with the objectives, key results and the week's goals. It suggests up to five **missing tasks** (add to this week or the backlog) and groups of **duplicates** to merge.

### Projects note
- Every project grouped by status, ordered by priority, with dropdowns for **priority** and **status**. It also shows whether each is in this or next week's plan, its last focus, average score and backlog size.
- **Check descriptions** (local model) rates each new or changed description 0–100 for clarity, distinctness, concreteness and length. It shows a badge (✓ good, ~ could be better, ! weak), the main problems and a better wording you can **Use**.
- **✨ Write** drafts a description (and keywords) from the project's folder; **Use it**, **↻ Again** or **Dismiss**.

### Finishing a project: 🏆 Achievements
Press **🏆 Mark project done** on the project page, or set its status to *done* in the Projects note. The form asks:
- **What did you achieve?** (optional) and the **finish date** (today by default);
- what to do with its **open tasks**: keep them in the project's backlog (planned ones leave the week), or cancel them.

The project then moves to **🏆 Achievements** in the Projects note: one card per finished project, by year, newest first. A card shows what you achieved, the objectives, how long it took, tasks done, weeks in focus and tracked time. **✎ Edit** changes the text or date; **↩ Reopen** makes the project active again.

The note itself stays in its folder, so links and past weeks keep working. A finished project's leftover tasks no longer show on Home. Routine projects can't be finished, only paused.

### Active projects note
Every active project as a card: description, objectives with progress, this week's goal, next open tasks, what's left, last focus. A filter box narrows it down. Routine and backlog projects are listed below.

### New project and Register projects
- **New project**: *Project* (name, folder, a one-line description, an optional objective, status) or *Routine project* (see [Routines](#13-routines)).
- **Register projects**: finds new folders in your project folders and asks about each one. It also adds missing sections to existing projects. Safe to run any time.

---

## 12. Objectives and key results

On a project page, **🧭 Objectives & key results**:
- **＋ Objective**: where you want to be, qualitative, with an optional *by* date.
- **＋ KR** adds a key result. Pick its **kind**:

| Kind | You enter | Progress | Updating it |
|---|---|---|---|
| **Number** | start → now → target | (now − start) ÷ (target − start); a target below the start works too | ✎ and change *now* |
| **Yes / no** | a milestone | 0% or 100% | **☐ Not yet / ☑ Done** on the card |
| **Steps** | a list of described steps, one per line | done steps ÷ all steps | **☐/☑** next to each step |

- An objective's progress is the average of its key results. Active projects shows it too.
- **✎** edits (and can switch the kind; in Steps, ☑ or `[x]` in front of a line marks it done). **✕** removes.
- **🧭 Check with the local model**: checks objectives and key results against the OKR rules:
  - an objective is qualitative, motivating, within your control and has a time frame;
  - each objective has 2–5 key results that are measurable outcomes, not tasks.

  It gives a verdict, rewordings as diffs (**✔ Apply**), and missing key results (**Add**).
- They're plain bullets under `## Objectives`, so they never show up as to-dos.

---

## 13. Routines

A **routine project** (`kind: routine`) holds recurring tasks for one area of your life: household, health, admin, or the routines of one project.

- **Create** with **New project → Routine project**. It can be *on its own* (a new folder) or *for an existing project* (in its `Routines` sub-folder).
- **Write routines** as repeating tasks: `- [ ] Inbox zero 🔁 every day ⏳ 2026-12-07 [est:: 10m]`.
- **Always in focus**: no weekly goal needed. They don't count toward your 5–7 goals and are never flagged. `status: backlog` pauses one.
- **Missed = cancelled**: when Home opens (and in planning and the review), every occurrence whose date has passed becomes `[-] … [missed:: yes]`, and the next one is created, once per missed day, week or month. Cancel one yourself (without `missed`) to skip it.
- **Score**: done ÷ (done + missed), per week, for all routines and per routine. It's kept apart from the goal average. You see it on Home, the week note, the routine project's page and Analytics.
- **Time**: an estimate on a routine counts for each done occurrence, unless you log the real time. Analytics shows time per area.
- **On Home**: routines without a deadline or ⏫ are listed in *Routines today*, after project work. With a 📅 or ⏫ they rank with project tasks.
- **The whole week, day by day**: the week note's *🔁 Routines* card has a Mon–Sun grid, one row per routine. Home has the same grid, folded, under *Routines today*. Each day with an occurrence is a button: ✅ done, ✗ missed, ☐ still to tick off, ○ to come. Click one to switch it between done and not done. A past day that isn't done counts as missed. Today and later days simply go back to open. Ticking off the open occurrence creates the next one, as the Tasks plugin does. Un-ticking it removes that next one again if you haven't touched it yet. The ✅ / ❌ date is the occurrence's own day, so catching up on Sunday still counts Monday as Monday.

---

## 14. Analytics and the week note

### The week note
- Numbers: goals achieved, average progress, tasks done (and cancelled), done outside goals, unplanned share, time, ⏱ tracked, routine score, status.
- **⏱ Done without time spent**, with ⏱ to log it.
- Every goal with its bar and the tasks picked for it (tick, edit, move and open right there).
- **This week by day** (all projects, foldable).
- After the review: scores, reasons, wins, lessons, energy, summary.

### Analytics
- **Last week** vs your 4-week average.
- **Average goal score per week**, with trend.
- **Tasks done vs planned**, with cancelled.
- **Where your weeks went**: which projects got your weeks (heatmap).
- **Projects** table: weeks in focus, score, planned / unplanned split.
- **Time · estimates vs spent**, per week and per project.
- **Routines**: completion per week, per routine, ⏱ time on routines per area.
- **Why goals fell short**: miss reasons.
- **Top priority not in this week's plan**.
- **Review notes**: wins and lessons.

---

## 15. The local model

The model runs on your Mac (Ollama, or any OpenAI-compatible server such as LM Studio). It is used for:

| Feature | Where |
|---|---|
| Sorting the inbox | Process inbox |
| Suggesting description and rule fixes from your corrections | Classified inbox → 🧪 |
| Checking the week's plan | Planning → 🗓 |
| Checking objectives and key results | project page → 🧭 |
| Refining the backlog | project page → ✨ |
| Tasks vs goals | project page → 🔍 |
| Rating and drafting descriptions | Projects |
| The review summary | Weekly review (Mac) |

**It never changes your notes by itself.** Every result is a proposal you apply, skip or edit.

**The progress panel** shows:
- the step, *3/12* and the current item, a bar, the time so far and the time left;
- the model's answer as it's written (on the Mac);
- one line per finished item, with its timing.

**Stop** ends the job at once; what was finished is kept where that makes sense. Click the panel to hide it while the job continues.

**Speed**: inbox items go in batches (`llm_batch`); keep `llm_think: false` for thinking models; `llm_keep_alive` keeps the model loaded. A 7–8B model is plenty for sorting. See [[Start here]] section 12.

---

## 16. On the iPhone

- Everything syncs with the vault: notes, plugins, settings, the calendar sign-in.
- **Run commands**: the buttons on Home and Planning, or the command palette, or the mobile toolbar.
- **Inbox sorting** on the phone, set with `llm_mobile` in Config:
  - `off`: items are listed without destinations, and Apply asks where each goes.
  - `shortcut`: Apple's on-device model, through the **Tracker Classify** shortcut (how to build it: [[Start here]] section 5). Tap Process inbox, let the shortcut run, then tap Process inbox again.
  - `url`: a model server the phone can reach (e.g. your Mac's Ollama over Wi-Fi) in `llm_url_mobile`.
- The plan check, OKR check, Refine backlog, Tasks vs goals, description checks and the review summary need `llm_mobile: url`; otherwise run them on the Mac. The on-device shortcut only sorts the inbox.
- The Google sign-in is made on the Mac; the phone then syncs too.

---

## 17. Commands

Run them from the buttons, the command palette (Cmd+P, *Templater: Insert Tracker/Commands/…*), or your own hotkeys.

| Command | What it does |
|---|---|
| **Capture** | Add items to the inbox |
| **Process inbox** | Sort the inbox into the Classified inbox (or apply / reopen one that's waiting) |
| **Apply inbox** | File the Classified inbox |
| **Plan week** | Goals and tasks for several projects, step by step |
| **Plan project** | Goal and tasks for one project |
| **Add tasks** | Unplanned tasks for this week |
| **Log time** | Estimate and time spent for the task under the cursor (or pick one) |
| **Cancel task** | Cancel the task under the cursor (or pick one) |
| **Sync calendar** | Sync with Google Calendar (signs in on the Mac when needed) |
| **Weekly review** | Review a week |
| **New project** | A project or a routine project |
| **Register projects** | Find new project folders; add missing sections |

---

## 18. Settings

All in `Tracker/Config` (its frontmatter); the note explains each one. The main groups:

| Group | Settings |
|---|---|
| Projects and weeks | `project_roots`, `ignored_folders`, `weeks_folder`, `inbox`, `goals_min`, `goals_max`, `focus_priority`, `task_tag` |
| Planning | `plan_next_week_from`, `plan_schedule_tasks`, `plan_due_dates`, `plan_estimates`, `plan_times`, `log_time_on_done`, `upcoming_days` |
| The model (Mac) | `llm_provider`, `llm_url`, `llm_model`, `llm_batch`, `llm_context`, `llm_keep_alive`, `llm_think` |
| The model (iPhone) | `llm_mobile`, `llm_shortcut`, `llm_url_mobile`, `llm_provider_mobile`, `llm_model_mobile` |
| Inbox sorting | `llm_flag_below`, `llm_examples_per_project`, `llm_feedback_examples`, `llm_inbox_rules`, `reference_folder`, `finance_file`, `finance_project`, `currency` |
| Google Calendar | `calendar_client_id`, `calendar_client_secret`, `calendar_id`, `calendar_show`, `calendar_timezone`, `calendar_default_minutes`, `calendar_sync_minutes` |

---

## 19. The note format

Everything can be edited by hand.

**Project note**
```
---
type: project
status: active
priority: 2
scope: personal
description: "Owning and sailing the boat: maintenance, the yard, trips"
keywords: [boat, marina]
---
## Objectives
- 🎯 Sail confidently single-handed [by:: 2027-06-30]
	- Solo outings [start:: 0] [now:: 3] [target:: 10]
	- Skipper license obtained [type:: yesno] [done:: yes]
	- Boat ready for solo trips [type:: steps]
		- ☑ Autopilot installed
		- ☐ Jacklines rigged

## Planned
- [x] Call the marina [week:: 2026-W49] [est:: 15m] [active:: 20m] ⏳ 2026-12-01 ✅ 2026-12-01
- [ ] Compare 3 yards [week:: 2026-W50] [from:: 2026-W49] 📅 2026-12-11

## Unplanned
- [ ] Fix the bilge pump [week:: 2026-W49] [unplanned:: 2026-W49]

## Backlog
- [ ] Service the winch ⏫

## Notes & ideas
- Sail to the islands next summer

## Done
- [-] Order the old chart [week:: 2026-W48] [reason:: not needed] ❌ 2026-11-27
```

**Week note** (`Tracker/Weeks/2026-W49.md`)
```
## Goals
- 🎯 Book the winter berth [project:: [[Sailing]]] [result:: 100]
- 🎯 Publish the post [project:: [[Blog]]] [result:: 40] [miss:: no-time] [from:: [[2026-W48]]]

## Events
- [x] 14:30 Dentist [event:: abc123] [active:: 1h] ⏳ 2026-12-03 ✅ 2026-12-03
```

**Fields**

| Field | Meaning |
|---|---|
| `[week:: 2026-W49]` | the week a task is planned for |
| `[from:: 2026-W48]` | weeks it was planned for before (still counts there as not done) |
| `[unplanned:: 2026-W49]` | added during that week, outside the plan |
| `[est::]`, `[active::]`, `[passive::]` | estimate, hands-on time, unattended time |
| `[time:: 14:30]`, `[cal:: …]` | set time; the linked calendar event (leave it alone) |
| `[reason:: …]` | why a task was cancelled |
| `[missed:: yes]` | a routine occurrence that was missed |
| `[project:: [[X]]]` | a goal's project |
| `[result:: 0–100]`, `[miss:: …]` | a goal's score and reason, from the review |
| `[event:: id]` | a calendar event you ticked off |
| `[by::]`, `[start::]`, `[now::]`, `[target::]`, `[type::]`, `[done::]` | objectives and key results |

---

## 20. Where your data lives

| Where | What |
|---|---|
| Your project folders | Project notes: tasks, objectives, ideas |
| `Tracker/Weeks/` | Week notes: goals, events, reviews |
| `Tracker/Inbox.md` | The inbox |
| `Tracker/Classified inbox.md` | The model's sorting, waiting for Apply |
| `Tracker/Inbox archive.md` | What the inbox held each time it was applied |
| `Tracker/Config.md` | Settings |
| `Tracker/AI/analysis.json` | Model checks and proposals waiting for you (plan check, OKR check, refine, tasks vs goals, inbox suggestions) |
| `Tracker/AI/descriptions.json` | Description ratings and drafts |
| `Tracker/AI/classified.json` | The inbox lines being classified, and the model's answers |
| `Tracker/AI/classify-feedback.json` | Your inbox corrections and the model's hit rate |
| `Tracker/AI/calendar.json`, `google-calendar-token.json` | Calendar sync state and the Google sign-in (keep the vault private) |
| `Tracker/AI/request.json`, `response.txt` | Hand-over files for the iPhone shortcut |
| `Tracker/Scripts/`, `Views/`, `Commands/` | The tracker itself (replaced on update) |

---

## 21. Troubleshooting

| What you see | What to do |
|---|---|
| A grey code block instead of a dashboard | Dataview → turn on *Enable JavaScript queries* |
| "Can't find Tracker/Scripts/ptrack.js" | The Tracker folder must be at the top level of the vault |
| A button says "Add … under Template hotkeys" | Add that file in Settings → Templater → Template hotkeys |
| Templater: "No active editor" | Open a note (e.g. Home) first |
| "Can't reach the local model … Is Ollama running?" | Start Ollama; check http://localhost:11434 says *Ollama is running* |
| iPhone: "no local model set up for this iPhone" | Set `llm_mobile` (see [On the iPhone](#16-on-the-iphone)) or run it on the Mac |
| iPhone: "the on-device model only sorts the inbox" | Run that check on the Mac, or use `llm_mobile: url` |
| iPhone: "No answers from the shortcut yet" | Run *Tracker Classify* in the Shortcuts app to see its error |
| Calendar: "sign-in has expired" | Run **Sync calendar** on the Mac |
| Calendar: "access_denied" in the browser | Add your Google address as a test user in the Google Cloud console |
| A timed task isn't in the calendar | It needs a day today or later, and must be open; press *Sync* |
| "That task changed since — try again" | The note changed after the page was drawn; the page refreshes, then try again |
| A dialog or ⏱ does nothing | Reload Obsidian; the tracker brings its own dialogs when Obsidian's aren't available |

More in [[Start here]] section 13.
