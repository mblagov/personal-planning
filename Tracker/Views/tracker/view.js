// Dataview view: await dv.view("Tracker/Views/tracker", {mode: "home" | "planning" | "week" | "project" | "analytics" | "projects"})
const CORE_PATH = "Tracker/Scripts/ptrack.js";
const WEEKS_PREFIX = "Tracker/Weeks/";
const obsApp = dv.app || window.app;

async function loadCore() {
  const file = obsApp.vault.getAbstractFileByPath(CORE_PATH);
  if (!file) throw new Error(`Can't find ${CORE_PATH}. The Tracker folder must be at the root of your vault.`);
  const key = `${file.path}:${file.stat.mtime}`;
  if (window.__ptrackCore && window.__ptrackCore.key === key) return window.__ptrackCore.core;
  const src = await obsApp.vault.read(file);
  const mod = { exports: {} };
  new Function("module", "exports", src)(mod, mod.exports);
  window.__ptrackCore = { key, core: mod.exports.core };
  return mod.exports.core;
}

/** Tasks completed (✅ date) outside the week notes, per ISO week — "done outside goals". Routines are scored on their own. */
function completionsByWeek(isRoutine) {
  const out = {};
  try {
    for (const t of dv.pages().file.tasks) {
      if (!t.completed || !t.completion || String(t.path).startsWith(WEEKS_PREFIX)) continue;
      if (isRoutine && isRoutine(String(t.path))) continue;
      if (/\[week::/.test(String(t.text || ""))) continue; // picked for a week → counted under its goal
      const iso = typeof t.completion.toISODate === "function" ? t.completion.toISODate() : String(t.completion).slice(0, 10);
      const id = window.moment(iso, "YYYY-MM-DD").format("GGGG-[W]WW");
      out[id] = (out[id] || 0) + 1;
    }
  } catch (e) { return null; }
  return out;
}
/** All open tasks in the vault, from Dataview's index. */
function openTasks() {
  const out = [];
  for (const t of dv.pages().file.tasks) {
    if (t.status !== " " && t.status !== "/") continue;
    out.push({ path: String(t.path), line: t.line, text: String(t.text || "").split("\n")[0], status: t.status });
  }
  return out;
}

function tasksApi() {
  const p = obsApp.plugins && obsApp.plugins.plugins && obsApp.plugins.plugins["obsidian-tasks-plugin"];
  return p && p.apiV1 ? p.apiV1 : null;
}
function notify(msg) {
  if (obsidian && obsidian.Notice) { new obsidian.Notice(msg, 6000); return; }
  try { // same markup as Obsidian's notices
    let c = document.body.querySelector(".notice-container");
    if (!c) { c = document.createElement("div"); c.className = "notice-container"; document.body.appendChild(c); }
    const n = document.createElement("div"); n.className = "notice"; n.textContent = msg;
    n.addEventListener("click", () => n.remove());
    c.appendChild(n); setTimeout(() => n.remove(), 6000);
  } catch (e) { root.insertAdjacentHTML("afterbegin", `<div class="pt-error">${msg}</div>`); }
}
/** Find the task's line again (the file may have changed since Dataview indexed it). */
function locate(lines, line, text) {
  const key = text.length > 40 ? text.slice(0, 40) : text;
  const has = (l) => l !== undefined && /^\s*(?:[-*+]|\d+[.)])\s+\[.\]/.test(l) && (l.includes(text) || (key.length >= 8 && l.includes(key)));
  if (has(lines[line])) return line;
  for (let d = 1; d < 50; d++) { if (has(lines[line - d])) return line - d; if (has(lines[line + d])) return line + d; }
  return lines.findIndex(has);
}
async function changeLine(row, fn) {
  const path = row.dataset.path, line = Number(row.dataset.line), text = row.dataset.text;
  const file = obsApp.vault.getAbstractFileByPath(path);
  if (!file) return false;
  const lines = (await obsApp.vault.read(file)).split("\n");
  const i = locate(lines, line, text);
  if (i < 0) { notify("Couldn't find that task any more — it may have been edited."); return false; }
  const next = await fn(lines[i], path);
  if (next === null || next === undefined || next === lines[i]) return false;
  await obsApp.vault.process(file, (c) => {
    const ls = c.split("\n");
    const j = locate(ls, i, text);
    if (j >= 0) ls.splice(j, 1, ...String(next).split("\n"));
    return ls.join("\n");
  });
  // the row now points at the changed line (for a recurring task: the line that was ticked)
  const mine = String(next).split("\n").find((l) => !/^\s*[-*+]\s+\[[ /]\]/.test(l)) || String(next).split("\n")[0];
  row.dataset.text = mine.replace(/^\s*(?:[-*+]|\d+[.)])\s+\[.\]\s*/, "");
  return true;
}

let obsidian = null;
try { obsidian = require("obsidian"); } catch (e) { /* some Obsidian builds don't expose it to Dataview views */ }
/** Stand-in for obsidian.Modal (same markup and classes, so it looks native) for when require("obsidian") fails. */
class PtModal {
  constructor() {
    const mk = (cls) => { const e = document.createElement("div"); e.className = cls; return e; };
    this.containerEl = mk("modal-container mod-dim");
    const bg = mk("modal-bg"); bg.style.opacity = "0.85";
    this.modalEl = mk("modal");
    const x = mk("modal-close-button");
    this.titleEl = mk("modal-title");
    this.contentEl = mk("modal-content");
    this.modalEl.append(x, this.titleEl, this.contentEl);
    this.containerEl.append(bg, this.modalEl);
    bg.addEventListener("click", () => this.close());
    x.addEventListener("click", () => this.close());
    this.onKey = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); this.close(); } };
    this.onClose = () => {};
  }
  open() { document.body.appendChild(this.containerEl); document.addEventListener("keydown", this.onKey, true); }
  close() {
    if (!this.containerEl.isConnected) return;
    document.removeEventListener("keydown", this.onKey, true);
    this.containerEl.remove();
    this.onClose();
  }
}
const Modal = (obsidian && obsidian.Modal) || (typeof document !== "undefined" ? PtModal : null);

