// Every view renders on the sample vault; priorities; active projects; routine time.
suite("views", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-09";
  const files = fresh(), app = makeApp(files);
  for (const [mode, path] of [["home", "Tracker/Home.md"], ["week", "Tracker/Weeks/2026-W46.md"], ["project", "Projects/personal/Blog/Blog.md"], ["project", "Projects/personal/Personal routines/Personal routines.md"], ["analytics", "Tracker/Analytics.md"], ["projects", "Tracker/Projects.md"], ["active", "Tracker/Active projects.md"], ["classified", "Tracker/Classified inbox.md"]]) {
    let h = "", err = "";
    try { h = await core.render(app, mode, path, { tasks: [] }); } catch (e) { err = String(e.stack || e); }
    check(`renders: ${mode} ${path.split("/").pop()}`, !err && h.length > 100 && !/undefined|NaN/.test(h.replace(/data-[\w-]+="[^"]*"/g, "")), err || (h.match(/.{60}(undefined|NaN).{60}/) || [h.slice(0, 200)])[0]);
  }
  const act = await core.render(app, "active", "Tracker/Active projects.md", {});
  const names = [...act.matchAll(/pt-proj-card[^>]*>\s*<div class="pt-card-head"><a[^>]*>([^<]+)</g)].map((m) => m[1]);
  check("Active projects by priority", JSON.stringify(names) === '["Sailing","Home renovation","Blog","Family trip"]', names);
  const pj = await core.render(app, "project", "Projects/personal/Blog/Blog.md", {});
  check("project page ← / →", /← Home renovation/.test(pj) && /Active projects · 3\/4/.test(pj) && /Family trip →/.test(pj), pj.slice(0, 500));
  const d = await core.loadAll(app);
  const w43 = d.routines.find((x) => x.name === "Inbox zero").weeks.get("2026-W43");
  check("routine time: logged, else the estimate", w43.mins === 35 + 20 * (w43.done - 1), JSON.stringify(w43));
  check("priorities: numbers and old words", core.normPriority("high") === 2 && core.normPriority(5) === 5 && core.normPriority("") === 3, "");
});
// Home: "Any day this week" comes right after Today, not folded away at the bottom
suite("home-anytime", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-10";
  const files = fresh(), app = makeApp(files);
  const d = await core.loadAll(app);
  const cur = d.weekMap.get(d.curId), gp = cur && cur.goals[0] && cur.goals[0].projectPath;
  const tasks = gp ? [{ path: gp, line: 1, text: "Undated focus task [week:: " + d.curId + "]", status: " " }, { path: gp, line: 2, text: "Today task [week:: " + d.curId + "] ⏳ 2026-11-10", status: " " }] : [];
  const h = await core.render(app, "home", null, { tasks });
  const iT = h.indexOf(">Today"), iR = h.indexOf("Routines today"), iA = h.indexOf("Any day this week"), iN = h.indexOf("Next ");
  check("order: Today → Routines today → Any day this week", iT < iR && iR < iA, [iT, iR, iA, iN].join(","));
  check("has a focus project", !!gp, "");
  check("any-day section shown expanded right after Today", iA > iT && (iN < 0 || iA < iN) && !/<details class="pt-anytime"><summary class="pt-sub">Any day/.test(h), h.slice(iT, iT + 1500));
});
// Home: filter the tasks by project
suite("home-filter", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-10";
  const files = fresh(), app = makeApp(files);
  const S = "Projects/personal/Sailing/Sailing.md", B = "Projects/personal/Blog/Blog.md", R = "Projects/personal/Personal routines/Personal routines.md";
  const tasks = [
    { path: S, line: 901, text: "Sail today ⏳ 2026-11-10", status: " " }, { path: S, line: 902, text: "Sail later ⏳ 2026-11-12", status: " " },
    { path: B, line: 903, text: "Blog today ⏳ 2026-11-10", status: " " }, { path: "Tracker/Inbox.md", line: 904, text: "Loose thing 📅 2026-11-11", status: " " },
    { path: R, line: 905, text: "Stretch 🔁 every day ⏳ 2026-11-10", status: " " }];
  const page = (project) => core.render(app, "home", null, { tasks, project });
  const next = (h) => h.slice(h.indexOf("pt-next-week"));
  const nTasks = (h) => (h.match(/<div class="pt-task[ "]/g) || []).length;
  const all = await page(""), s = await page(S), inbox = await page("group:Inbox"), rout = await page(R);
  const opt = (h, re) => (h.match(/<option value="[^"]*"[^>]*>[^<]*<\/option>/g) || []).find((o) => re.test(o)) || "";
  check("no filter: everything, with a dropdown of the projects", ["Sail today", "Blog today", "Loose thing", "Stretch"].every((x) => all.includes(x)) && /selected>All projects/.test(all) && opt(all, /Sailing/) && opt(all, /Blog/) && opt(all, /Inbox/) && !/data-homeall/.test(all), all.slice(all.indexOf("pt-homefilter"), all.indexOf("pt-homefilter") + 900));
  check("Sailing: only its tasks", /Sail today/.test(s) && /Sail later/.test(s) && !/Blog today|Loose thing|Stretch|Routines today/.test(s) && / selected>Sailing/.test(s) && /data-homeall/.test(s), s.slice(s.indexOf("Focus tasks"), s.indexOf("Focus tasks") + 2000));
  check("the number in the dropdown = the tasks shown", Number((opt(s, /Sailing/).match(/\((\d+)\)/) || [])[1]) === nTasks(s), opt(s, /Sailing/) + " vs " + nTasks(s));
  check("next week is filtered too", !/>Blog</.test(next(s)), next(s).slice(0, 800));
  check("tasks without a project: Inbox", /Loose thing/.test(inbox) && !/Sail today|Blog today/.test(inbox), "");
  check("a routine project keeps its routines", /Routines today/.test(rout) && /Stretch/.test(rout) && !/Sail today/.test(rout), "");
  const gone = await core.render(app, "home", null, { tasks: tasks.slice(2), project: "Projects/common/Family trip/Family trip.md" });
  check("picked project without tasks stays in the list", / selected>Family trip \(\d+\)/.test(gone) && /data-homeall/.test(gone), opt(gone, /Family/));
  check("no broken text", ![all, s, inbox, rout, gone].some((h) => /undefined|NaN/.test(h.replace(/data-[\w-]+="[^"]*"/g, ""))), "");
});
