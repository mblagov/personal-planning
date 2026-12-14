// Planning next week while running this one: goals, tasks, the Planning view, Home's Next week card,
// calendar events as to-dos, estimates and time tracked.
suite("planning", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-11"; // Wed of 2026-W46; next week = 2026-W47
  const B = "Projects/personal/Blog/Blog.md", S = "Projects/personal/Sailing/Sailing.md";
  const files = fresh(), app = makeApp(files), env = makeEnv(app);
  const sec = (path, name) => (files[path].split(`## ${name}\n`)[1] || "").split(/\n## /)[0];

  // ---- ＋ Add task: plan for a week, scheduled day, deadline, estimate, time
  let msg = await core.addProjectTask(env, B, "Draft the about page", { week: "2026-W47", scheduled: "2026-11-17", due: "2026-11-20", est: "1h30m" });
  check("next week → Planned with week, estimate, ⏳ and 📅", /^- \[ \] Draft the about page \[week:: 2026-W47\] \[est:: 1h30m\] ➕ 2026-11-11 ⏳ 2026-11-17 📅 2026-11-20$/m.test(sec(B, "Planned")), sec(B, "Planned"));
  check("message names next week", /next week \(2026-W47\).*⏳ 2026-11-17.*≈ 1h30m/.test(msg), msg);
  await core.addProjectTask(env, B, "Call the printer", { scheduled: "2026-11-12", time: "14:30" });
  check("time of day kept, backlog", /^- \[ \] Call the printer \[time:: 14:30\] ➕ 2026-11-11 ⏳ 2026-11-12$/m.test(sec(B, "Backlog")) || /Call the printer.*\[time:: 14:30\].*⏳ 2026-11-12/.test(sec(B, "Backlog")), sec(B, "Backlog"));
  for (const [o, re] of [[{ est: "soon" }, /isn't a duration/], [{ time: "14:30" }, /needs a day/], [{ scheduled: "Tue" }, /scheduled day must be a date/]]) {
    let err = ""; try { await core.addProjectTask(env, B, "x", o); } catch (e) { err = e.message; }
    check(`refused: ${JSON.stringify(o)}`, re.test(err), err);
  }
  { // unplanned work: this week, ## Unplanned, [unplanned:: week] — counted as unplanned in analytics
    const f2 = fresh(), app2 = makeApp(f2), env2 = makeEnv(app2);
    const m2 = await core.addProjectTask(env2, B, "Fix the broken RSS feed", { week: "2026-W46", unplanned: true, est: "30m" });
    const un = (f2[B].split("## Unplanned\n")[1] || "").split(/\n## /)[0];
    check("unplanned → ## Unplanned with week and marker", /^- \[ \] Fix the broken RSS feed \[week:: 2026-W46\] \[unplanned:: 2026-W46\] \[est:: 30m\]/m.test(un), f2[B]);
    check("message says unplanned", /this week \(2026-W46\) \(unplanned\)/.test(m2), m2);
    const d2 = await core.loadAll(app2);
    const t2 = [...d2.sel.get("2026-W46").get(B).here].find((t) => /RSS feed/.test(t.text || t.raw || ""));
    check("seen as unplanned in its week", t2 && (t2.unplannedIn || []).includes("2026-W46") && t2.inUnplanned, JSON.stringify(t2 && t2.unplannedIn));
    let err = ""; try { await core.addProjectTask(env2, B, "x", { unplanned: true }); } catch (e) { err = e.message; }
    check("unplanned without a week refused", /belongs to a week/.test(err), err);
  }
  { // ⏭ move a task planned for this week to next week
    const f3 = fresh(), app3 = makeApp(f3), env3 = makeEnv(app3);
    await core.addProjectTask(env3, B, "Fix the comments widget", { week: "2026-W46", scheduled: "2026-11-12", est: "1h" });
    await core.addProjectTask(env3, B, "Answer the reader mail", { week: "2026-W46", unplanned: true });
    let d3 = await core.loadAll(app3);
    const page3 = await core.render(app3, "home", null, { tasks: [] });
    const proj3 = await core.render(app3, "project", B, {});
    check("⏭ shown on this week's tasks", /data-act="nextweek" data-week="2026-W47"/.test(proj3), "");
    const t3 = [...d3.sel.get("2026-W46").get(B).here].find((t) => /comments widget/.test(t.text || t.raw));
    let m3 = await core.planAction(env3, "move", "2026-W47", { path: B, line: t3.line, text: t3.text, scheduled: "2026-11-17" });
    check("moved: week, ⏳ next week, history in from", /^- \[ \] Fix the comments widget \[week:: 2026-W47\] \[est:: 1h\].*⏳ 2026-11-17.*$/m.test(f3[B]) && /Fix the comments widget.*\[from:: 2026-W46\]/.test(f3[B]) && /carried over from 2026-W46/.test(m3), f3[B]);
    d3 = await core.loadAll(app3);
    const u3 = [...d3.sel.get("2026-W46").get(B).here].find((t) => /reader mail/.test(t.text || t.raw));
    await core.planAction(env3, "move", "2026-W47", { path: B, line: u3.line, text: u3.text });
    const pl3 = (f3[B].split("## Planned\n")[1] || "").split(/\n## /)[0];
    check("unplanned task moved into ## Planned for next week, its unplanned mark kept", /Answer the reader mail.*\[week:: 2026-W47\]/.test(pl3) && /reader mail.*\[unplanned:: 2026-W46\]/.test(pl3) && !/reader mail/.test((f3[B].split("## Unplanned\n")[1] || "").split(/\n## /)[0]), f3[B]);
    let e3 = ""; try { await core.planAction(env3, "move", "2026-W47", { path: B, line: 0, text: "nope" }); } catch (e) { e3 = e.message; }
    check("move refused for a missing task", /changed since/.test(e3), e3);
  }
  check("project choices: active first", core.projectChoices(app)[0].label.includes("P"), JSON.stringify(core.projectChoices(app).slice(0, 2)));

  // ---- goals for next week: set, edit (fields kept), remove
  await core.goalAction(env, "set", "2026-W47", { project: B, text: "Publish the about page" });
  const W47 = "Tracker/Weeks/2026-W47.md";
  check("week note created with the goal", /^- 🎯 Publish the about page \[project:: \[\[Blog\]\]\]$/m.test(files[W47] || ""), files[W47]);
  let err = ""; try { await core.goalAction(env, "set", "2026-W47", { project: B, text: "Again" }); } catch (e) { err = e.message; }
  check("one goal per project and week", /already has a goal/.test(err), err);
  let raw = files[W47].split("\n").find((l) => l.includes("🎯"));
  await core.goalAction(env, "edit", "2026-W47", { raw, text: "Publish the about page and the FAQ" });
  check("goal edited, project link kept", /^- 🎯 Publish the about page and the FAQ \[project:: \[\[Blog\]\]\]$/m.test(files[W47]), files[W47]);
  check("goalLineWithText keeps fields and signifiers", core.goalLineWithText("- [ ] 🎯 Old [project:: [[Sailing]]] [from:: [[2026-W45]]] ✅ 2026-11-01", "New") === "- [ ] 🎯 New [project:: [[Sailing]]] [from:: [[2026-W45]]] ✅ 2026-11-01", core.goalLineWithText("- [ ] 🎯 Old [project:: [[Sailing]]] [from:: [[2026-W45]]] ✅ 2026-11-01", "New"));
  await core.goalAction(env, "set", "2026-W47", { project: S, text: "Haul-out booked" });
  raw = files[W47].split("\n").find((l) => l.includes("Haul-out"));
  await core.goalAction(env, "remove", "2026-W47", { raw });
  check("goal removed", !/Haul-out booked/.test(files[W47]), files[W47]);

  // ---- pick a backlog task for next week, send it back
  let d = await core.loadAll(app);
  const bl = d.byPath.get(S).backlog[0];
  msg = await core.planAction(env, "pick", "2026-W47", { project: S, raw: bl.raw });
  check("picked → Planned for W47", new RegExp(`${bl.desc.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.*\\[week:: 2026-W47\\]`).test(sec(S, "Planned")) && /set its estimate/.test(msg), msg + "\n" + sec(S, "Planned"));
  d = await core.loadAll(app);
  const picked = d.sel.get("2026-W47").get(S).here[0];
  await core.planAction(env, "unplan", "2026-W47", { path: picked.path, line: picked.line, text: picked.body });
  check("↩ back to the backlog without [week::]", sec(S, "Backlog").includes(bl.desc) && !new RegExp(`${bl.desc.slice(0, 12)}.*week::`).test(files[S]), sec(S, "Backlog"));
  await core.planAction(env, "pick", "2026-W47", { project: S, raw: (await core.loadAll(app)).byPath.get(S).backlog.find((t) => t.desc === bl.desc).raw });

  // ---- Planning view
  d = await core.loadAll(app);
  const rows = core.planRows(d, "2026-W47");
  check("plan rows: planned projects first", rows[0].goal || rows[0].tasks.length, rows.map((r) => r.p.name).join(","));
  const blog = rows.find((r) => r.p.path === B), sail = rows.find((r) => r.p.path === S);
  check("Blog: goal + 1 task, estimated", blog.goal && blog.open.length === 1 && blog.est === 90 && !blog.noEst.length, JSON.stringify({ e: blog.est, n: blog.open.length }));
  check("Sailing: tasks without goal and without estimate", !sail.goal && sail.noEst.length === 1, "");
  let h = await core.render(app, "planning", "Tracker/Planning.md", {});
  check("planning: next week by default", /pt-tab is-active" data-plantab="2026-W47"/.test(h), h.slice(0, 400));
  check("planning: kpis, goal edit, set goal, add task, backlog pick, unplan", /≈ Estimated/.test(h) && /Capacity/.test(h) && /data-goal="edit"/.test(h) && /data-goal="set"/.test(h) && /data-addtask="1"[^>]*data-week="2026-W47"/.test(h) && /data-plan="pick"/.test(h) && /data-act="unplan"/.test(h), "");
  check("planning: attention for tasks without goal", /Sailing<\/a> <span class="pt-muted">· 1 task\(s\), no goal/.test(h), (h.match(/Needs attention.{0,600}/s) || [""])[0]);
  check("planning: plan check button and the review / plan commands", /data-plancheck="check"/.test(h) && /data-cmd="[^"]*Weekly review/.test(h) && /data-cmd="[^"]*Plan week/.test(h), "");
  check("planning: no undefined", !/undefined|NaN/.test(h.replace(/data-[\w-]+="[^"]*"/g, "")), (h.match(/.{80}(undefined|NaN).{40}/) || [""])[0]);
  h = await core.render(app, "planning", "Tracker/Planning.md", { target: d.curId });
  check("planning: this week tab", /pt-tab is-active" data-plantab="2026-W46"/.test(h), "");

  // ---- plan check: prompt and normalizing the model's answer
  const msgs = core.planMessages(d, "2026-W47", rows, core.capacity(d, "2026-W47"));
  check("prompt has goals, tasks, estimates and capacity", /Goal: Publish the about page and the FAQ/.test(msgs[1].content) && /Draft the about page \(≈1h30m, on 2026-11-17, due 2026-11-20\)/.test(msgs[1].content) && /Real capacity: about/.test(msgs[1].content), msgs[1].content.slice(0, 900));
  const n = core.normalizePlanCheck({ verdict: "needs work", summary: "ok", goals: [{ project: "Blog", problems: ["Two outcomes"], rewrite: "Publish the about page" }, { project: "Nope", problems: ["x"], rewrite: "" }],
    gaps: [{ project: "Sailing", problem: "No goal", tasks: [{ text: "Call the yard", minutes: 20 }, { text: bl.desc, minutes: 10 }] }] }, rows);
  check("normalize: known projects only, dup tasks dropped", n.goals.length === 1 && n.goals[0].raw.includes("about page") && n.gaps[0].tasks.length === 1 && n.gaps[0].tasks[0].minutes === 20, JSON.stringify(n));
  const store = JSON.parse(files["Tracker/AI/analysis.json"] || "{}");
  store["plan:2026-W47"] = Object.assign(n, { hash: "x", created: "now" });
  await app.vault.adapter.write("Tracker/AI/analysis.json", JSON.stringify(store));
  await core.planCheckAction(env, "task-add", "2026-W47", 0, 0);
  check("gap task added to the week with its estimate", /^- \[ \] Call the yard \[week:: 2026-W47\] \[est:: 20m\]/m.test(sec(S, "Planned")), sec(S, "Planned"));
  await core.planCheckAction(env, "goal-apply", "2026-W47", 0);
  check("goal rewrite applied", /^- 🎯 Publish the about page \[project:: \[\[Blog\]\]\]$/m.test(files[W47]), files[W47]);
  h = await core.render(app, "planning", "Tracker/Planning.md", {});
  check("check card shows the rest", /pt-plancheck|data-plancheck="gap-skip"/.test(h) && /the plan changed since/.test(h), "");

  // ---- Home: execution only, Next week card below this week
  h = await core.render(app, "home", null, { tasks: [] });
  check("Home: no planning / review buttons", !/data-cmd="[^"]*Plan week/.test(h) && !/data-cmd="[^"]*Weekly review/.test(h) && !/Needs attention/.test(h), "");
  check("Home: ＋ Add task and Planning link", /data-addtask="1" title/.test(h) && /Planning →/.test(h), "");
  const iThis = h.indexOf(">This week<"), iNext = h.indexOf(">Next week<");
  check("Home: Next week card after this week, with goal and tasks", iThis >= 0 && iNext > iThis && /🎯 Publish the about page/.test(h.slice(iNext)) && /Draft the about page/.test(h.slice(iNext)), h.slice(iNext, iNext + 600));
  check("Home: time tracked this week", /⏱ [\dhm]+ tracked/.test(h), (h.match(/pt-tracked.{0,120}/) || [""])[0]);

  // ---- project page: tasks planned without an estimate
  h = await core.render(app, "project", S, {});
  check("project page: next week tasks without estimate listed", /task\(s\) for next week without an estimate/.test(h), (h.match(/pt-est-check.{0,300}/) || ["none"])[0]);
  h = await core.render(app, "project", B, {});
  check("project page: no warning when all estimated", !/for next week without an estimate/.test(h), "");

  // ---- calendar events as to-dos
  const ev = { id: "abc123", title: "Dentist", date: "2026-11-11", start: 14 * 60 + 30, end: 15 * 60 + 30 };
  await core.setEventDone(app, ev, true, "2026-11-11");
  const W46 = "Tracker/Weeks/2026-W46.md";
  check("ticked event → done line in the week note, before Notes, length as time", /## Events\n- \[x\] 14:30 Dentist \[event:: abc123\] \[active:: 1h\] ⏳ 2026-11-11 ✅ 2026-11-11\n/.test(files[W46]) && files[W46].indexOf("## Events") < files[W46].indexOf("## Notes"), files[W46].slice(-400));
  await core.setEventDone(app, ev, true, "2026-11-11");
  check("ticking twice keeps one line", files[W46].split("[event:: abc123]").length === 2, "");
  d = await core.loadAll(app);
  check("event counted as done and in tracked time", d.eventsDone.has("abc123") && core.weekTracked(d, "2026-W46").events === 60, JSON.stringify(core.weekTracked(d, "2026-W46")));
  const st = { lastSync: new Date().toISOString(), events: {}, cache: { items: [{ id: "abc123", title: "Dentist", date: "2026-11-11", start: 870, end: 930, allDay: false }, { id: "trip", title: "Trip", date: "2026-11-10", endDate: "2026-11-12", allDay: true }] } };
  await app.vault.adapter.write("Tracker/AI/calendar.json", JSON.stringify(st));
  files["Tracker/Config.md"] = files["Tracker/Config.md"].replace('calendar_client_id: ""', 'calendar_client_id: "x"');
  h = await core.render(app, "home", null, { tasks: [] });
  check("Home: event with a ticked checkbox", /<input type="checkbox" class="task-list-item-checkbox pt-event-check"[^>]*data-event="[^"]*abc123[^"]*" checked>/.test(h), (h.match(/pt-event[^]{0,400}/) || [""])[0]);
  check("multi-day all-day event ticked per day", core.eventKey({ id: "trip", allDay: true, date: "2026-11-10", endDate: "2026-11-12" }, "2026-11-11") === "trip@2026-11-11" && /trip@2026-11-11/.test(h), "");
  await core.setEventDone(app, ev, false, "2026-11-11");
  check("untick removes the line", !/abc123/.test(files[W46]), "");

  // ---- tracked time: tasks done outside a week's plan count too
  files[B] = files[B].replace("## Backlog\n", "## Backlog\n- [x] Fix the RSS feed [active:: 40m] ✅ 2026-11-10\n");
  d = await core.loadAll(app);
  const tr = core.weekTracked(d, "2026-W46");
  check("tracked: picked tasks + other done tasks + routines", tr.other === 40 && tr.tasks >= 150 && tr.total === tr.tasks + tr.other + tr.routines + tr.events, JSON.stringify(tr));
  const cap = core.capacity(d, "2026-W47");
  check("capacity from earlier weeks", cap && cap.avg > 0 && cap.weeks >= 1, JSON.stringify(cap));
  h = await core.render(app, "week", W46, {});
  check("week note: Tracked kpi", /⏱ Tracked/.test(h), "");
  { // ↩ postpone a task of this week (already started): to the backlog, still counted in W46 as planned, not done, reason kept
    const f4 = fresh(), app4 = makeApp(f4), env4 = makeEnv(app4);
    const wk = await core.render(app4, "week", "Tracker/Weeks/2026-W46.md", {});
    const row = wk.split(' data-path=').find((r) => r.includes("Book the haul-out slot")) || "";
    check("↩ on the week note for a task planned this week", /data-act="unplan" data-week="2026-W46"/.test(row), row.slice(0, 300));
    let d4 = await core.loadAll(app4);
    const before = d4.weekMap.get("2026-W46").goals.find((g) => g.projectPath === S);
    const t4 = before.here.find((t) => t.desc.startsWith("Book the haul-out"));
    const m4 = await core.planAction(env4, "unplan", "2026-W46", { path: t4.path, line: t4.line, text: t4.body, reason: "yard closed until spring" });
    const bl4 = (f4[S].split("## Backlog\n")[1] || "").split(/\n## /)[0];
    check("postponed → Backlog, week and ⏳ removed, [from:: 2026-W46]", /- \[ \] Book the haul-out slot \[from:: 2026-W46\]$/m.test(bl4), bl4);
    check("reason kept as a note under it", /Book the haul-out slot.*\n\s+- postponed 2026-11-11 \(2026-W46\): yard closed until spring/.test(bl4), bl4);
    check("message says it still counts", /counts as planned, not done, in 2026-W46/.test(m4), m4);
    d4 = await core.loadAll(app4);
    const after = d4.weekMap.get("2026-W46").goals.find((g) => g.projectPath === S);
    check("W46 still counts it as planned (not done)", after.counted.length === before.counted.length && after.doneCount === before.doneCount && after.carriedOut.some((t) => t.desc.startsWith("Book the haul-out")), `${before.counted.length} → ${after.counted.length}`);
  }
});