/* ---- Updating in place: only the parts of the page that changed are replaced, so the scroll position,
   open sections, the clicked card and typed filters stay. Also used when Dataview re-runs the view after a file changes. */
// <morph>
function cardKey(el) {
  const c = el.closest && el.closest(".pt-card");
  if (!c) return "";
  if (c.dataset.key) return c.dataset.key;
  const a = c.querySelector("a.pt-link"), h = c.querySelector(".pt-h");
  return (a && a.dataset.href) || (h && h.textContent) || "";
}
/** Stable name of a <details> section: its card + its summary without counts. */
function detailsKey(d) {
  const s = d.querySelector("summary");
  return cardKey(d) + "|" + (d.className || "") + "|" + (s ? s.textContent.replace(/\d+/g, "").replace(/\s+/g, " ").trim() : "");
}
/** Identity used to match old and new nodes: task rows by note + text, cards by their project/title. */
function nodeKey(n) {
  if (n.nodeType !== 1) return null;
  if (n.dataset.key) return n.dataset.key;
  if (n.classList.contains("pt-task")) return "task|" + (n.dataset.path || "") + "|" + (n.dataset.text || "");
  if (n.classList.contains("pt-card")) { const k = cardKey(n); return k ? "card|" + k : null; }
  if (n.tagName === "DETAILS") return "details|" + detailsKey(n);
  return null;
}
function syncAttrs(a, b) {
  const keepOpen = (name) => name === "open" && a.tagName === "DETAILS";
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !keepOpen(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (!keepOpen(name) && a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.tagName === "INPUT") {
    if (a.type === "checkbox" || a.type === "radio") a.checked = b.hasAttribute("checked");
    else if (b.hasAttribute("value") && a !== document.activeElement) a.value = b.getAttribute("value");
  }
  if (a.tagName === "BUTTON" || a.tagName === "SELECT" || a.tagName === "INPUT") a.disabled = b.hasAttribute("disabled");
}
function morphChildren(a, b) {
  const olds = [...a.childNodes], used = new Set(), byKey = new Map();
  for (const n of olds) { const k = nodeKey(n); if (k !== null && !byKey.has(k)) byKey.set(k, n); }
  let free = 0; // next old unkeyed node to try, in order
  const final = [...b.childNodes].map((m) => {
    const k = nodeKey(m);
    let n = null;
    if (k !== null) { const c = byKey.get(k); if (c && !used.has(c) && c.nodeName === m.nodeName) n = c; }
    else {
      for (let i = free; i < olds.length; i++) {
        const c = olds[i];
        if (!used.has(c) && nodeKey(c) === null && c.nodeName === m.nodeName) { n = c; free = i + 1; break; }
      }
    }
    if (!n) return m;
    used.add(n);
    if (n.nodeType === 1) { if (!n.isEqualNode(m)) morph(n, m); }
    else if (n.nodeValue !== m.nodeValue) n.nodeValue = m.nodeValue;
    return n;
  });
  final.forEach((n, i) => { if (a.childNodes[i] !== n) a.insertBefore(n, a.childNodes[i] || null); });
  while (a.childNodes.length > final.length) a.removeChild(a.lastChild);
}
function morph(a, b) { syncAttrs(a, b); morphChildren(a, b); }
/** Replace root's content with html, touching only what changed. */
function patchHtml(root, html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  morphChildren(root, tpl.content);
}
// </morph>
/** Dialog for the estimate and the time spent. Resolves {est, active, passive} in minutes (null = clear), or null when cancelled. */
function timeDialog(core, title, text, hint) {
  return new Promise((resolve) => {
    if (!Modal) { resolve(null); return; }
    const cur = core.timeOf(text);
    const modal = new Modal(obsApp);
    let result = null;
    modal.titleEl.setText(`⏱ ${title}`);
    const el = modal.contentEl;
    el.addClass("pt-time-modal");
    const field = (key, label, sub, quick) => `<div class="pt-time-field"><label><b>${label}</b><span class="pt-muted">${sub}</span></label>
      <div class="pt-time-input"><input type="text" data-k="${key}" placeholder="e.g. 45m, 1h30m" value="${core.fmtDur(cur[key])}">${quick ? ["15m", "30m", "1h", "2h"].map((q) => `<button class="pt-mini" data-add="${key}" data-q="${q}">+${q}</button>`).join("") : ""}</div></div>`;
    el.innerHTML = (hint ? `<div class="pt-muted pt-hint">${hint}</div>` : "")
      + field("est", "≈ Estimate", "hands-on time you expect", false)
      + field("active", "⏱ Active", "hands-on time spent", true)
      + field("passive", "⌛ Passive", "time it took without you: waiting, drying, uploading…", true)
      + `<div class="pt-actions"><button class="mod-cta" data-save="1">Save</button><button data-cancel="1">Cancel</button></div>`;
    const input = (k) => el.querySelector(`input[data-k="${k}"]`);
    el.querySelectorAll("button[data-add]").forEach((b) => b.addEventListener("click", () => {
      const inp = input(b.dataset.add);
      inp.value = core.fmtDur((core.parseDur(inp.value) || 0) + core.parseDur(b.dataset.q));
    }));
    const save = () => {
      const out = {};
      for (const k of ["est", "active", "passive"]) {
        const inp = input(k), v = inp.value.trim(), m = v ? core.parseDur(v) : null;
        if (v && m === null) { inp.addClass("pt-bad"); inp.focus(); return; }
        out[k] = m;
      }
      result = out; modal.close();
    };
    el.querySelector("[data-save]").addEventListener("click", save);
    el.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
    el.querySelectorAll("input").forEach((inp) => inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); save(); } }));
    modal.onClose = () => resolve(result);
    modal.open();
    setTimeout(() => (input(cur.est ? "active" : "est") || {}).focus && input(cur.est ? "active" : "est").focus(), 30);
  });
}

