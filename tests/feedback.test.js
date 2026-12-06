// Classified inbox: change an item's kind and destination, log the corrections at Apply, use them in the prompt,
// and ask the model for better descriptions and rules from them.
suite("feedback", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-13";
  const files = fresh(), app = makeApp(files);
  const CI = "Tracker/Classified inbox.md";
  const ans = (extra) => Object.assign({ kind: "task", project: "P1", topic: "none", new_topic: "", amount: 0, currency: "", date: "", category: "", priority: "medium", confidence: 0.9, due: "" }, extra || {});
  let bodies = [];
  const env = makeEnv(app);
  env.request = async (o) => {
    const b = JSON.parse(o.body); bodies.push(b);
    const u = b.messages[1].content;
    let a;
    if (/^Items:/m.test(u)) { const n = (u.match(/^\d+\. "/gm) || []).length; a = { items: Array.from({ length: n }, (_, i) => ans({ n: i + 1 })) }; }
    else if (/^Notes:/m.test(u)) a = { items: [] };
    else a = ans();
    return { status: 200, text: JSON.stringify({ message: { content: JSON.stringify(a) } }) };
  };
  await core.run(env, "classify");
  const snap = JSON.parse(files["Tracker/AI/classified.json"]);
  check("the model's answers are kept with the review", snap.model && snap.model.length >= 5 && snap.model.every((m) => m.kind === "task" && m.conf === 0.9), JSON.stringify(snap.model));
  const P1 = snap.model[0].to;

  // ✎: the masts question is a Sailing task; the post idea is an idea for the Blog; insurance → a new reference note
  let recs = core.parseReview(files[CI]);
  const idx = (re) => recs.findIndex((r) => re.test(r.body));
  const ch = core.classifyChoices(app);
  const sailing = ch.projects.find(([, l]) => /Sailing/.test(l))[0], blog = ch.projects.find(([, l]) => /Blog/.test(l))[0];
  let m = await core.changeClassified(env, idx(/masts/), { body: recs[idx(/masts/)].body, kind: "task", project: sailing });
  check("change: message", /task → Sailing/.test(m), m);
  recs = core.parseReview(files[CI]);
  await core.changeClassified(env, idx(/weekly reviews/), { body: recs[idx(/weekly reviews/)].body, kind: "idea", project: blog });
  recs = core.parseReview(files[CI]);
  await core.changeClassified(env, idx(/car insurance/), { body: recs[idx(/car insurance/)].body, kind: "reference", newName: "Car" });
  recs = core.parseReview(files[CI]);
  const ideas = files[CI].split("## Ideas")[1].split("## References")[0], refs = files[CI].split("## References")[1].split("## Spendings")[0];
  check("idea moved to ## Ideas with its project", /- 💡 Idea: post about weekly reviews.*\[to:: \[\[Blog\]\]\]/.test(ideas), files[CI]);
  check("reference: new note", /- 📎 Renew car insurance.*\[to:: \[\[Car\]\]\] \[new:: reference note\]/.test(refs), refs);
  let err = ""; try { await core.changeClassified(env, 0, { body: "- nope", kind: "task" }); } catch (e) { err = e.message; }
  check("stale line refused", /changed/.test(err), err);
  const page = await core.render(app, "classified", CI, {});
  check("view lists items with ✎", (page.match(/data-cls="/g) || []).length === recs.length && /🧪 Learning from your corrections/.test(page), "");

  // Apply → corrections logged (only the ones that differ)
  const env2 = makeEnv(app, [[/Apply:/, "✔ Apply"]]);
  await core.run(env2, "applyInbox");
  const fb = JSON.parse(files["Tracker/AI/classify-feedback.json"]);
  const c = fb.corrections.map((x) => `${x.text}: ${x.model.kind}/${x.model.to} → ${x.you.kind}/${x.you.to}`);
  check("3 corrections logged, the rest counted as right", fb.corrections.length === 3 && fb.runs[0].corrected === 3 && fb.runs[0].total >= 5, c.join("\n") + JSON.stringify(fb.runs));
  check("correction content", c.some((x) => /masts.*task\/.* → task\/Sailing/.test(x)) && c.some((x) => /weekly reviews.*→ idea\/Blog/.test(x)) && c.some((x) => /insurance.*→ reference\/Car/.test(x)), c.join("\n"));
  check("apply notice mentions it", env2.log.some((l) => /3 correction\(s\) logged/.test(l)), env2.log.join("\n"));

  // next run: the corrections are in the prompt, with your extra rules
  files["Tracker/Inbox.md"] = files["Tracker/Inbox.md"].replace(/(## Queue\n)/, "$1- [ ] Check the forestay tension\n");
  if (!/forestay/.test(files["Tracker/Inbox.md"])) files["Tracker/Inbox.md"] += "\n- [ ] Check the forestay tension\n";
  files["Tracker/Config.md"] = files["Tracker/Config.md"].replace(/^---\n/, "---\nllm_inbox_rules:\n  - Anything about the boat is a Sailing task\n");
  bodies = [];
  await core.run(env, "classify");
  const u = bodies.map((b) => b.messages[1].content).join("\n");
  check("prompt: earlier corrections as examples", /corrected these earlier sortings/.test(u) && /"Ask the yard if they store masts indoors" → task, Sailing \(not task, /.test(u), u.slice(0, 3000));
  check("prompt: your extra rule", /^- Anything about the boat is a Sailing task$/m.test(u), "");

  // suggestions from the corrections
  const env3 = makeEnv(app); let fbBody = null;
  env3.request = async (o) => {
    fbBody = JSON.parse(o.body);
    const ids = fbBody.format.properties.descriptions.items.properties.id.enum;
    const pSail = (fbBody.messages[1].content.match(/^(P\d+) — Sailing/m) || [])[1];
    return { status: 200, text: JSON.stringify({ message: { content: JSON.stringify({ summary: "Boat jobs go to the first project.", descriptions: [{ id: pSail, problem: "no mention of the yard", description: "Owning and sailing the boat: maintenance, the yard, trips", keywords: ["yard", "mast"] }, { id: "P999", problem: "x", description: "y", keywords: [] }], rules: [{ rule: "Questions to the boatyard are Sailing tasks", why: "masts" }] }) } }) };
  };
  m = await core.feedbackAction(env3, "analyze");
  check("analysis: prompt has the corrections and descriptions", /model: task, .* → person: task, Sailing/.test(fbBody.messages[1].content) && /Reference notes:/.test(fbBody.messages[1].content), fbBody.messages[1].content.slice(-1500));
  check("analysis: unknown ids dropped", /1 description change\(s\), 1 rule\(s\)/.test(m), m);
  const p2 = await core.render(app, "classified", CI, {});
  check("card shows the suggestions with Apply", /data-fb="desc-apply"/.test(p2) && /data-fb="rule-apply"/.test(p2) && /Project Sailing/.test(p2) && /pt-diff-new/.test(p2), p2.slice(p2.indexOf("🧪"), p2.indexOf("🧪") + 1500));
  await core.feedbackAction(env3, "desc-apply", 0);
  const S = "Projects/personal/Sailing/Sailing.md";
  check("description and keywords written to the project's properties", /description: .*Owning and sailing the boat/.test(files[S]) && /- yard/.test(files[S]) && /- mast/.test(files[S]), files[S].slice(0, 400));
  await core.feedbackAction(env3, "rule-apply", 0);
  check("rule added to Config", /llm_inbox_rules:\n(  - .*\n)*  - Questions to the boatyard are Sailing tasks/.test(files["Tracker/Config.md"]), files["Tracker/Config.md"].slice(0, 400));
  check("all handled → suggestions cleared", !JSON.parse(files["Tracker/AI/analysis.json"])["classify-feedback"], "");
  await core.feedbackAction(env3, "rule-remove", 0);
  check("rule removed", !/Anything about the boat/.test(files["Tracker/Config.md"]) && /Questions to the boatyard/.test(files["Tracker/Config.md"]), files["Tracker/Config.md"].slice(0, 400));
});
