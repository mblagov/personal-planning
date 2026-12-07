// Weekly review: ← Back everywhere, nothing written before Save, Cancel changes nothing.
suite("review", async ({ core, check, fresh, BUNDLE }) => {
  globalThis.TODAY = "2026-11-15";
  const W = "Tracker/Weeks/2026-W46.md";
  const same = (files) => Object.keys(BUNDLE).every((k) => !k.endsWith(".md") || /routines/.test(k) || files[k] === BUNDLE[k]);
  let files = fresh(), app = makeApp(files);
  let env = makeEnv(app, [[/no time spent logged/, "Skip"], [/Sailing.*tasks done/, "Achieved"], [/Sailing: \d+ unfinished/, "Leave"], [/Blog.*tasks done/, "Achieved"], [/Blog: \d+ unfinished/, "Leave"], [/Home renovation.*tasks done/, "Achieved"], [/Home renovation: \d+ unfinished/, "Leave"], [/Wins/, ""], [/got in the way/, ""], [/Energy/, "Skip"], [/Summary/, "No summary"], [/save\?/, "Cancel"]]);
  await core.run(env, "review", "2026-W46", { thenPlan: false });
  check("Cancel at the end → nothing changed", same(files) && !env.log.some((l) => /Tracker:/.test(l)), env.log.join("\n"));
  files = fresh(); app = makeApp(files);
  let snap = null;
  env = makeEnv(app, [
    [/no time spent logged/, "Skip"],
    [/1\/3 · Sailing.*tasks done/, "Partly"], [/Sailing: how far/, null], [/1\/3 · Sailing.*now: Partly/, "Missed"],
    [/Sailing: main reason/, "Blocked"], [/Sailing: \d+ unfinished/, "← Back"], [/Sailing: main reason.*now: Blocked/, "No time"], [/Sailing: \d+ unfinished/, "Return"],
    [/Blog.*tasks done/, "Achieved"], [/Blog: \d+ unfinished/, "Leave"],
    [/Home renovation.*tasks done/, "Partly"], [/Home renovation: how far/, "60"], [/Home renovation: main reason/, "Other"], [/Home renovation: reason/, "contractor sick"], [/Home renovation: \d+ unfinished/, "Plan"],
    [/Wins/, "w1"], [/got in the way/, null], [/Wins/, "w2"], [/got in the way/, "lessons"], [/Energy/, "4"], [/Summary/, "No summary"],
    [/save\?/, "← Back"], [/Summary/, "No summary"], [/save\?/, "Save"]]);
  const sug = env.suggest; env.suggest = async (l, v, q) => { if (/save\?/.test(q) && !snap) snap = Object.assign({}, files); return sug(l, v, q); };
  await core.run(env, "review", "2026-W46", { thenPlan: false });
  check("no errors", !env.log.some((l) => /Tracker:|unexpected/.test(l)), env.log.join("\n"));
  check("nothing written before Save", snap && same(snap), "");
  const goal = (n) => files[W].split("\n").find((l) => l.includes(`[[${n}]]`) && l.includes("🎯"));
  check("answers after Back are the ones saved", /\[result:: 0\].*\[miss:: no-time\]/.test(goal("Sailing")) && /\[result:: 100\]/.test(goal("Blog")) && /\[result:: 60\]/.test(goal("Home renovation")) && /- Wins:: w2/.test(files[W]), goal("Sailing"));
  // done tasks without time spent: logged one by one before the questions (written right away)
  files = fresh(); app = makeApp(files);
  env = makeEnv(app, [[/no time spent logged/, "Log the time"], [/Hands-on time spent/, "45m"], [/Sailing.*tasks done/, null]]);
  await core.run(env, "review", "2026-W46", { thenPlan: false });
  check("review asks for missing time spent first and logs it", /\[active:: 45m\]/.test(Object.values(files).join("\n")) && env.log.some((l) => /Time logged on 1 task/.test(l)), env.log.join("\n"));
  // Obsidian re-indexes an edited note a moment later: getFileCache() is null until then (was: "Cannot read properties of undefined")
  for (const stale of [3, 1000]) {
    files = fresh(); app = makeApp(files);
    const dirty = new Map(), gfc = app.metadataCache.getFileCache;
    app.metadataCache.getFileCache = (f) => { const n = dirty.get(f.path); if (n) { dirty.set(f.path, n - 1); return null; } return gfc(f); };
    const mark = (fn) => async (f, ...a) => { const r = await fn(f, ...a); dirty.set(f.path, stale); return r; };
    app.vault.process = mark(app.vault.process); app.vault.modify = mark(app.vault.modify); app.fileManager.processFrontMatter = mark(app.fileManager.processFrontMatter);
    env = makeEnv(app, [[/no time spent logged/, "Skip"], [/Sailing.*tasks done/, "Missed"], [/Sailing: main reason/, "No time"], [/Sailing: \d+ unfinished/, "Plan"],
      [/Blog.*tasks done/, "Partly"], [/Blog: how far/, "40"], [/Blog: main reason/, "No time"], [/Blog: \d+ unfinished/, "Return"],
      [/Home renovation.*tasks done/, "Achieved"], [/Home renovation: \d+ unfinished/, "Plan"], [/unfinished/, "Plan"], [/unfinished/, "Plan"],
      [/Wins/, "w"], [/got in the way/, ""], [/Energy/, "4"], [/Summary/, "No summary"], [/save\?/, "Save"]]);
    let err = null;
    try { await core.run(env, "review", "2026-W46", { thenPlan: false }); } catch (e) { err = e; }
    check(`review saves while Obsidian is still re-indexing (${stale === 3 ? "briefly" : "for long"})`, !err && /status: reviewed/.test(files[W]) && /\[result:: 40\]/.test(files[W]) && !env.log.some((l) => /Tracker:/.test(l)), String(err) + "\n" + env.log.join("\n"));
  }
  // the review's questions (long goal texts) are shown in full above the choices, not in the one-line search box
  {
    const made = [];
    globalThis.document = { createElement: () => ({ style: {}, textContent: "" }) };
    class SuggestModal { constructor(app) { this.modalEl = { kids: [], prepend: (e) => this.modalEl.kids.unshift(e) }; made.push(this); }
      setPlaceholder(p) { this.ph = p; } open() { this.opened = true; } close() { this.onClose(); } }
    const tenv = core.makeEnv(makeApp(fresh()), { obsidian: { SuggestModal, Platform: { isMobile: false } }, system: {} });
    const long = "1/3 · Sailing: “" + "a very long goal text ".repeat(8) + "” — 2/5 tasks done";
    const p1 = tenv.suggest(["✅ Achieved", "✗ Missed"], ["ok", "miss"], long);
    const m1 = made[0], el = { setText(t) { this.t = t; }, style: {} };
    m1.renderSuggestion(m1.getSuggestions("miss")[0], el);
    m1.close(); m1.onChooseSuggestion(m1.getSuggestions("miss")[0]);
    const v1 = await p1;
    const p2 = tenv.suggest(["a", "b"], [1, 2], "q"); made[1].close(); const v2 = await p2;
    delete globalThis.document;
    check("question shown in full above the choices; pick and Esc work", m1.modalEl.kids[0].textContent === long && m1.opened && el.t === "✗ Missed" && el.style.whiteSpace === "normal" && v1 === "miss" && v2 === null, JSON.stringify({ v1, v2 }));
  }
});