/** Confirm a cancellation, with an optional reason. Resolves the reason ("" = none), or null when the user keeps the task. */
function cancelDialog(title) {
  return new Promise((resolve) => {
    if (!Modal) { resolve(window.confirm(`Cancel “${title}”?`) ? "" : null); return; }
    const modal = new Modal(obsApp);
    let result = null;
    modal.titleEl.setText(`✖ Cancel “${title}”?`);
    const el = modal.contentEl;
    el.addClass("pt-time-modal");
    el.innerHTML = `<div class="pt-muted pt-hint">It won't count as done or as planned, leaves your lists and moves to “Done” as cancelled. Analytics counts it as cancelled.</div>
      <div class="pt-time-field"><label><b>Reason</b><span class="pt-muted">optional</span></label><div class="pt-time-input"><input type="text" data-k="reason" placeholder="e.g. not needed any more"></div></div>
      <div class="pt-actions"><button class="mod-warning" data-ok="1">Cancel task</button><button data-keep="1">Keep it</button></div>`;
    const inp = el.querySelector("input");
    const ok = () => { result = inp.value.trim(); modal.close(); };
    el.querySelector("[data-ok]").addEventListener("click", ok);
    el.querySelector("[data-keep]").addEventListener("click", () => modal.close());
    inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); ok(); } });
    modal.onClose = () => resolve(result);
    modal.open();
    setTimeout(() => inp.focus(), 30);
  });
}
/** Ask for a time of day. Resolves "14:30" / "14:30-15:30", "" for any time, or null when cancelled. */
function clockDialog(core, title, cur) {
  return new Promise((resolve) => {
    if (!Modal) { const v = window.prompt(`Time for “${title}” (e.g. 14:30 or 14:30-15:30, empty = any time)`, cur || ""); resolve(v === null ? null : v.trim()); return; }
    const modal = new Modal(obsApp);
    let result = null;
    modal.titleEl.setText(`🕒 ${title}`);
    const el = modal.contentEl;
    el.addClass("pt-time-modal");
    el.innerHTML = `<div class="pt-muted pt-hint">A task with a set time goes to Google Calendar. Without one it can be done any time that day.</div>
      <div class="pt-time-field"><label><b>Time</b><span class="pt-muted">e.g. 9:00, 14:30 or 14:30-15:30</span></label><div class="pt-time-input"><input type="text" placeholder="14:30" value="${(cur || "").replace(/"/g, "&quot;")}"></div></div>
      <div class="pt-actions"><button class="mod-cta" data-ok="1">Save</button><button data-any="1">Any time</button><button data-x="1">Cancel</button></div>`;
    const inp = el.querySelector("input");
    const ok = () => {
      const v = inp.value.trim();
      if (v && !core.parseClockRange(v)) { inp.addClass("pt-bad"); inp.focus(); return; }
      result = v; modal.close();
    };
    el.querySelector("[data-ok]").addEventListener("click", ok);
    el.querySelector("[data-any]").addEventListener("click", () => { result = ""; modal.close(); });
    el.querySelector("[data-x]").addEventListener("click", () => modal.close());
    inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); ok(); } });
    modal.onClose = () => resolve(result);
    modal.open();
    setTimeout(() => inp.focus(), 30);
  });
}

/** A small form. fields: [{k, label, sub, value, placeholder, type ("text" | "date" | "textarea" | "number" | "select"), options: [[value, label]] (select), quick: [[label, value]], required}].
 *  Resolves {k: value} (trimmed strings), or null when cancelled. extra: [[label, values]] buttons that save with those values set. */
