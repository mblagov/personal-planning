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
    [/1\/3 · Sailing: \d+ unfinished/, "Return"],
    [/1\/3 · Sailing.*tasks done/, "Partly"], [/Sailing: how far/, null], [/1\/3 · Sailing.*now: Partly/, "Missed"],
    [/Sailing: main reason/, "Blocked"], [/Blog: \d+ unfinished/, "← Back"], [/Sailing: main reason.*now: Blocked/, "No time"], [/Blog: \d+ unfinished/, "Leave"],
    [/Blog.*tasks done/, "Achieved"],
    [/Home renovation: \d+ unfinished/, "Plan"], [/Home renovation.*tasks done/, "Partly"], [/Home renovation: how far/, "60"], [/Home renovation: main reason/, "Other"], [/Home renovation: reason/, "contractor sick"],
    [/Wins/, "w1"], [/got in the way/, null], [/Wins/, "w2"], [/got in the way/, "lessons"], [/Energy/, "4"], [/Summary/, "No summary"],
    [/save\?/, "← Back"], [/Summary/, "No summary"], [/save\?/, "Save"]]);
  const sug = env.suggest; env.suggest = async (l, v, q) => { if (/save\?/.test(q) && !snap) snap = Object.assign({}, files); return sug(l, v, q); };
  await core.run(env, "review", "2026-W46", { thenPlan: false });
  check("no errors", !env.log.some((l) => /Tracker:|unexpected/.test(l)), env.log.join("\n"));
  check("nothing written before Save", snap && same(snap), "");
  const goal = (n) => files[W].split("\n").find((l) => l.includes(`[[${n}]]`) && l.includes("🎯"));
  check("answers after Back are the ones saved", /\[result:: 0\].*\[miss:: no-time\]/.test(goal("Sailing")) && /\[result:: 100\]/.test(goal("Blog")) && /\[result:: 60\]/.test(goal("Home renovation")) && /- Wins:: w2/.test(files[W]), goal("Sailing"));
  // the task check comes first: settle each open task, then judge the goal with the score that gives
  {
    globalThis.TODAY = "2026-11-18"; // reviewing W46 late, on Wednesday of W47
    const f = fresh(), a = makeApp(f), S = "Projects/personal/Sailing/Sailing.md";
    f[S] = f[S].replace("Compare quotes from 3 yards [week:: 2026-W46]", "Compare quotes from 3 yards [week:: 2026-W46] [est:: 1h]");
    const e = makeEnv(a, [[/no time spent logged/, "Skip"],
      [/1\/3 · Sailing: 2 unfinished/, "one by one"], [/Sailing · open task 1\/2: “Compare quotes/, "Actually done"], [/Hands-on time spent on “Compare quotes/, "40m"],
      [/Sailing · open task 2\/2: “Book the haul-out/, "← Back"], [/Sailing · open task 1\/2.*now: ✅/, "Actually done"], [/Sailing · open task 2\/2/, "Plan for"],
      [/Sailing.*tasks done/, "Partly"], [/Sailing: how far/, "="], [/Sailing: main reason/, "No time"],
      [/Blog: \d+ unfinished/, "Leave"], [/Blog.*tasks done/, "Achieved"], [/Home renovation: \d+ unfinished/, "Drop"], [/Home renovation.*tasks done/, "Missed"], [/Home renovation: main reason/, "No time"],
      [/Wins/, ""], [/got in the way/, ""], [/Energy/, "Skip"], [/Summary/, "No summary"], [/save\?/, "Save"]]);
    const asked = [];
    const sug = e.suggest; e.suggest = async (l, v, q) => { asked.push([q, l]); return sug(l, v, q); };
    const pr = e.prompt; e.prompt = async (q, def) => { asked.push([q, def]); return pr(q, def); };
    await core.run(e, "review", "2026-W46", { thenPlan: false });
    check("task check: no errors", !e.log.some((l) => /Tracker:|unexpected/.test(l)), e.log.join("\n"));
    const sOut = asked.find(([q]) => /Sailing.*tasks done/.test(q));
    check("outcome after the check shows the new score, best answer first", sOut && /2\/3 tasks done/.test(sOut[0]) && /Partly \(67%/.test(sOut[1][0]), sOut && sOut[0] + " | " + sOut[1].join(" | "));
    check("how far is pre-filled from the score", asked.some(([q, def]) => /Sailing: how far/.test(q) && def === "67") && /\[result:: 67\]/.test(f[W]), "");
    check("done in the review: ✅ on the reviewed week's Sunday, time logged", /- \[x\] Compare quotes from 3 yards .*\[active:: 40m\].*✅ 2026-11-15/.test(f[S]), f[S]);
    check("→ next week", /- \[ \] Book the haul-out slot .*\[week:: 2026-W47\]/.test(f[S]) && /haul-out slot.*\[from:: 2026-W46\]/.test(f[S]), "");
    check("goal carried to next week (not achieved, a task carried)", /Book a winter berth/.test(f["Tracker/Weeks/2026-W47.md"] || ""), "");
    check("drop all → cancelled", !/- \[ \] .*\[week:: 2026-W46\]/.test(Object.keys(f).filter((k) => k.includes("Home renovation")).map((k) => f[k]).join("\n")), "");
    globalThis.TODAY = "2026-11-15";
  }
  // desktop form (env.taskCheck): the choices come back in one go; a task edited meanwhile is skipped with a notice
  {
    const f = fresh(), a = makeApp(f), S = "Projects/personal/Sailing/Sailing.md";
    const e = makeEnv(a, [[/no time spent logged/, "Skip"], [/Sailing.*tasks done/, "Achieved"], [/Blog: \d+ unfinished/, "Leave"], [/Blog.*tasks done/, "Achieved"],
      [/Home renovation: \d+ unfinished/, "Leave"], [/Home renovation.*tasks done/, "Achieved"], [/Wins/, ""], [/got in the way/, ""], [/Energy/, "Skip"], [/Summary/, "No summary"], [/save\?/, "Save"]]);
    let seen = null;
    e.taskCheck = async (grp, choices, o) => {
      e.taskCheck = null; // the other projects go through the pickers
      seen = { grp, choices: Object.assign({}, choices), all: o.preview(Object.fromEntries(grp.open.map((t) => [t.key, "done"]))) };
      const out = {}; grp.open.forEach((t, i) => { out[t.key] = i ? "return" : "drop"; });
      f[S] = f[S].replace("Compare quotes from 3 yards", "Compare quotes from 4 yards"); // edited in the note meanwhile
      return out;
    };
    await core.run(e, "review", "2026-W46", { thenPlan: false });
    check("form: defaults → next week, done everything previews 100%", seen && Object.values(seen.choices).every((c) => c === "carry") && seen.all.pct === 100, JSON.stringify(seen && seen.all));
    check("form: choices written, the edited task left alone and reported", /- \[ \] Book the haul-out slot(?!.*week::)/.test((f[S].split("## Backlog\n")[1] || "")) && /- \[ \] Compare quotes from 4 yards/.test(f[S]) && e.log.some((l) => /1 task\(s\) changed during the review/.test(l)), e.log.slice(-3).join("\n"));
  }
  // done tasks without time spent: logged one by one before the questions (written right away)
  files = fresh(); app = makeApp(files);
  env = makeEnv(app, [[/no time spent logged/, "Log the time"], [/Hands-on time spent/, "45m"], [/Sailing: \d+ unfinished/, null]]);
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
  // the form itself (fake Obsidian Modal): rows, live score, bulk buttons, Next / Back / Cancel
  {
    const made = [];
    const node = (tag) => { const n = { tag, style: {}, kids: [], dataset: {}, attrs: {}, cls: new Set(), on: {}, textContent: "",
      appendChild(k) { this.kids.push(k); return k; }, addEventListener(t, f) { this.on[t] = f; }, setAttribute(k, v) { this.attrs[k] = v; },
      classList: null, querySelectorAll(sel) { const out = []; const walk = (x) => { for (const k of x.kids) { if (sel === "button[data-c]" && k.tag === "button" && k.dataset.c) out.push(k); walk(k); } }; walk(this); return out; } };
      n.classList = { add: (c) => n.cls.add(c), toggle: (c, on) => (on ? n.cls.add(c) : n.cls.delete(c)) }; Object.defineProperty(n.style, "cssText", { set() {}, get() { return ""; } }); return n; };
    globalThis.document = { createElement: node };
    class Modal { constructor() { this.titleEl = { setText: (t) => { this.title = t; } }; this.contentEl = node("div"); made.push(this); } open() {} close() { this.onClose(); } }
    const tenv = core.makeEnv(makeApp(fresh()), { obsidian: { Modal, SuggestModal: class {}, Platform: { isMobile: false } }, system: {} });
    const grp = { title: "1/3 · Sailing", goal: "Book a berth", name: "Sailing", open: [{ key: "a", desc: "A", when: "" }, { key: "b", desc: "B", when: "📅 2026-11-13" }], done: ["C"], moved: [], cancelled: [], counted: 3, doneCount: 1, goalDone: false, def: "carry" };
    const prev = (c) => { const n = Object.values(c).filter((x) => x === "done").length, dr = Object.values(c).filter((x) => x === "drop").length; return { done: 1 + n, counted: 3 - dr, pct: Math.round(100 * (1 + n) / (3 - dr)) }; };
    const find = (m, pred) => { const out = []; const walk = (x) => { for (const k of x.kids || []) { if (pred(k)) out.push(k); walk(k); } }; walk(m.contentEl); return out; };
    let p1 = tenv.taskCheck(grp, { a: "carry", b: "carry" }, { first: true, nextId: "2026-W47", preview: prev });
    let m1 = made[0];
    const rowBtn = (k, c) => find(m1, (x) => x.tag === "button" && x.dataset.k === k && x.dataset.c === c)[0];
    const score = () => find(m1, (x) => /^Score/.test(x.textContent))[0].textContent;
    const s0 = score();
    rowBtn("a", "done").on.click();
    const s1 = score(), pressed = rowBtn("a", "done").cls.has("mod-cta") && !rowBtn("a", "carry").cls.has("mod-cta");
    find(m1, (x) => x.tag === "button" && !x.dataset.k && x.textContent === "✖ Drop")[0].on.click(); // All open: drop
    find(m1, (x) => x.tag === "button" && x.textContent === "Next →")[0].on.click();
    const r1 = await p1;
    const noBack = !find(m1, (x) => x.textContent === "← Back").length;
    p1 = tenv.taskCheck(grp, { a: "carry", b: "carry" }, { first: false, nextId: "2026-W47", preview: prev }); m1 = made[1];
    find(m1, (x) => x.textContent === "← Back")[0].on.click(); const r2 = await p1;
    p1 = tenv.taskCheck(grp, { a: "carry", b: "carry" }, { first: false, nextId: "2026-W47", preview: prev }); m1 = made[2]; m1.close(); const r3 = await p1;
    delete globalThis.document;
    check("form: score updates, one choice per row, All open, Next", /1\/3 done/.test(s0) && /2\/3 done/.test(s1) && pressed && r1.a === "drop" && r1.b === "drop" && noBack && made[0].title === "1/3 · Sailing — 🎯 Book a berth", JSON.stringify({ s0, s1, r1 }));
    check("form: ← Back and Esc", r2 === "back" && r3 === null, String(r2) + String(r3));
  }
});
