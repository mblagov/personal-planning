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
