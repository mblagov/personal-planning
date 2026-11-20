// New project: normal or routine (on its own, or for an existing project in a Routines sub-folder).
suite("newproject", async ({ core, check, fresh }) => {
  globalThis.TODAY = "2026-11-20";
  const files = fresh();
  const app = makeApp(files);
  const run = async (script) => { const env = makeEnv(app, script); await core.run(env, "newProject"); return env; };

  let env = await run([[/What kind/, "Routine project"], [/Whose routines/, "For Sailing"], [/Name of the routine project/, "="]]);
  const P = "Projects/personal/Sailing/Routines/Sailing routines.md";
  check("created in the project's Routines sub-folder", !!files[P], Object.keys(files).filter((k) => /Routines\//.test(k)).join(", ") + "\n" + env.log.join("\n"));
  check("routine properties and title", /^---\ntype: project\nkind: routine\nstatus: active\nscope: personal\ntitle: "Sailing routines"\n/.test(files[P] || ""), files[P]);
  files[P] = (files[P] || "").replace("## Daily\n", "## Daily\n- [ ] Check the bilge [est:: 15m] 🔁 every week on Saturday ⏳ 2026-11-21\n");
  let d = await core.loadAll(app);
  const rp = d.projects.find((p) => p.path === P);
  check("tracked as a routine project named by its title", rp && rp.routine && rp.name === "Sailing routines", JSON.stringify(rp && { routine: rp.routine, name: rp.name }));
  check("its routine is counted", d.routines.some((r) => r.name === "Check the bilge" && r.project === rp), d.routines.map((r) => r.name).join(", "));
  const page = await core.render(app, "project", P, {});
  check("its page renders as a routine page", !/Not a tracked project/.test(page) && /Coming up/.test(page), page.slice(0, 300));
  const sail = await core.render(app, "project", "Projects/personal/Sailing/Sailing.md", {});
  check("Sailing still a normal project", /data-addtask/.test(sail), "");

  env = await run([[/What kind/, "Routine project"], [/Whose routines/, "On its own"], [/Name of the area/, "Health"], [/Which folder/, "Projects/personal"]]);
  check("area on its own: own folder, no title", /^---\ntype: project\nkind: routine\nstatus: active\nscope: personal\ndescription/.test(files["Projects/personal/Health/Health.md"] || ""), env.log.join("\n") + "\n" + Object.keys(files).join(", "));

  env = await run([[/What kind/, "Project —"], [/Project name/, "Garden"], [/One line/, ""], [/Objective/, ""], [/Status/, "Active"], [/Which folder/, "Projects/personal"]]);
  check("normal project unchanged", /## Objectives/.test(files["Projects/personal/Garden/Garden.md"] || "") && !/kind: routine/.test(files["Projects/personal/Garden/Garden.md"] || ""), env.log.join("\n"));

  let err = ""; env = makeEnv(app, [[/What kind/, null]]); await core.run(env, "newProject");
  check("Esc cancels quietly", !env.log.some((l) => /notice: Tracker:/.test(l)), env.log.join("\n"));
});