function formDialog(title, hint, fields, okLabel = "Save", extra = []) {
  return new Promise((resolve) => {
    const escA = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    if (!Modal) {
      const out = {};
      for (const f of fields) { const v = window.prompt(`${title} — ${f.label}${f.sub ? ` (${f.sub})` : ""}`, f.value || ""); if (v === null) { resolve(null); return; } out[f.k] = v.trim(); }
      resolve(out); return;
    }
    const modal = new Modal(obsApp);
    let result = null;
    modal.titleEl.setText(title);
    const el = modal.contentEl;
    el.addClass("pt-time-modal");
    el.innerHTML = (hint ? `<div class="pt-muted pt-hint">${hint}</div>` : "")
      + fields.map((f) => `<div class="pt-time-field"${f.when ? ` data-when="${f.k}"` : ""}><label><b>${f.label}</b>${f.sub ? `<span class="pt-muted">${f.sub}</span>` : ""}</label><div class="pt-time-input">`
        + (f.type === "textarea" ? `<textarea data-k="${f.k}" rows="3" placeholder="${escA(f.placeholder)}">${escA(f.value)}</textarea>`
          : f.type === "select" ? `<select class="dropdown" data-k="${f.k}">${(f.options || []).map(([v, l]) => `<option value="${escA(v)}"${String(v) === String(f.value ?? "") ? " selected" : ""}>${escA(l)}</option>`).join("")}</select>` : `<input type="${f.type || "text"}" data-k="${f.k}" placeholder="${escA(f.placeholder)}" value="${escA(f.value)}"${f.type === "number" ? ` step="any"` : ""}>`)
        + (f.quick || []).map(([l, v], i) => `<button class="pt-mini" data-quick="${f.k}" data-v="${escA(v)}">${l}</button>`).join("")
        + `</div></div>`).join("")
      + `<div class="pt-actions"><button class="mod-cta" data-ok="1">${okLabel}</button>${extra.map(([l], i) => `<button data-extra="${i}">${l}</button>`).join("")}<button data-x="1">Cancel</button></div>`;
    const inp = (k) => el.querySelector(`[data-k="${k}"]`);
    // fields shown only for some values of another field (when: {k, in: [...]})
    const shown = (f) => !f.when || f.when.in.includes(inp(f.when.k).value);
    const syncWhen = () => fields.forEach((f) => { if (f.when) el.querySelector(`[data-when="${f.k}"]`).style.display = shown(f) ? "" : "none"; });
    fields.forEach((f) => { if (f.when) inp(f.when.k).addEventListener("change", syncWhen); });
    syncWhen();
    el.querySelectorAll("button[data-quick]").forEach((b) => b.addEventListener("click", () => { inp(b.dataset.quick).value = b.dataset.v; }));
    const ok = (over = {}) => {
      const out = {};
      for (const f of fields) {
        const v = (inp(f.k).value || "").trim();
        if (f.required && !v && shown(f)) { inp(f.k).addClass("pt-bad"); inp(f.k).focus(); return; }
        out[f.k] = v;
      }
      result = Object.assign(out, over); modal.close();
    };
    el.querySelector("[data-ok]").addEventListener("click", () => ok());
    el.querySelectorAll("button[data-extra]").forEach((b) => b.addEventListener("click", () => ok(extra[Number(b.dataset.extra)][1])));
    el.querySelector("[data-x]").addEventListener("click", () => modal.close());
    el.querySelectorAll("input").forEach((x) => x.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); ok(); } }));
    modal.onClose = () => resolve(result);
    modal.open();
    setTimeout(() => { const first = el.querySelector("[data-k]"); if (first) first.focus(); }, 30);
  });
}
function confirmDialog(title, text, okLabel) {
  return new Promise((resolve) => {
    if (!Modal) { resolve(window.confirm(`${title}\n${text}`)); return; }
    const modal = new Modal(obsApp);
    let result = false;
    modal.titleEl.setText(title);
    modal.contentEl.addClass("pt-time-modal");
    modal.contentEl.innerHTML = `<div class="pt-hint">${text}</div><div class="pt-actions"><button class="mod-warning" data-ok="1">${okLabel}</button><button data-x="1">Keep it</button></div>`;
    modal.contentEl.querySelector("[data-ok]").addEventListener("click", () => { result = true; modal.close(); });
    modal.contentEl.querySelector("[data-x]").addEventListener("click", () => modal.close());
    modal.onClose = () => resolve(result);
    modal.open();
  });
}

/* One state per note and mode, kept across Dataview's re-runs (it re-runs the whole view when a file changes):
   the page element itself (put back as it was, then updated in place), the tab, open sections and scroll position. */
