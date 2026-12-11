// Routines day by day: the week grid and switching one occurrence between done and not done.
suite("routines", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-12"; // Thursday of 2026-W46
  const R = "Projects/personal/Personal routines/Personal routines.md";
  const files = fresh(), app = makeApp(files), env = makeEnv(app, []);
  const has = (re) => re.test(files[R]);
  const btn = (h, date, name) => { // the grid button for a routine's day
    const row = h.split("<tr>").find((r) => r.includes(name) && r.includes("data-rocc"));
    const m = row && [...row.matchAll(/<button class="pt-rcell[^"]*" data-rocc="(\w+)" data-path="([^"]+)" data-line="(\d+)" data-raw="([^"]*)" title="([^"]*)"/g)].find((x) => x[5].startsWith(date));
    return m && { to: m[1], path: m[2].replace(/&amp;/g, "&"), line: m[3], raw: m[4].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&") };
  };
  const week = async () => core.render(app, "week", "Tracker/Weeks/2026-W46.md", {});
  let h = await week();
  check("week note shows the routines day by day", /pt-rgrid/.test(h) && /Day by day/.test(h) && /Inbox zero/.test(h), "");
  const home = await core.render(app, "home", "Tracker/Home.md", { tasks: [] });
  check("Home has the whole week in a fold", /The whole week — mark routines/.test(home), "");

  // Monday's open Inbox zero (not ticked off) → done: ✅ on its own day, Tuesday's occurrence created
  let b = btn(h, "2026-11-09", "Inbox zero");
  check("open past day offers done", b && b.to === "done", JSON.stringify(b));
  await core.routineAction(env, b);
  check("ticked off with ✅ its own day, next one created", has(/- \[x\] Inbox zero .*⏳ 2026-11-09 ✅ 2026-11-09/) && has(/- \[ \] Inbox zero .*⏳ 2026-11-10/), files[R].split("\n").slice(15, 20).join("\n"));
  // done → not done (a past day = missed), and back
  h = await week(); b = btn(h, "2026-11-09", "Inbox zero");
  check("done past day offers missed", b && b.to === "missed", JSON.stringify(b));
  await core.routineAction(env, b);
  check("marked missed, ❌ the day after", has(/- \[-\] Inbox zero .*\[missed:: yes\].*⏳ 2026-11-09.*❌ 2026-11-10/) && !has(/⏳ 2026-11-09 ✅/), "");
  h = await week(); b = btn(h, "2026-11-09", "Inbox zero");
  await core.routineAction(env, b);
  check("missed → done again", has(/- \[x\] Inbox zero \[est:: 20m\] 🔁 every day ⏳ 2026-11-09 ✅ 2026-11-09/) && !/missed/.test(files[R].split("\n").find((l) => l.includes("⏳ 2026-11-09 ✅")) || ""), "");
  check("still exactly one open Inbox zero", files[R].split("\n").filter((l) => /- \[ \] Inbox zero/.test(l)).length === 1, "");
  // a later day: done, then not done again removes the occurrence it created
  h = await week(); b = btn(h, "2026-11-15", "Weekly review");
  check("Sunday's routine shown", !!b, "");
  await core.routineAction(env, b);
  check("Sunday done (✅ today), next Sunday created", has(/- \[x\] Weekly review .*⏳ 2026-11-15 ✅ 2026-11-12/) && has(/- \[ \] Weekly review .*⏳ 2026-11-22/), "");
  h = await week(); b = btn(h, "2026-11-15", "Weekly review");
  check("done later day offers open", b && b.to === "open", JSON.stringify(b));
  await core.routineAction(env, b);
  check("open again, the created occurrence removed", has(/- \[ \] Weekly review 🔁 every week on Sunday ⏳ 2026-11-15$/m) && !has(/⏳ 2026-11-22/), "");
  let err = null;
  h = await week(); b = btn(h, "2026-11-15", "Weekly review");
  try { await core.routineAction(env, Object.assign({}, b, { to: "missed" })); } catch (e) { err = e.message; }
  check("a future day can't be missed", /can't be missed/.test(err || ""), String(err));
  // the grid counts follow
  h = await week();
  check("week card counts the change", /Inbox zero[\s\S]*?✅/.test(h), "");
});
