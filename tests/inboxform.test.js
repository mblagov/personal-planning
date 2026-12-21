// Apply inbox: one form with every classified item — change its project / reference note / kind before filing.
suite("inboxform", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-13";
  const files = fresh(), app = makeApp(files);
  const CI = "Tracker/Classified inbox.md";
  const ans = (extra) => Object.assign({ kind: "task", project: "P1", topic: "none", new_topic: "", amount: 0, currency: "", date: "", category: "", priority: "medium", confidence: 0.9, due: "" }, extra || {});
  const env = makeEnv(app);
  env.request = async (o) => {
    const u = JSON.parse(o.body).messages[1].content;
    let a;
    if (/^Items:/m.test(u)) { const n = (u.match(/^\d+\. "/gm) || []).length; a = { items: Array.from({ length: n }, (_, i) => ans({ n: i + 1 })) }; }
    else if (/^Notes:/m.test(u)) a = { items: [] };
    else a = ans();
    return { status: 200, text: JSON.stringify({ message: { content: JSON.stringify(a) } }) };
  };
  await core.run(env, "classify");
  const recs = core.parseReview(files[CI]);
  check("fixture: several items, all to one project", recs.length >= 4, recs.map((r) => r.body).join("\n"));

  // the form's data: one row per item (not spendings), projects and reference notes to pick from
  let seen = null;
  const env2 = makeEnv(app, [[/Apply:/, "✔ Apply"]]);
  env2.classifyForm = async (data) => {
    seen = data;
    const row = (re) => data.rows.find((r) => re.test(r.text));
    const opt = (re) => data.options.find((o) => re.test(o.label)).value;
    const masts = row(/masts/), post = row(/weekly reviews/), ins = row(/car insurance/);
    return data.rows.map((r) => r === masts ? { i: r.i, kind: r.kind, value: opt(/^Sailing/) }
      : r === post ? { i: r.i, kind: "idea", value: opt(/^Blog/) }
      : r === ins ? { i: r.i, kind: "task", value: opt(/Leave in the inbox/) }
      : { i: r.i, kind: r.kind, value: r.value });
  };
  await core.run(env2, "applyInbox");
  check("form shown with a row per item", seen && seen.rows.length === recs.filter((r) => r.kind !== "spending").length, seen && seen.rows);
  check("options: projects, reference notes, choose later / leave / delete", seen && seen.options.some((o) => o.group === "project" && /Sailing/.test(o.label)) && seen.options.some((o) => o.value === "ask") && seen.options.some((o) => o.value === "leave") && seen.options.some((o) => o.value === "delete"), seen && seen.options.map((o) => o.label));
  check("rows start at the model's destination", seen && seen.rows.every((r) => r.value !== "ask"), seen && seen.rows);
  const S = "Projects/personal/Sailing/Sailing.md", B = Object.keys(files).find((k) => /\/Blog\.md$/.test(k));
  check("changed project: filed into Sailing", /masts/.test(files[S]), files[S]);
  check("changed kind + project: idea in Blog's notes", B && /💡 Idea: post about weekly reviews/.test(files[B]), B && files[B]);
  check("left in the inbox", /car insurance/.test(files["Tracker/Inbox.md"]), files["Tracker/Inbox.md"]);
  const fb = JSON.parse(files["Tracker/AI/classify-feedback.json"] || "{}");
  check("form changes are logged as corrections", (fb.corrections || []).length === 2, fb.corrections);

  // pure helpers: a reference note picked for a task makes it a reference; choose later → asked next
  const rs = [{ kind: "task", body: "Book the ferry", fields: {}, sub: [], dest: { type: "project", path: S, name: "Sailing" } },
    { kind: "reference", body: "Ferry times", fields: {}, sub: [], dest: null }];
  const data = core.classifyFormData(rs, [{ path: S, name: "Sailing", status: "active", priority: 1 }], [{ path: "References/Travel.md", name: "Travel" }]);
  core.applyClassifyForm(rs, data, [{ i: 0, kind: "task", value: "r:References/Travel.md" }, { i: 1, kind: "reference", value: `p:${S}` }]);
  check("task → reference note makes it a reference", rs[0].kind === "reference" && rs[0].dest.type === "note", rs[0]);
  check("reference → project makes it an idea", rs[1].kind === "idea" && rs[1].dest.path === S, rs[1]);
  core.applyClassifyForm(rs, data, [{ i: 0, kind: "reference", value: "ask" }]);
  check("choose later clears the destination", rs[0].dest === null, rs[0]);

  // Cancel in the form changes nothing
  files["Tracker/Inbox.md"] += "\n- [ ] Buy a new winch handle\n";
  await core.run(env, "classify");
  const before = files["Tracker/Inbox.md"];
  const env3 = makeEnv(app); env3.classifyForm = async () => "cancel";
  await core.run(env3, "applyInbox");
  check("cancel: inbox unchanged, review kept", files["Tracker/Inbox.md"] === before && files["Tracker/AI/classified.json"], "");
  // the modal itself (fake Obsidian Modal): kind + destination dropdowns, the destination fixes the kind, filter, Next / Cancel
  {
    const made = [];
    const node = (tag) => { const n = { tag, style: {}, kids: [], dataset: {}, on: {}, textContent: "", value: "", label: "", type: "", placeholder: "", className: "",
      appendChild(k) { this.kids.push(k); return k; }, addEventListener(t, f) { this.on[t] = f; }, classList: { add() {} } };
      Object.defineProperty(n.style, "cssText", { set() {}, get() { return ""; } }); return n; };
    globalThis.document = { createElement: node };
    class Modal { constructor() { this.titleEl = { setText: (t) => { this.title = t; } }; this.modalEl = { style: {} }; this.contentEl = node("div"); made.push(this); } open() {} close() { this.onClose(); } }
    const tenv = core.makeEnv(makeApp(fresh()), { obsidian: { Modal, SuggestModal: class {}, Platform: { isMobile: false } }, system: {} });
    const data = { spendings: 1, rows: [{ i: 0, kind: "task", text: "Book the ferry", value: "p:S", note: "" }, { i: 2, kind: "reference", text: "Ferry times", value: "ask", note: "no destination yet" }],
      options: [{ value: "p:S", label: "Sailing", group: "project" }, { value: "r:T", label: "Travel", group: "ref" }, { value: "ask", label: "❓ Choose later", group: "other" }] };
    const find = (m, pred) => { const out = []; const walk = (x) => { for (const k of x.kids || []) { if (pred(k)) out.push(k); walk(k); } }; walk(m.contentEl); return out; };
    let p = tenv.classifyForm(data), m = made[0];
    const sels = find(m, (x) => x.tag === "select");
    const groups = find(m, (x) => x.tag === "optgroup").map((g) => g.label).join(",");
    sels[1].value = "r:T"; sels[1].on.change(); // task → a reference note
    const kindAfter = sels[0].value;
    sels[3].value = "p:S"; sels[3].on.change(); // reference → a project
    const filter = find(m, (x) => x.tag === "input")[0]; filter.value = "times"; filter.on.input();
    const boxes = find(m, (x) => x.tag === "div" && x.kids.some((k) => k.textContent === "Book the ferry"));
    find(m, (x) => x.tag === "button" && x.textContent === "Next →")[0].on.click();
    const r = await p;
    p = tenv.classifyForm(data); find(made[1], (x) => x.tag === "button" && /^Cancel/.test(x.textContent))[0].on.click(); const r2 = await p;
    p = tenv.classifyForm(data); made[2].close(); const r3 = await p;
    delete globalThis.document;
    check("modal: dropdowns grouped, destination fixes the kind, answers", groups === "Projects,Reference notes,Other,Projects,Reference notes,Other" && kindAfter === "reference" && r[0].value === "r:T" && r[0].kind === "reference" && r[1].value === "p:S" && r[1].kind === "idea" && r[1].i === 2, JSON.stringify({ groups, kindAfter, r }));
    check("modal: filter hides other rows; Cancel and Esc", boxes[0].style.display === "none" && r2 === "cancel" && r3 === null, JSON.stringify({ d: boxes[0] && boxes[0].style.display, r2, r3 }));
  }
});
