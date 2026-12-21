// Finishing a project: properties, open tasks, the Achievements section, reopening.
suite("achievements", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-11"; // Wed of 2026-W46
  const S = "Projects/personal/Sailing/Sailing.md", B = "Projects/personal/Blog/Blog.md", PJ = "Tracker/Projects.md";
  const sec = (f, p, n) => (f[p].split(`## ${n}\n`)[1] || "").split(/\n## /)[0];
  const projects = (app) => core.render(app, "projects", PJ, {});
  let files = fresh(), app = makeApp(files), env = makeEnv(app);
  check("no Achievements section while nothing is finished", !/🏆 Achievements/.test(await projects(app)), "");
  check("button on the project page", /data-proj="done"/.test(await core.render(app, "project", S, {})), "");
  const info = await core.projectDoneInfo(app, S), d0 = await core.loadAll(app);
  const planned0 = d0.sel.get("2026-W46").get(S).here.filter((t) => t.status === " ").length, w0 = d0.weekMap.get("2026-W46").goals.find((g) => g.projectPath === S);
  check("the form knows the open tasks", info.name === "Sailing" && info.open > planned0 && planned0 > 0, JSON.stringify(info));

  // keep: planned tasks go back to the backlog, nothing is lost
  let msg = await core.projectStatusAction(env, "done", S, { achievement: "Berth booked:\nboat out of the water", finished: "2026-11-10", tasks: "keep" });
  check("properties saved", /^status: done$/m.test(files[S]) && /^finished: 2026-11-10$/m.test(files[S]) && /^achievement: .*Berth booked: boat out of the water/m.test(files[S]), files[S].slice(0, 500));
  check("planned tasks back in the backlog", new RegExp(`${planned0} planned task`).test(msg) && /Book the haul-out slot/.test(sec(files, S, "Backlog")) && (await core.projectDoneInfo(app, S)).open === info.open, msg);
  let d = await core.loadAll(app);
  check("the week keeps its record", d.weekMap.get("2026-W46").goals.find((g) => g.projectPath === S).counted.length === w0.counted.length, "");
  let h = await projects(app);
  const win = h.split("🏆 Achievements")[1] || "", before = h.split("🏆 Achievements")[0];
  check("moved to Achievements, by year, out of the tables", /Sailing/.test(win) && /Berth booked/.test(win) && /2026/.test(win) && !/data-path="Projects\/personal\/Sailing\/Sailing.md"/.test(before), before.slice(-400));
  check("gone from Active projects, with a pointer", !/data-name="sailing/.test(await core.render(app, "active", "Tracker/Active projects.md", {})) && /🏆 1 finished/.test(await core.render(app, "active", "Tracker/Active projects.md", {})), "");
  h = await core.render(app, "project", S, {});
  check("project page shows the achievement instead of the button", /🏆 Achieved/.test(h) && /data-proj="reopen"/.test(h) && !/data-proj="done"/.test(h), "");
  const c = core.classifyTasks(d, [{ path: S, line: 1, text: "Left over 📅 2026-11-11", status: " " }, { path: B, line: 1, text: "Still to do 📅 2026-11-11", status: " " }]);
  const shown = [...c.today, ...c.outside].map((t) => t.desc);
  check("its leftover tasks are off Home", !shown.includes("Left over") && shown.includes("Still to do"), shown.join());

  await core.projectStatusAction(env, "edit", S, { achievement: "All set", finished: "2026-11-09" });
  check("edit", /^achievement: All set$/m.test(files[S]) && /^finished: 2026-11-09$/m.test(files[S]), "");
  await core.projectStatusAction(env, "reopen", S);
  check("reopen: active, no finish date", /^status: active$/m.test(files[S]) && !/^finished:/m.test(files[S]) && !/🏆 Achievements/.test(await projects(app)), "");

  // cancel: nothing stays open, repeating tasks don't come back
  files = fresh(); app = makeApp(files); env = makeEnv(app);
  files[B] = files[B].replace("## Backlog\n", "## Backlog\n- [ ] Check the stats 🔁 every week ⏳ 2026-11-13\n");
  const n = (await core.projectDoneInfo(app, B)).open;
  msg = await core.projectStatusAction(env, "done", B, { tasks: "cancel" });
  check("all open tasks cancelled", msg.includes(`${n} open task(s) cancelled`) && !/- \[ \]/.test(files[B]), msg + "\n" + files[B]);
  check("finish date defaults to today, no empty achievement", /^finished: 2026-11-11$/m.test(files[B]) && !/^achievement:/m.test(files[B]), "");

  const snap = files[S];
  for (const [p, a, re] of [[S, { finished: "2027-01-01" }, /future/], [S, { finished: "soon" }, /must look like/], ["Projects/personal/Personal routines/Personal routines.md", {}, /can be finished/]]) {
    let err = ""; try { await core.projectStatusAction(env, "done", p, a); } catch (e) { err = e.message; }
    check(`refused: ${re}`, re.test(err) && files[S] === snap, err);
  }
});