const viewInput = (typeof input === "object" && input) || {};
const views = (window.__ptViews = window.__ptViews || {});
const viewKey = dv.currentFilePath + "|" + (viewInput.mode || "home");
const vs = views[viewKey] || (views[viewKey] = { roots: [], open: {}, scroll: null, target: undefined });
let root = dv.el("div", "", { cls: "pt-root" });
const reused = vs.roots.find((r) => !r.isConnected);
if (reused) { root.replaceWith(reused); root = reused; }
else { vs.roots.push(root); if (vs.roots.length > 4) { const i = vs.roots.findIndex((r) => !r.isConnected); vs.roots.splice(i < 0 ? 0 : i, 1); } }
const scroller = () => {
  for (let el = root.parentElement; el && el !== document.body; el = el.parentElement) {
    const o = getComputedStyle(el).overflowY;
    if ((o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight) return el;
  }
  return null;
};
if (!root.__ptWatch) {
  root.__ptWatch = true;
  root.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && root.isConnected) vs.open[detailsKey(e.target)] = e.target.open; }, true);
}
let scrollEl = null;
const watchScroll = () => {
  const el = scroller();
  if (!el || el === scrollEl) return;
  scrollEl = el;
  el.addEventListener("scroll", () => { if (root.isConnected) vs.scroll = el.scrollTop; }, { passive: true }); // not while Dataview has emptied the note
};
const RUN = {};
/** addEventListener at most once per element per run: elements kept between updates keep working, without doubles. */
function on(el, type, fn) {
  if (!el) return;
  const k = "__pt_" + type, prev = el[k];
  if (prev && prev.run === RUN) return;
  if (prev) el.removeEventListener(type, prev.fn);
  el.addEventListener(type, fn);
  el[k] = { run: RUN, fn };
}
try {
  const core = await loadCore();
  const env = core.makeEnv(obsApp, {});
  const cfg = core.getConfig(obsApp);
  const opts = Object.assign({}, viewInput);
  if (opts.target === undefined && vs.target !== undefined) opts.target = vs.target;
  if (opts.project === undefined && vs.project) opts.project = vs.project; // Home's project filter
  const mode = opts.mode || "home";
  if (mode === "week" || mode === "analytics") opts.completions = completionsByWeek(core.routinePathTest(obsApp));
  if (mode === "home") {
    // Missed routine occurrences are cancelled (and the next ones created) when Home opens.
    // Dataview re-renders Home after the files change, with the fresh tasks.
    try {
      const r = await core.rollRoutines(obsApp, window.moment().format("YYYY-MM-DD"));
      if (r.missed) notify(`Routines: ${r.missed} missed occurrence(s) recorded; the next ones are scheduled.`);
      if (r.stuck.length) notify(`Routines: couldn't work out the next date for ${r.stuck.join("; ")}.`);
    } catch (e) { console.error("[tracker] routines", e); }
    opts.tasks = openTasks();
  }

  // Google Calendar: sync in the background (Home, when the last sync is old enough, and after a time is set)
  const calSync = async ({ quiet = true, force = false } = {}) => {
    if (!cfg.calendar_client_id || window.__ptrackCalBusy) return null;
    if (!force) {
      const mins = Number(cfg.calendar_sync_minutes) || 0;
      if (!mins || !(await core.gcalConnected(obsApp))) return null;
      const st = await core.gcalLoadState(obsApp);
      if (st.lastSync && Date.now() - new Date(st.lastSync).getTime() < mins * 60000) return null;
    }
    window.__ptrackCalBusy = true;
    try { const r = await core.syncCalendar(env, { quiet }); if (r && !quiet) notify(core.syncSummary(r)); return r; }
    catch (e) { console.error("[tracker] calendar", e); if (!quiet || /sign-in|connect/i.test(String(e.message))) notify(`Calendar: ${e.message || e}`); return null; } // offline: stay quiet
    finally { window.__ptrackCalBusy = false; }
  };
  const draw = async () => {
    const html = await core.render(obsApp, mode, dv.currentFilePath, opts);
    const el = scrollEl || scroller(), top = el ? el.scrollTop : null;
    patchHtml(root, html);
    root.querySelectorAll("details").forEach((d) => { const k = detailsKey(d); if (k in vs.open && d.open !== vs.open[k]) d.open = vs.open[k]; });
    bind();
    if (el && top !== null && el.scrollTop !== top) el.scrollTop = top;
  };
  const logTime = async (row, hint) => {
    const title = (row.querySelector(".pt-task-text") || {}).textContent || "Task";
    const v = await timeDialog(core, title, row.dataset.text, hint);
    if (!v) return false;
    const ok = await changeLine(row, async (line) => core.setTimes(line, v));
    if (ok) row.style.opacity = "0.6";
    return ok;
  };

  function bind() {
    root.querySelectorAll("a.pt-link").forEach((a) => on(a, "click", (ev) => {
      ev.preventDefault();
      obsApp.workspace.openLinkText(a.dataset.href, dv.currentFilePath, ev.ctrlKey || ev.metaKey);
    }));
    root.querySelectorAll("button[data-cmd]").forEach((b) => on(b, "click", () => {
      const id = "templater-obsidian:" + b.dataset.cmd;
      if (obsApp.commands.commands[id]) obsApp.commands.executeCommandById(id);
      else notify(`Add “${b.dataset.cmd}” under Settings → Templater → Template hotkeys, then this button works.`);
    }));

    // Projects note: priority / status dropdowns write the project's properties (Dataview then re-renders)
    // Finish a project (🏆 → Achievements), edit that, or reopen it. Resolves false when the form was cancelled.
    const projectChange = async (act, path, status) => {
      let v = { status };
      if (act !== "reopen") {
        const i = await core.projectDoneInfo(obsApp, path), today = window.moment().format("YYYY-MM-DD");
        const fields = [
          { k: "achievement", label: "What did you achieve?", sub: "optional — shown in Achievements", type: "textarea", value: i.achievement },
          { k: "finished", label: "Finished on", type: "date", value: (act === "edit" && i.finished) || today, required: true }];
        if (act === "done" && i.open) fields.push({ k: "tasks", label: `${i.open} open task(s)`, type: "select", value: "keep", options: [["keep", "Keep them in the project's backlog"], ["cancel", "Cancel them — no longer needed"]] });
        v = await formDialog(`🏆 ${i.name}`, act === "done" ? "The project moves to Achievements and leaves your active lists. Its note stays where it is; you can reopen it any time." : "", fields, act === "done" ? "Mark done" : "Save");
        if (!v) return false;
      }
      notify(await core.projectStatusAction(env, act, path, v));
      return true;
    };
    root.querySelectorAll("button[data-proj]").forEach((b) => on(b, "click", async () => {
      b.disabled = true;
      try { await projectChange(b.dataset.proj, b.dataset.path); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      b.disabled = false;
      await draw();
    }));
    root.querySelectorAll("select.pt-select").forEach((sel) => on(sel, "change", async () => {
      if (sel.dataset.key === "status" && sel.value === "done") {
        let ok = false;
        try { ok = await projectChange("done", sel.dataset.path); }
        catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
        if (!ok) { const was = [...sel.options].find((o) => o.defaultSelected); if (was) sel.value = was.value; return; }
        await draw();
        return;
      }
      const file = obsApp.vault.getAbstractFileByPath(sel.dataset.path);
      if (!file) { notify("Couldn't find that project note any more."); return; }
      sel.disabled = true;
      try { await obsApp.fileManager.processFrontMatter(file, (f) => { f[sel.dataset.key] = /^\d+$/.test(sel.value) ? Number(sel.value) : sel.value; }); }
      catch (e) { notify(`Couldn't save: ${e.message || e}`); sel.disabled = false; }
    }));
    // Projects note: rate / write descriptions with the local model
    root.querySelectorAll("button[data-desc]").forEach((b) => on(b, "click", async () => {
      root.querySelectorAll("button[data-desc]").forEach((x) => { x.disabled = true; });
      b.textContent = b.dataset.desc === "generate" ? "✨ Writing…" : b.dataset.desc.includes("check") ? "Checking…" : "Saving…";
      try { const msg = await core.descAction(env, b.dataset.desc, b.dataset.path); if (msg) notify(msg); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));

    root.querySelectorAll("button[data-cal]").forEach((b) => on(b, "click", async () => {
      b.disabled = true; b.textContent = "Syncing…";
      await calSync({ quiet: false, force: true });
      await draw();
    }));

    // Active projects: filter the cards as you type
    const filter = root.querySelector("input.pt-filter");
    const applyFilter = () => {
      const q = filter.value.trim().toLowerCase();
      root.querySelectorAll(".pt-proj-card").forEach((c) => { c.style.display = !q || c.dataset.name.includes(q) || c.textContent.toLowerCase().includes(q) ? "" : "none"; });
    };
    if (filter) { on(filter, "input", applyFilter); if (filter.value) applyFilter(); }

    // Home: show one project's tasks (kept while Obsidian is open)
    const pickProject = async (v) => { opts.project = vs.project = v; await draw(); };
    const homeProj = root.querySelector("select.pt-homeproj");
    if (homeProj) { homeProj.value = opts.project || ""; on(homeProj, "change", () => pickProject(homeProj.value)); }
    root.querySelectorAll("button[data-homeall]").forEach((b) => on(b, "click", () => pickProject("")));

    // Home: reorder this week's projects (moves the goal lines in the week note)
    root.querySelectorAll("button[data-move]").forEach((b) => on(b, "click", async () => {
      root.querySelectorAll("button[data-move]").forEach((x) => { x.disabled = true; });
      try { if (!(await core.moveGoal(obsApp, b.dataset.week, b.dataset.raw, Number(b.dataset.move)))) notify("Couldn't move it — the week note changed. Try again."); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));

    // ＋ Add task (project page, Planning, Home): backlog / this week / next week, ⏳ day, 📅 deadline, ≈ estimate, 🕒 time
    root.querySelectorAll("button[data-addtask]").forEach((b) => on(b, "click", async () => {
      const m = window.moment, iso = (x) => x.format("YYYY-MM-DD");
      const cur = m().format("GGGG-[W]WW"), next = m().add(1, "week").format("GGGG-[W]WW");
      const nextMon = m().add(1, "week").startOf("isoWeek");
      const fields = [];
      if (!b.dataset.path) fields.push({ k: "project", label: "Project", type: "select", options: core.projectChoices(obsApp).map((x) => [x.path, x.label]) });
      fields.push(
        { k: "text", label: "Task", sub: "start with a verb · one task per line", type: "textarea", placeholder: "Book the haul-out", required: true },
        { k: "week", label: "Plan for", sub: "unplanned = came up during the week, outside the plan", type: "select", value: b.dataset.week || "", options: [["", "Backlog — not planned yet"], [cur, `This week · ${cur} · planned`], [`${cur}|unplanned`, `This week · ${cur} · unplanned`], [next, `Next week · ${next} · planned`]] },
        { k: "scheduled", label: "⏳ Day to do it", sub: "optional", type: "date", quick: [["None", ""], ["Today", iso(m())], ["Tomorrow", iso(m().add(1, "day"))], ["Next Mon", iso(nextMon)]] },
        { k: "due", label: "📅 Deadline", sub: "optional", type: "date", quick: [["None", ""], ["Sunday", iso(m().endOf("isoWeek"))], ["Next Sunday", iso(m().add(1, "week").endOf("isoWeek"))], ["End of month", iso(m().endOf("month"))]] },
        { k: "est", label: "≈ Estimate", sub: "hands-on time", placeholder: "e.g. 45m, 1h30m", quick: [["15m", "15m"], ["30m", "30m"], ["1h", "1h"], ["2h", "2h"], ["4h", "4h"]] },
        { k: "time", label: "🕒 Set time", sub: "optional — goes to Google Calendar; needs a day", placeholder: "14:30 or 14:30-15:30" });
      const v = await formDialog("＋ Add task", "Gets today's ➕ created date. Planned for a week → the project's “Planned” section; otherwise its backlog.", fields, "Add");
      if (!v) return;
      try {
        notify(await core.addProjectTask(env, b.dataset.path || v.project, v.text, { week: (v.week || "").split("|")[0] || false, unplanned: /\|unplanned$/.test(v.week || ""), scheduled: v.scheduled, due: v.due, est: v.est, time: v.time }));
        if (v.time && (await core.gcalConnected(obsApp))) await calSync({ force: true });
      } catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));

    // Planning: this week / next week
    root.querySelectorAll("button[data-plantab]").forEach((b) => on(b, "click", async () => { opts.target = vs.target = b.dataset.plantab; await draw(); }));
    // Planning: set / edit / remove a week's goal
    root.querySelectorAll("button[data-goal]").forEach((b) => on(b, "click", async () => {
      const ds = b.dataset, act = ds.goal;
      let a = { raw: ds.raw, project: ds.project };
      if (act === "set" || act === "edit") {
        const v = await formDialog(`🎯 ${ds.name} · ${ds.week}`, "What will be true by Sunday? One concrete outcome you can check — not an area of work.", [
          { k: "text", label: "Goal", value: ds.text || "", placeholder: "First draft of the post published", required: true }]);
        if (!v) return;
        a.text = v.text;
      } else if (!(await confirmDialog("Remove the goal?", `“${(ds.text || "").replace(/</g, "&lt;")}” — the tasks picked for the week stay planned.`, "Remove"))) return;
      try { notify(await core.goalAction(env, act, ds.week, a)); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));
    // Planning: pick a backlog task for the week
    root.querySelectorAll("button[data-plan]").forEach((b) => on(b, "click", async () => {
      b.disabled = true;
      try { notify(await core.planAction(env, b.dataset.plan, b.dataset.week, { project: b.dataset.project, raw: b.dataset.raw })); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));
    // Planning: the model's plan check
    root.querySelectorAll("button[data-plancheck]").forEach((b) => on(b, "click", async () => {
      root.querySelectorAll("button[data-plancheck]").forEach((x) => { x.disabled = true; });
      if (b.dataset.plancheck === "check") b.textContent = "Checking…";
      try { const msg = await core.planCheckAction(env, b.dataset.plancheck, b.dataset.week, b.dataset.i, b.dataset.j); if (msg) notify(msg); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));
    // Calendar events are to-dos too: ticking one writes a done line to the week note
    root.querySelectorAll("input[data-event]").forEach((box) => on(box, "click", async (ev) => {
      ev.stopPropagation();
      box.disabled = true;
      try {
        await core.setEventDone(obsApp, JSON.parse(box.dataset.event), box.checked, window.moment().format("YYYY-MM-DD"));
        box.closest(".pt-event").classList.toggle("is-done", box.checked);
      } catch (e) { box.checked = !box.checked; console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      box.disabled = false;
    }));

    // Project page: objectives & key results
    root.querySelectorAll("button[data-okr]").forEach((b) => on(b, "click", async () => {
      const act = b.dataset.okr, ds = b.dataset;
      let a = { raw: ds.raw };
      if (act === "add-o" || act === "edit-o") {
        const v = await formDialog(act === "add-o" ? "🎯 New objective" : "🎯 Edit objective", "Where do you want to be? Qualitative and motivating, one sentence — not a task, not a number.", [
          { k: "text", label: "Objective", value: ds.text || "", placeholder: "Sail confidently single-handed", required: true },
          { k: "by", label: "By", sub: "optional date", type: "date", value: ds.by || "" },
        ]);
        if (!v) return;
        Object.assign(a, v);
      } else if (act === "add-kr" || act === "edit-kr") {
        const num = { k: "type", in: ["number"] };
        const v = await formDialog(act === "add-kr" ? "＋ Key result" : "Key result", "Shows the objective is reached — an outcome, not a task. A number: progress = (now − start) ÷ (target − start), so a target below the start works too. Yes/no: reached or not. Steps: done steps ÷ all steps.", [
          { k: "text", label: "Key result", value: ds.text || "", placeholder: "Solo outings", required: true },
          { k: "type", label: "Kind", type: "select", value: ds.type || "number", options: [["number", "Number — start → now → target"], ["yesno", "Yes / no — a milestone"], ["steps", "Steps — a list of described steps"]] },
          { k: "start", label: "Start", sub: "where you began (empty = 0)", type: "number", value: ds.start || "", when: num },
          { k: "now", label: "Now", sub: "current value", type: "number", value: ds.now || "", when: num },
          { k: "target", label: "Target", type: "number", value: ds.target || "", when: num },
          { k: "done", label: "Reached?", type: "select", value: ds.done || "", options: [["", "Not yet"], ["yes", "Yes — done"]], when: { k: "type", in: ["yesno"] } },
          { k: "steps", label: "Steps", sub: "one per line · put ☑ or [x] in front of the done ones", type: "textarea", value: ds.steps || "", placeholder: "Theory exam passed\nPractical exam passed\nFirst solo trip logged", when: { k: "type", in: ["steps"] }, required: true },
        ]);
        if (!v) return;
        Object.assign(a, v);
      } else if (act === "del-o" || act === "del-kr") {
        if (!(await confirmDialog(act === "del-o" ? "Remove objective?" : "Remove key result?", `“${(ds.text || "").replace(/</g, "&lt;")}”${act === "del-o" ? " and its key results" : ""} will be deleted from the note.`, "Remove"))) return;
      }
      root.querySelectorAll("button[data-okr]").forEach((x) => { x.disabled = true; });
      if (act === "check") b.textContent = "Checking…";
      try { const msg = await core.okrAction(env, act, ds.path, a, ds.i); if (msg) notify(msg); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));

    // Classified inbox: ✎ change what an item is and where it goes (logged as a correction when applied)
    root.querySelectorAll("button[data-cls]").forEach((b) => on(b, "click", async () => {
      const ds = b.dataset, ch = core.classifyChoices(obsApp);
      const isRef = ch.refs.some(([p]) => p === ds.to), isProj = ch.projects.some(([p]) => p === ds.to);
      const v = await formDialog(`✎ ${ds.text}`, "What is it, and where does it go? Your change is logged when you apply, and the model learns from it.", [
        { k: "kind", label: "It is", type: "select", value: ds.kind, options: [["task", "☐ Task — something to do"], ["idea", "💡 Idea — think about later"], ["reference", "📎 Reference — information to keep"], ["spending", "💶 Spending — money spent"]] },
        { k: "project", label: "Project", type: "select", value: isProj ? ds.to : "", options: [["", "— none: ask when applying —"], ...ch.projects], when: { k: "kind", in: ["task", "idea"] } },
        { k: "ref", label: "Reference note", type: "select", value: isRef ? ds.to : "", options: [["", "— none —"], ...ch.refs], when: { k: "kind", in: ["reference"] } },
        { k: "newName", label: "…or a new note", sub: "name of a new reference note", placeholder: "Travel", when: { k: "kind", in: ["reference"] } },
      ]);
      if (!v) return;
      try { notify(await core.changeClassified(env, ds.cls, Object.assign({ body: ds.body }, v))); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));
    // Routines, day by day: switch one occurrence between done and not done
    root.querySelectorAll("button[data-rocc]").forEach((b) => on(b, "click", async () => {
      b.disabled = true;
      const ds = b.dataset;
      try { notify(await core.routineAction(env, { path: ds.path, raw: ds.raw, line: ds.line, to: ds.rocc })); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));
    // Classified inbox: suggestions from your corrections
    root.querySelectorAll("button[data-fb]").forEach((b) => on(b, "click", async () => {
      root.querySelectorAll("button[data-fb]").forEach((x) => { x.disabled = true; });
      if (b.dataset.fb === "analyze") b.textContent = "Reading your corrections…";
      try { const msg = await core.feedbackAction(env, b.dataset.fb, b.dataset.i); if (msg) notify(msg); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));

    // Project page: tasks vs goals, duplicates (local model)
    root.querySelectorAll("button[data-ai]").forEach((b) => on(b, "click", async () => {
      root.querySelectorAll("button[data-ai]").forEach((x) => { x.disabled = true; });
      if (b.dataset.ai === "analyze") b.textContent = "Analyzing…";
      if (b.dataset.ai === "refine") b.textContent = "Refining…";
      try { const msg = await core.projectAction(env, b.dataset.ai, b.dataset.path, b.dataset.i); if (msg) notify(msg); }
      catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      await draw();
    }));

    // Task rows: tick (through the Tasks plugin, so ✅ dates and 🔁 recurrence work), time, edit, open
    root.querySelectorAll(".pt-task").forEach((row) => {
      const check = row.querySelector(".pt-task-check");
      on(check, "click", async (ev) => {
        ev.stopPropagation();
        check.disabled = true;
        const wasDone = row.classList.contains("is-done");
        const api = tasksApi();
        const ok = await changeLine(row, async (line, path) => core.cleanRecurrence(api && api.executeToggleTaskDoneCommand
          ? await api.executeToggleTaskDoneCommand(line, path)
          : core.toggleDoneLine(line, window.moment().format("YYYY-MM-DD"))));
        if (ok && row.dataset.keep) { row.classList.toggle("is-done"); check.disabled = false; }
        else if (ok) { row.classList.add("is-done"); setTimeout(() => row.remove(), 700); }
        else { check.checked = !check.checked; check.disabled = false; }
        // done a task that had an estimate: how long did it take?
        if (ok && !wasDone && cfg.log_time_on_done && row.dataset.est && !row.dataset.active && !row.dataset.recurring)
          await logTime(row, "Done! How long did it take? (Cancel to skip.)");
      });
      on(row.querySelector('[data-act="time"]'), "click", () => logTime(row).catch((e) => { console.error("[tracker] time", e); notify(`Tracker: ${e.message || e}`); }));
      on(row.querySelector('[data-act="edit"]'), "click", async () => {
        const api = tasksApi();
        if (api && api.editTaskLineModal) {
          const ok = await changeLine(row, async (line) => { const r = await api.editTaskLineModal(line); return r ? r : null; });
          if (ok) row.style.opacity = "0.5";
        } else {
          await obsApp.workspace.openLinkText(row.dataset.path, "", false, { eState: { line: Number(row.dataset.line) } });
          notify("Put the cursor on the task and run “Tasks: Create or edit task”.");
        }
      });
      const clock = row.querySelector('[data-act="clock"]');
      if (clock) on(clock, "click", async () => {
        const title = (row.querySelector(".pt-task-text") || {}).textContent || "Task";
        const v = await clockDialog(core, title, clock.dataset.clock);
        if (v === null) return;
        const ok = await changeLine(row, async (line) => core.setClock(line, v));
        if (!ok) return;
        if (await core.gcalConnected(obsApp)) await calSync({ force: true });
        await draw();
      });
      const nextweek = row.querySelector('[data-act="nextweek"]');
      if (nextweek) on(nextweek, "click", async () => {
        const wk = nextweek.dataset.week, mon = window.moment(wk, "GGGG-[W]WW").startOf("isoWeek"), iso = (x) => x.format("YYYY-MM-DD");
        const title = (row.querySelector(".pt-task-text") || {}).textContent || "Task";
        const v = await formDialog(`⏭ ${title}`, `Move it to next week (${wk}). It stays planned and counts as carried over from this week.`, [
          { k: "scheduled", label: "⏳ Day next week", sub: "optional", type: "date", quick: [["None", ""], ...["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((n, i) => [n, iso(mon.clone().add(i, "day"))])] }], "Move");
        if (!v) return;
        try { notify(await core.planAction(env, "move", wk, { path: row.dataset.path, line: row.dataset.line, text: row.dataset.text, scheduled: v.scheduled })); }
        catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
        await draw();
      });
      const unplan = row.querySelector('[data-act="unplan"]');
      if (unplan) on(unplan, "click", async () => {
        const title = (row.querySelector(".pt-task-text") || {}).textContent || "Task";
        const v = await formDialog(`↩ ${title}`, `Postpone it: back to the project's backlog, out of ${unplan.dataset.week}. Plan it again from the backlog when its time comes.`, [
          { k: "reason", label: "Why postponed", sub: "optional — kept as a note under the task", type: "text" }], "Back to backlog");
        if (!v) return;
        try { notify(await core.planAction(env, "unplan", unplan.dataset.week, { path: row.dataset.path, line: row.dataset.line, text: row.dataset.text, reason: v.reason })); }
        catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
        await draw();
      });
      const cancel = row.querySelector('[data-act="cancel"]');
      if (cancel) on(cancel, "click", async () => {
        const title = (row.querySelector(".pt-task-text") || {}).textContent || "Task";
        const reason = await cancelDialog(title);
        if (reason === null) return;
        const file = obsApp.vault.getAbstractFileByPath(row.dataset.path);
        if (!file) { notify("Couldn't find that note any more."); return; }
        const lines = (await obsApp.vault.read(file)).split("\n");
        const i = locate(lines, Number(row.dataset.line), row.dataset.text);
        if (i < 0) { notify("Couldn't find that task any more — it may have been edited."); return; }
        try {
          const r = await core.cancelTask(obsApp, row.dataset.path, lines[i], i, window.moment().format("YYYY-MM-DD"), reason);
          if (!r.ok) { notify("That task isn't open any more."); return; }
          if (r.next) notify("Cancelled — the next occurrence is scheduled.");
          row.classList.add("is-cancelled");
          if (mode === "home") setTimeout(() => row.remove(), 500); else await draw();
        } catch (e) { console.error("[tracker]", e); notify(`Tracker: ${e.message || e}`); }
      });
      on(row.querySelector('[data-act="open"]'), "click", () => {
        obsApp.workspace.openLinkText(row.dataset.path, "", false, { eState: { line: Number(row.dataset.line) } });
      });
    });
  }
  await draw();
  watchScroll();
  // Re-run by Dataview: the page was put back as it was; return to where you were
  if (reused && vs.scroll !== null && scrollEl && Math.abs(scrollEl.scrollTop - vs.scroll) > 2) scrollEl.scrollTop = vs.scroll;
  if (mode === "home") { const r = await calSync(); if (r) await draw(); }
} catch (e) {
  console.error("[tracker]", e);
  root.innerHTML = `<div class="pt-error">Tracker view error: ${String(e.message || e).replace(/</g, "&lt;")}</div>`;
}
