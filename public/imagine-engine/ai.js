/* Storage cleanup on every load: removes old backups, stale app snapshots and build caches so the browser never fills up. */
(function () {
  try {
    var now = Date.now(), keys = Object.keys(localStorage), backups = [];
    keys.forEach(function (k) {
      var m = /^ie-projects-(backup|broken)-(\d+)$/.exec(k);
      if (m) backups.push([k, +m[2]]);
    });
    backups.sort(function (a, b) { return b[1] - a[1]; });
    backups.slice(1).forEach(function (b) { localStorage.removeItem(b[0]); });
    var files = {}; try { (JSON.parse(localStorage.getItem("ie-projects") || "[]") || []).forEach(function (p) { (p.files || []).forEach(function (f) { files[f.name] = 1; }); }); } catch (e) {}
    keys.forEach(function (k) {
      if (/^ie-pack:/.test(k) || /^ie-snap:/.test(k)) { try { var v = JSON.parse(localStorage.getItem(k) || "{}"); if (v && v.at && now - v.at > 7 * 864e5) localStorage.removeItem(k); } catch (e) { localStorage.removeItem(k); } }
    });
    var size = 0; Object.keys(localStorage).forEach(function (k) { size += (localStorage.getItem(k) || "").length; });
    if (size > 2.5e6) Object.keys(localStorage).forEach(function (k) { if (/^ie-(pack|pkg|snap|bc)/.test(k)) localStorage.removeItem(k); });
    Object.keys(sessionStorage).forEach(function (k) { if (/^ie-bc/.test(k)) sessionStorage.removeItem(k); });
  } catch (e) {}
  window.__IECleanupMemory = function () {
    try { Object.keys(localStorage).forEach(function (k) { if (/^ie-(pack|pkg|snap|bc)|^ie-projects-(backup|broken)-/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
    try { if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { if (/^ie-libs-/.test(k)) caches.delete(k); }); }); } catch (e) {}
  };
})();
/* Genius AI — universal builder copilot for Imagine Engine. */
(function () {
  function ieBearer(c) { if (c && c.platform) { try { var t = JSON.parse(localStorage.getItem("sb-zqiihhmdsdgwdcwmryym-auth-token") || "null"); if (t && t.access_token) return t.access_token; } catch (e) {} } return c.key; }
  var FN = "https://zqiihhmdsdgwdcwmryym.supabase.co/functions/v1/imagine-ai";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpxaWloaG1kc2Rnd2Rjd21yeXltIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0MTAyMDcsImV4cCI6MjA3Mzk4NjIwN30.ppEJAvP7mVrX-6uXA1_AlaJEDHPBcb297irRyBBT3YI";
  var LOGO = "https://zqiihhmdsdgwdcwmryym.supabase.co/storage/v1/object/public/site-assets/imagine-engine-logo.png";
  var STORE = "imagine-ai-chat-v1";
  var messages = [];
  try { messages = JSON.parse(localStorage.getItem(STORE) || "[]"); } catch (e) {}
  var busy = false;

  function token() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^sb-.*-auth-token$/.test(k)) {
          var v = JSON.parse(localStorage.getItem(k));
          if (v && v.access_token) return v.access_token;
          if (v && v.currentSession) return v.currentSession.access_token;
        }
      }
    } catch (e) {}
    return null;
  }
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  function inl(t) {
    return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/__(.+?)__/g, "<b>$1</b>")
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, "$1<i>$2</i>").replace(/`([^`]+)`/g, '<code class="iea-code">$1</code>')
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\*{1,3}|(^|\s)#+(?=\s)/g, "$1");
  }
  function md(s) {
    s = String(s || "").replace(/\r/g, "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "");
    var parts = s.split(/```/);
    return parts.map(function (p, i) {
      if (i % 2) { var nl = p.indexOf("\n"); return '<pre class="iea-pre">' + esc(nl > -1 ? p.slice(nl + 1) : p).replace(/\n$/, "") + "</pre>"; }
      var lines = p.split("\n"), html = "", list = null, para = [], tbl = [];
      function flushP() { if (para.length) { html += "<p>" + para.map(inl).join(" ") + "</p>"; para = []; } }
      function flushL() { if (list) { html += "<" + list.t + ">" + list.items.map(function (x) { return "<li>" + inl(x) + "</li>"; }).join("") + "</" + list.t + ">"; list = null; } }
      function flushT() { if (tbl.length) { var rows = tbl.filter(function (r) { return !/^[\s|:-]+$/.test(r); }).map(function (r) { return r.replace(/^\s*\||\|\s*$/g, "").split("|"); });
        html += '<table class="iea-tb">' + rows.map(function (r, k) { var tg = k ? "td" : "th"; return "<tr>" + r.map(function (c) { return "<" + tg + ">" + inl(c.trim()) + "</" + tg + ">"; }).join("") + "</tr>"; }).join("") + "</table>"; tbl = []; } }
      function flush() { flushP(); flushL(); flushT(); }
      lines.forEach(function (ln) {
        var m;
        if (/^\s*\|.*\|\s*$/.test(ln)) { flushP(); flushL(); tbl.push(ln); return; } else flushT();
        if (!ln.trim()) { flush(); return; }
        if (/^\s*([-*_])\1{2,}\s*$/.test(ln)) { flush(); html += '<hr class="iea-hr">'; return; }
        if ((m = /^\s*(#{1,6})\s+(.*)$/.exec(ln))) { flush(); var lv = Math.min(4, m[1].length + 1); html += "<h" + lv + ' class="iea-hd">' + inl(m[2].replace(/#+\s*$/, "")) + "</h" + lv + ">"; return; }
        if ((m = /^\s*>\s?(.*)$/.exec(ln))) { flush(); html += '<div class="iea-q">' + inl(m[1]) + "</div>"; return; }
        if ((m = /^\s*[-*+\u2022]\s+(.*)$/.exec(ln))) { flushP(); if (!list || list.t !== "ul") { flushL(); list = { t: "ul", items: [] }; } list.items.push(m[1]); return; }
        if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(ln))) { flushP(); if (!list || list.t !== "ol") { flushL(); list = { t: "ol", items: [] }; } list.items.push(m[1]); return; }
        if (list && /^\s{2,}\S/.test(ln)) { list.items[list.items.length - 1] += " " + ln.trim(); return; }
        flushL(); para.push(ln.trim());
      });
      flush(); return html;
    }).join("");
  }
  function ctx(query) {
    var ie = window.__IE || {};
    var files = ((ie.raw && ie.raw.files) || []).map(function (f) { return { name: f.name, content: String(f.content || "") }; });
    var fileCtx = files;
    var sel = null; try { var s = document.querySelector("[data-ie-selected], .ie-selected"); if (s) sel = { tag: s.tagName, text: (s.textContent || "").trim().slice(0, 120) }; } catch (e) {}
    var pin = window.__IEPin; if (pin && pin.file) { try { var lines = String((window.__IEFiles && window.__IEFiles.get(pin.file)) || "").split("\n"), ln = +pin.line || 1, a = Math.max(0, ln - 9), b = Math.min(lines.length, ln + 12); sel = { file: pin.file, line: ln, tag: pin.tag, text: (pin.text || "").slice(0, 200), snippet: lines.slice(a, b).map(function (x, i) { return (a + i + 1) + ": " + x; }).join("\n") }; } catch (e) {} }
    return { widgets: ie.widgets || [], tables: ie.tables || [], nodes: ie.nodes || [], graph: ie.graph || null, programs: ie.programs || [], sections: (ie.sections || []).slice(0, 40), state: Object.keys(window.__IEState || {}), files: window.__IEBuild.rank(fileCtx, query, sel, 36000), selected: sel, legacyBlocks: legacyBlocks() };
  }
  /* static template blocks placed before templates became Dev files */
  function legacyBlocks() {
    var out = [];
    (function walk(doc) { try { doc.querySelectorAll("iframe").forEach(function (f) { var m = /\/imagine-engine\/blocks\/(cargame|webgl|game)\.html/.exec(f.getAttribute("src") || ""); if (m) { if (out.indexOf(m[1]) < 0) out.push(m[1]); } else { try { walk(f.contentDocument); } catch (e) {} } }); } catch (e) {} })(document);
    return out;
  }
  var LEG = { cargame: "StreetRacer", webgl: "Hero3D", game: "StarCatcher" };
  /* migrate old static blocks into editable apps/*.html Dev files so follow-up edits reach them */
  function migrateLegacy() {
    var list = legacyBlocks(); if (!list.length || !window.__IEFiles) return Promise.resolve();
    return Promise.all(list.map(function (k) {
      var file = "apps/" + LEG[k] + ".html"; if (window.__IEFiles.get(file)) return null;
      return fetch("/imagine-engine/blocks/" + k + ".html").then(function (r) { return r.text(); }).then(function (code) {
        window.__IEFiles.put(file, code, "html"); try { localStorage.setItem("ie-live:" + file, code); } catch (e) {}
        var raw = window.__IE && window.__IE.raw, from = "/imagine-engine/blocks/" + k + ".html?b=1", to = "/imagine-engine/blocks/liveapp.html?b=1&kind=html&file=" + encodeURIComponent(file);
        if (raw && raw.setProjects) raw.setProjects(function (ps) { return ps.map(function (pr) { return pr.id !== raw.pid ? pr : JSON.parse(JSON.stringify(pr).split(from).join(to)); }); });
      }).catch(function () {});
    }));
  }
  var REBUILD = /\b(revamp|redesign|rebuild|remake|start over|from scratch|recreate|build (it )?again|make (it )?again|brand new|replace (the )?(whole|entire))\b/i;
  function currentTab() { return (window.__IE && window.__IE.mode) || "canvas"; }

  function extractActions(text) {
    var parsed = window.__IEBuild.parse(text);
    // One bad record must not kill a build that produced good files: it only
    // fails the build when NOTHING usable came back.
    if (parsed.errors.length && !parsed.list.length) throw new Error(parsed.errors.join("; "));
    if (parsed.errors.length) ieNoteError("skipped", parsed.errors.join("; "));
    return parsed;
  }

  var APPWORDS = /\b(game|car|cars|player|enemy|enemies|level|scene|speed|lane|lanes|obstacle|bump|jump|score|traffic|road|physics|camera|character|3d|app|ui|button|animation)\b/i;
  var FLOWTYPES = /^(addNode|connect|createMetascript|callMetascript|runFlow|clearFlow)$/;
  /* continuous development: changes to a running app must edit its apps/* file, never add disconnected Flow scripts */
  function guard(list, done) {
    var last = (messages.filter(function (m) { return m.role === "user"; }).pop() || {}).content || "";
    var hasApp = ((window.__IE && window.__IE.raw && window.__IE.raw.files) || []).some(function (f) { return /^apps\//.test(f.name); });
    var editsFile = list.some(function (a) { return /^(patchFile|updateFile|addFile|addLiveApp|applyTemplate)$/.test(a.type); });
    var wantsFlow = /\b(flow|automation|automate|workflow|trigger|schedule|webhook|database|query|email|notify)\b/i.test(last);
    if (!hasApp || editsFile || wantsFlow || REBUILD.test(last) || !APPWORDS.test(last)) return list;
    var kept = list.filter(function (a) { return !FLOWTYPES.test(a.type); });
    if (kept.length !== list.length) { done.push("Skipped Flow scripts that could not reach the running app - ask again and Genius AI will edit the app file"); needFix = true; }
    return kept;
  }
  var needFix = false;
  window.__IEAIApply = function (text) { return runActions(text); };
  var SITEWORDS = /\b(landing|website|web site|homepage|home page|marketing page|portfolio|one-?pager|blog)\b/i;
  var APPKIND = /\b(app|apps|application|dashboard|crm|erp|tool|tracker|calculator|game|platform|portal|system|manager|editor|booking|scheduler|marketplace|store|shop|e-?commerce|chat|messenger|kanban|todo|to-do|inventory|planner|simulator|visuali[sz]er|3d|configurator|quiz|saas|analytics|admin panel|wallet|timer|player|feed|social network|lms|course)\b/i;
  /* what kind of build this message is: a real app (React live app + libraries) or a marketing site (canvas sections) */
  function buildKind(text) {
    var hasApp = ((window.__IE && window.__IE.raw && window.__IE.raw.files) || []).some(function (f) { return /^apps\//.test(f.name); });
    if (hasApp && !REBUILD.test(text)) return "edit";
    if (APPKIND.test(text) && !(SITEWORDS.test(text) && !/\b(app|dashboard|game|tool|platform|system|store|shop)\b/i.test(text))) return "app";
    return SITEWORDS.test(text) ? "site" : "edit";
  }
  function runActions(text) {
    var ex = extractActions(text);
    var done = [];
    var clean = ex.clean || (ex.list.length ? "Done — applied your changes to the canvas." : "");
    if (!ex.list.length || !window.__IE) return { text: clean, done: done };
    try {
      var list = guard(ex.list, done);
      var ie = window.__IE, refs = {}, wantRun = false;
      var rid = function (r) { return refs[r] || r; };
      (Array.isArray(list) ? list : [list]).slice(0, 40).forEach(function (a) {
        ie = window.__IE;
        if (a.type === "addWidget" && ie.widgets.indexOf(a.id) > -1) { ie.addWidget(a.id); done.push("Added " + a.id); }
        else if (a.type === "addNode") { var id = ie.addNode(a.kind || "action", a.subType || "custom", a.label, a.params, a.x, a.y); if (a.ref) refs[a.ref] = id; done.push("Node " + (a.label || a.subType)); }
        else if (a.type === "connect" && a.from && a.to) { ie.connect(rid(a.from), rid(a.to), a.fromPort); done.push("Linked"); }
        else if (a.type === "removeNode" && a.id) { ie.removeNode(rid(a.id)); done.push("Removed node"); }
        else if (a.type === "clearFlow") { ie.clearFlow(); done.push("Cleared flow"); }
        else if (a.type === "createMetascript" && a.name) { var pid = ie.createMetascript(a.name, a.code || "", a.description); if (a.ref) refs[a.ref] = pid; done.push("Metascript " + a.name); }
        else if (a.type === "callMetascript" && a.id) { var pid2 = rid(a.id); var nid = ie.addNode("metascript", "metascriptRef", a.label || "Metascript", { metascriptId: pid2 }, a.x, a.y); if (a.ref) refs[a.ref] = nid; done.push("Metascript node"); }
        else if (a.type === "addCustomSection" && Array.isArray(a.children) && ie.addSection) {
          var sfx = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          var mk = function (n, i) { var tp = ["h1", "p", "button", "badge", "card", "div", "grid"].indexOf(n.type) > -1 ? n.type : "p";
            return { id: tp + "_" + sfx + "_" + i + Math.random().toString(36).slice(2, 4), type: tp, content: String(n.content || ""), style: Object.assign({}, n.style || {}), children: Array.isArray(n.children) ? n.children.map(mk) : undefined }; };
          ie.addSection({ id: "sec_ai_" + sfx, type: "section", style: Object.assign({ backgroundColor: "#0b0b0c", color: "#fafafa", borderColor: "#27272a", borderWidth: "1px", borderStyle: "solid", borderRadius: "24px", padding: "32px" }, a.style || {}), children: a.children.map(mk) });
          done.push("Built section");
        }
        else if (a.type === "removeSection" && a.id) { ie.removeSection(a.id); done.push("Removed section"); }
        else if (a.type === "addTable" && a.name) { ie.addTable({ id: "tbl_" + Date.now() + Math.random().toString(36).slice(2, 5), name: a.name, columns: a.columns || ["id"], rows: [] }); done.push("Table " + a.name); }
        else if (a.type === "setMode" && a.mode) { ie.setMode(a.mode); done.push("Opened " + a.mode); }
        else if (a.type === "runFlow") { wantRun = true; }
        else if (a.type === "log" && a.message) { ie.log("AI: " + a.message); }
        else if (/^(addToCart|openCart|checkout|clearCart|setCartConfig|addPage|goPage)$/.test(a.type) && window.__IEX) { window.__IEX[a.type](a); done.push(a.type === "addPage" ? "Page " + a.name : "Cart updated"); }
        else if (a.type === "applyTemplate" && window.__IEBlocks) { var tn = window.__IEBlocks.apply(a.template || a.id); if (tn) done.push("Template " + tn); }
        else if (a.type === "loadLibrary" && window.__IELoad && a.name) { window.__IELoad(a.name).catch(function () {}); done.push("Loaded " + a.name); }
        else if ((a.type === "addFile" || a.type === "updateFile") && a.name && window.__IEFiles) { var nc = a.content || a.code || ""; window.__IEBuild.validateSource(a.name, nc); window.__IEFiles.put(a.name, nc, a.lang); try { if (/^apps\//.test(a.name)) localStorage.setItem("ie-live:" + a.name, nc); } catch (e) {} if (window.__IEFiles.mountApp && /^apps\/[^/]+\/(App|index)\.(tsx|jsx|html)$/.test(a.name)) window.__IEFiles.mountApp(a.name, /\.html$/.test(a.name) ? "html" : /<a-scene/i.test(nc) ? "aframe" : "react"); done.push((a.type === "updateFile" ? "Updated " : "File ") + a.name); }
        else if (a.type === "patchFile" && a.name && window.__IEFiles && Array.isArray(a.edits)) {
          // Resolve the target across BOTH stores and the App.tsx naming
          // collision: the canvas-generated Dev file is "App.tsx" while the
          // model usually aims at "apps/App.tsx". Patch the file that EXISTS
          // and write back under its real name.
          var cur = window.__IEFiles.get(a.name), rname = a.name;
          if (cur == null) {
            var rawFiles = (window.__IE && window.__IE.raw && window.__IE.raw.files) || [];
            var variants = [a.name, a.name.replace(/^apps\//, ""), "apps/" + a.name.replace(/^apps\//, "")];
            for (var vi = 0; vi < variants.length && cur == null; vi++) {
              var v = variants[vi], got = window.__IEFiles.get(v);
              if (got != null) { cur = got; rname = v; break; }
              var rf = rawFiles.filter(function (f) { return f.name === v; })[0];
              if (rf && typeof rf.content === "string") { cur = rf.content; rname = v; }
            }
          }
          if (cur == null) { done.push("Missing file " + a.name); return; }
          var next = window.__IEBuild.patch(cur, a.edits);
          window.__IEBuild.validateSource(rname, next);
          window.__IEFiles.put(rname, next); try { if (/^apps\//.test(rname)) localStorage.setItem("ie-live:" + rname, next); } catch (e) {}
          done.push("Edited " + rname + " (" + a.edits.length + " changes)");
        }
        else if (a.type === "dispatchApp" && a.action) { var n2 = window.__IEAppBus.broadcast(a.action, a.payload); done.push("Sent " + a.action + " to " + n2 + " app" + (n2 === 1 ? "" : "s")); }
        else if (a.type === "addLiveApp" && (a.code || a.content) && window.__IEFiles) { window.__IEBuild.validateSource("apps/" + a.name + (a.kind === "html" ? ".html" : ".tsx"), a.code || a.content); var lf = window.__IEFiles.liveApp(a.name || "App", a.code || a.content, a.kind); done.push("Live app " + (lf || a.name || "App")); }
      });
      if (wantRun) { setTimeout(function () { window.__IE && window.__IE.run(); }, 500); done.push("Flow running"); }
    } catch (e) { throw e; }
    return { text: clean, done: done };
  }

  /* ---------- Flow runtime: real actions ---------- */
  var SB = FN.replace("/functions/v1/imagine-ai", "");
  window.__IEState = window.__IEState || {};
  function L(msg, type) { if (window.__IE) window.__IE.log(msg, type); }
  function hdr() { var t = token(); return { apikey: ANON, Authorization: "Bearer " + (t || ANON), "Content-Type": "application/json" }; }
  function put(k, v) { if (k) window.__IEState[k] = v; }
  function safeTable(t) { return /^[A-Za-z_][A-Za-z0-9_]*$/.test(t || "") ? t : null; }
  /* Flow db steps use the same IE.db collections as live apps and the Database tab (table "App.collection" or "collection") */
  function dbMatch(p) { return function (r) { return !p.filterColumn || p.filterValue === "" || p.filterValue == null || String(r[p.filterColumn]) === String(p.filterValue); }; }
  /* connected user Supabase project (Database tab "Connect Supabase"): plain table names go there */
  function remoteDb() { var D = window.__IEData; return D && D.remote ? D.remote() : null; }
  function rq(c, tb, method, qs, body) {
    var h = { apikey: c.key, Authorization: "Bearer " + ieBearer(c), "Content-Type": "application/json", Prefer: "return=representation" };
    return fetch(c.url + "/rest/v1/" + encodeURIComponent(tb) + "?" + qs, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : []; } catch (e) {} if (!r.ok) throw new Error((j && (j.message || j.hint)) || ("HTTP " + r.status)); return Array.isArray(j) ? j : j ? [j] : []; }); });
  }
  function rfilter(p, op) { return p.filterColumn && p.filterValue !== "" && p.filterValue != null ? encodeURIComponent(p.filterColumn) + "=" + encodeURIComponent((op || "eq") + "." + p.filterValue) : ""; }
  function useRemote(p) { var c = remoteDb(); return c && p.table && String(p.table).indexOf(".") < 0 && safeTable(p.table) ? c : null; }
  function dbq(p, method, body, label) {
    /* "surreal:person" (or plain names when only SurrealDB is connected) go to the project's SurrealDB */
    var B = window.__IEBackend, tn = String(p.table || "");
    if (B && B.surreal() && (/^surreal:/.test(tn) || (!remoteDb() && tn && tn.indexOf(".") < 0 && safeTable(tn)))) {
      var st = B.surrealTable(tn.replace(/^surreal:/, "")), sn = tn.replace(/^surreal:/, "");
      if ((method === "PATCH" || method === "DELETE") && !p.filterColumn) { L(label + ": a filter is required", "error"); return "filter required"; }
      var wh = p.filterColumn && p.filterValue !== "" && p.filterValue != null ? (function () { var o = {}; o[p.filterColumn] = p.filterValue; return o; })() : null, sj;
      if (method === "GET") sj = st.list({ where: wh, limit: p.limit });
      else if (method === "POST") sj = st.insert(body || {}).then(function (x) { return [x]; });
      else sj = st.list({ where: wh, limit: 1000 }).then(function (rows) { return Promise.all(rows.map(function (x) { return method === "PATCH" ? st.update(x.id, body || {}) : st.remove(x.id).then(function () { return x; }); })); });
      sj.then(function (rows) { put(p.stateKey, rows); L(label + " " + sn + " (SurrealDB): " + rows.length + " rows"); })
        .catch(function (e) { L(label + " " + sn + " (SurrealDB) failed: " + e.message, "error"); });
      return sn;
    }
    var c = useRemote(p);
    if (c) {
      if ((method === "PATCH" || method === "DELETE") && !p.filterColumn) { L(label + ": a filter is required", "error"); return "filter required"; }
      var qs = (method === "GET" ? "select=*&limit=" + (Number(p.limit) || 10) + "&" : "") + rfilter(p);
      rq(c, p.table, method, qs, body).then(function (rows) { put(p.stateKey, rows); L(label + " " + p.table + " (Supabase): " + rows.length + " rows"); })
        .catch(function (e) { L(label + " " + p.table + " (Supabase) failed: " + e.message, "error"); });
      return p.table;
    }
    var D = window.__IEData, t = D && D.table(p.table, p.app); if (!t) { L(label + ": data is still loading", "error"); return "not ready"; }
    if (!p.table) { L(label + ": choose a table name", "error"); return "missing table"; }
    if ((method === "PATCH" || method === "DELETE") && !p.filterColumn) { L(label + ": a filter is required", "error"); return "filter required"; }
    var r = D.resolve(p.table, p.app), name = r.app + "." + r.col, job;
    if (method === "GET") job = t.list().then(function (rows) { return rows.filter(dbMatch(p)).slice(0, Number(p.limit) || 10); });
    else if (method === "POST") job = t.insert(body || {}).then(function (x) { return [x]; });
    else job = t.list().then(function (rows) { var hit = rows.filter(dbMatch(p)); return Promise.all(hit.map(function (x) { return method === "PATCH" ? t.update(x.id, body || {}) : t.remove(x.id).then(function () { return x; }); })); });
    job.then(function (res) { put(p.stateKey, res); L(label + " " + name + ": " + res.length + " rows"); if (method !== "GET" && window.__IEDataRefresh) window.__IEDataRefresh(); })
      .catch(function (e) { L(label + " " + name + " failed: " + ((e && e.message) || "error"), "error"); });
    return name;
  }
  function http(p, method) {
    if (!/^https:\/\//.test(p.url || "")) { L("Request needs an https:// URL", "error"); return "bad url"; }
    var opt = { method: method };
    if (method !== "GET" && p.body != null) { opt.body = typeof p.body === "string" ? p.body : JSON.stringify(p.body); opt.headers = { "Content-Type": "application/json" }; }
    fetch(p.url, opt).then(function (r) { return r.text().then(function (x) { var v = x; try { v = JSON.parse(x); } catch (e) {} put(p.stateKey, v); L(method + " " + p.url + " -> " + r.status, r.ok ? "success" : "error"); }); })
      .catch(function () { L(method + " " + p.url + " blocked or offline", "error"); });
    return p.url;
  }
  function frames3D(doc, out) {
    out = out || []; var fs = doc.querySelectorAll("iframe");
    for (var i = 0; i < fs.length; i++) { var src = fs[i].getAttribute("src") || ""; if (/imagine-engine\/blocks\/|\/imagine-studio|\/level\//.test(src) || fs[i].getAttribute("data-ie-3d") === "1") out.push(fs[i].contentWindow); else { try { frames3D(fs[i].contentDocument, out); } catch (e) {} } }
    return out;
  }
  function send3D(msg) { var f = frames3D(document); f.forEach(function (w) { try { w.postMessage(msg, "*"); } catch (e) {} }); if (!f.length) L("No 3D block on this page", "warning"); return f.length; }
  window.__IE3DSend = send3D;
  function toast(msg, type) {
    var d = document.createElement("div");
    d.textContent = msg;
    d.style.cssText = "position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:10000;padding:10px 16px;border-radius:12px;font:12px system-ui;color:#fff;box-shadow:0 10px 30px #0008;background:" + (type === "error" ? "#b91c1c" : type === "warning" ? "#b45309" : "linear-gradient(135deg,#0d9488,#a21caf)");
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600);
  }
  function makeCtx(node) {
    var ie = window.__IE || {};
    return {
      state: window.__IEState,
      getState: function (k) { return window.__IEState[k]; },
      setState: function (patch) { Object.assign(window.__IEState, patch || {}); },
      addSection: function (w) { if (ie.widgets && ie.widgets.indexOf(w) > -1) ie.addWidget(w); else L("Unknown widget " + w, "error"); },
      removeSection: function (id) { ie.removeSection(id); },
      notify: function (m, t) { toast(String(m), t); },
      log: function (m) { L("script: " + m, "log"); },
      db: function (table) {
        return {
          select: function (o) { return dbq(Object.assign({ table: table }, o || {}), "GET", null, "select"); },
          insert: function (v) { return dbq({ table: table }, "POST", v, "insert"); },
        };
      },
      fetch: function (url, o) { return fetch(url, o); },
      broadcast: function (action, payload) { return window.__IEAppBus.broadcast(action, payload); },
      on: function (event, cb) { return window.__IEAppBus.on(event, function (p) { try { cb(p, makeCtx(node)); } catch (e) { L("ctx.on " + event + ": " + e.message, "error"); } }); },
      node: node,
    };
  }

  /* ---------- App bus: Flow <-> running live apps / games (apps/*) ---------- */
  (function () {
    var subs = {};
    function frames() {
      var out = [];
      (function walk(doc) { try { doc.querySelectorAll("iframe").forEach(function (f) { if (/\/imagine-engine\/blocks\/|\/imagine-studio|\/level\//.test(f.getAttribute("src") || "") || f.getAttribute("data-ie-3d") === "1") out.push(f); else { try { walk(f.contentDocument); } catch (e) {} } }); } catch (e) {} })(document);
      return out;
    }
    window.addEventListener("message", function (e) {
      var d = e.data; if (!d || !d.ieBus || !d.event) return;
      window.__IEState["app:" + d.event] = d.payload === undefined ? true : d.payload;
      (subs[d.event] || []).concat(subs["*"] || []).forEach(function (cb) { try { cb(d.payload, d.event); } catch (x) {} });
      if (window.__IEBus) try { if (window.__IEBus.set) window.__IEBus.set("app:" + d.event, window.__IEState["app:" + d.event]); else if (window.__IEBus.emit) window.__IEBus.emit("app:" + d.event, d.payload); } catch (x) {}
      runAppTriggers(d.event, d.payload);
    });
    /* Flow trigger nodes with params.appEvent (or event) equal to an IE.emit name run their chain */
    function runAppTriggers(ev, payload) {
      var raw = window.__IE && window.__IE.raw; if (!raw || !raw.nodes) return;
      var nodes = raw.nodes || [], links = raw.links || [], byId = {};
      nodes.forEach(function (n) { byId[n.id] = n; });
      var starts = nodes.filter(function (n) { var p = n.params || {}; return n.kind === "trigger" && (p.appEvent === ev || p.event === ev || p.appEvent === "*"); });
      starts.forEach(function (t) {
        window.__IEState.event = { name: ev, payload: payload };
        if (window.__IE.log) window.__IE.log("App event " + ev + " → " + (t.label || t.id));
        var q = [t.id], seen = {}, steps = 0;
        while (q.length && steps++ < 200) {
          var id = q.shift(); if (seen[id]) continue; seen[id] = 1; var n = byId[id]; if (!n) continue; var port = null;
          try {
            if (n.kind === "customScript" || (n.kind !== "trigger" && n.code)) window.__IEMeta && window.__IEMeta(n.code || (n.params || {}).code || "", n);
            else if (n.kind === "condition") { var ex = (n.params || {}).expression || (n.params || {}).condition; if (ex) { port = !!Function("state", "event", "payload", "return (" + ex + ")")(window.__IEState, window.__IEState.event, payload) ? "true" : "false"; } }
            else if (n.kind !== "trigger" && window.__IEX && typeof window.__IEX[n.subType] === "function") window.__IEX[n.subType](Object.assign({}, n.params || {}), n);
          } catch (e) { if (window.__IE.log) window.__IE.log((n.label || n.id) + ": " + e.message, "error"); continue; }
          links.forEach(function (l) { if (l.from === id && (!port || !l.fromPort || l.fromPort === port)) q.push(l.to); });
        }
      });
    }
    window.__IEAppBus = {
      broadcast: function (action, payload) { var fs = frames(); fs.forEach(function (f) { try { f.contentWindow.postMessage({ __IE_ACTION: String(action), payload: payload }, "*"); } catch (e) {} }); return fs.length; },
      on: function (event, cb) { (subs[event] = subs[event] || []).push(cb); return function () { subs[event] = (subs[event] || []).filter(function (x) { return x !== cb; }); }; },
    };
  })();
  // turn module / TypeScript style scripts into plain JS that runs inside Function("ctx", code)
  window.__IESan = function (code) {
    code = String(code || "").replace(/\r/g, "")
      .replace(/^\s*import\s[^\n]*$/gm, "")
      .replace(/\bexport\s+default\s+/g, "var __def = ")
      .replace(/\bexport\s+/g, "")
      .replace(/\(\s*ctx\s*:\s*[A-Za-z_$][\w$<>\[\]]*\s*\)/g, "(ctx)")
      .replace(/\)\s*:\s*(?:Promise<[^>]*>|[A-Za-z_$][\w$]*(?:\[\])?)\s*(=>|\{)/g, ") $1")
      .replace(/\bas\s+(?:any|unknown|string|number|boolean)\b/g, "");
    var fn = code.match(/(?:function\s+|(?:const|let|var)\s+)([A-Za-z_$][\w$]*)\s*(?:\(|=\s*(?:async\s*)?(?:\(|[A-Za-z_$][\w$]*\s*=>|function))/);
    if (/var __def = /.test(code)) code += "\n;return typeof __def==='function'?__def(ctx):__def;";
    else if (fn) code += "\n;return typeof " + fn[1] + "==='function'?" + fn[1] + "(ctx):undefined;";
    return code;
  };
  window.__IEMeta = function (code, node) {
    code = String(code || "").replace(/\bexport\s+(default\s+)?/g, "");
    var fn = code.match(/function\s+([A-Za-z_$][\w$]*)\s*\(/);
    try { new Function("ctx", code + (fn ? "\nreturn " + fn[1] + "(ctx);" : ""))(makeCtx(node)); }
    catch (e) { L("Metascript error: " + e.message, "error"); throw e; }
  };
  window.__IEX = {
    addToCart: function (p) { window.__IECart.add({ name: p.name, price: p.price, image: p.image, qty: p.qty }); return p.name; },
    openCart: function () { window.__IECart.open(); return "open"; },
    checkout: function () { window.__IECart.checkout(); return "checkout"; },
    clearCart: function () { window.__IECart.clear(); return "cleared"; },
    setCartConfig: function (p) { window.__IECart.setConfig(p.config || p); return "cart updated"; },
    addPage: function (p) { window.__IE.addPage(p.name); return p.name; },
    goPage: function (p) { var ie = window.__IE, pg = (ie.pages || []).filter(function (x) { return x.id === p.pageId || x.name === p.name; })[0]; if (!pg) throw new Error("No such page"); ie.goPage(pg.id); return pg.name; },
    fetchData: function (p) { return http(p, "GET"); },
    httpRequest: function (p) { return http(p, String(p.method || "POST").toUpperCase()); },
    dbSelect: function (p) { return dbq(p, "GET", null, "select"); },
    dbInsert: function (p) { return dbq(p, "POST", p.values || {}, "insert"); },
    dbUpdate: function (p) { return dbq(p, "PATCH", p.values || {}, "update"); },
    dbDelete: function (p) { return dbq(p, "DELETE", null, "delete"); },
    removeSection: function (p) { if (!p.sectionId) return "no section id"; window.__IE.removeSection(p.sectionId); return p.sectionId; },
    showToast: function (p) { toast(p.message || "Done", p.type); return p.message; },
    requireAuth: function () { if (!token()) { toast("Please sign in first", "warning"); throw new Error("Not signed in"); } return "signed in"; },
    getUser: function (p) { var t = token(); if (!t) throw new Error("Not signed in"); try { var u = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); put(p.stateKey || "user", { id: u.sub, email: u.email }); return u.email || u.sub; } catch (e) { throw new Error("Could not read user"); } },
    redirect: function (p) { if (!/^https?:\/\//.test(p.url || "")) throw new Error("Invalid URL"); window.open(p.url, p.newTab === false ? "_top" : "_blank", "noopener"); return p.url; },
    runScript: function (p, node) { window.__IEMeta(p.code || "", node); return "done"; },
    onTimer: function (p, node) {
      window.__IETimers = window.__IETimers || {};
      clearInterval(window.__IETimers[node.id]);
      var ms = Math.max(5000, Number(p.everyMs) || 60000);
      window.__IETimers[node.id] = setInterval(function () { L("Timer " + node.id + " tick"); }, ms);
      return "every " + ms + "ms";
    },

    /* ---- live data + search ---- */
    liveQuery: function (p, node) {
      window.__IETimers = window.__IETimers || {}; clearInterval(window.__IETimers[node.id]);
      var tick = function () {
        var rc = useRemote(p);
        if (rc) { var qs = "select=*&limit=" + (Number(p.limit) || 50) + (rfilter(p, p.op) ? "&" + rfilter(p, p.op) : "") + (p.orderBy ? "&order=" + encodeURIComponent(p.orderBy) + "." + (p.desc === false ? "asc" : "desc") : "");
          rq(rc, p.table, "GET", qs).then(function (j) { var prev = JSON.stringify(window.__IEState[p.stateKey || "live"]); if (prev !== JSON.stringify(j)) { (window.__IEBus ? window.__IEBus.set : put)(p.stateKey || "live", j); L("liveQuery " + p.table + " (Supabase): " + j.length + " rows (updated)"); } })
            .catch(function (e) { L("liveQuery " + p.table + " (Supabase) failed: " + e.message, "error"); }); return; }
        var D = window.__IEData, t = D && p.table && D.table(p.table, p.app); if (!t) { L("liveQuery: choose a table name", "error"); return; }
        t.list().then(function (rows) {
          var j = rows.filter(dbMatch(p));
          if (p.orderBy) { var dd = p.desc === false ? 1 : -1; j.sort(function (a, b) { return a[p.orderBy] > b[p.orderBy] ? dd : a[p.orderBy] < b[p.orderBy] ? -dd : 0; }); }
          j = j.slice(0, Number(p.limit) || 50);
          var prev = JSON.stringify(window.__IEState[p.stateKey || "live"]); if (prev !== JSON.stringify(j)) { (window.__IEBus ? window.__IEBus.set : put)(p.stateKey || "live", j); L("liveQuery " + p.table + ": " + j.length + " rows (updated)"); }
        }).catch(function () { L("liveQuery " + p.table + " failed", "error"); });
      };
      tick(); window.__IETimers[node.id] = setInterval(tick, Math.max(3000, Number(p.refreshMs) || 10000));
      return "watching " + p.table;
    },
    smartSearch: function (p) {
      var src = window.__IEState[p.sourceKey || "rows"]; if (!Array.isArray(src)) throw new Error("State " + (p.sourceKey || "rows") + " is not a list");
      var q = String(p.query != null ? p.query : (window.__IEState[p.queryKey || "query"] || "")).toLowerCase().trim(), keys = p.keys && p.keys.length ? p.keys : null;
      var lev = function (a, b) { if (a === b) return 0; var m = [], i, j; for (i = 0; i <= b.length; i++) m[i] = [i]; for (j = 0; j <= a.length; j++) m[0][j] = j; for (i = 1; i <= b.length; i++) for (j = 1; j <= a.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (b[i - 1] === a[j - 1] ? 0 : 1)); return m[b.length][a.length]; };
      var words = q.split(/\s+/).filter(Boolean);
      var scored = src.map(function (row) {
        var text = (keys ? keys.map(function (k) { return row[k]; }) : Object.values(row || {})).filter(function (v) { return v != null; }).join(" ").toLowerCase(), toks = text.split(/[^a-z0-9]+/).filter(Boolean), sc = 0;
        words.forEach(function (w) { if (text.indexOf(w) > -1) { sc += 3; return; } var best = 9; toks.forEach(function (t) { var d = lev(w, t.slice(0, w.length + 1)); if (d < best) best = d; }); if (best <= Math.max(1, Math.floor(w.length / 4))) sc += 2 - best * .5; });
        return { row: row, sc: sc };
      }).filter(function (x) { return !words.length || x.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, Number(p.limit) || 20).map(function (x) { return x.row; });
      (window.__IEBus ? window.__IEBus.set : put)(p.stateKey || "results", scored); return scored.length + " matches";
    },
    aiSearch: function (p) {
      var src = window.__IEState[p.sourceKey || "rows"]; if (!Array.isArray(src)) throw new Error("State " + (p.sourceKey || "rows") + " is not a list");
      if (!token()) { toast("Sign in required for AI search", "warning"); throw new Error("Sign in required for AI search"); }
      var list = src.slice(0, 200).map(function (r, i) { return i + ": " + JSON.stringify(r).slice(0, 300); }).join("\n");
      fetch(FN, { method: "POST", headers: hdr(), body: JSON.stringify({ action: "chat", tab: "flow", messages: [{ role: "user", content: "Rank these items by how well they match the request \"" + (p.query || "") + "\". Reply with ONLY a JSON array of item numbers, best first, at most " + (Number(p.limit) || 10) + ".\n" + list }], context: { plain: true } }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j.error) { L("aiSearch: " + j.error, "error"); return; } var m = String(j.text || "").match(/\[[\d,\s]*\]/); var ids = m ? JSON.parse(m[0]) : [];
          var out = ids.map(function (i) { return src[i]; }).filter(Boolean); (window.__IEBus ? window.__IEBus.set : put)(p.stateKey || "results", out); L("aiSearch: " + out.length + " matches"); })
        .catch(function () { L("aiSearch network error", "error"); });
      return "searching";
    },
    aggregate: function (p) {
      var src = window.__IEState[p.sourceKey || "rows"]; if (!Array.isArray(src)) throw new Error("State " + (p.sourceKey || "rows") + " is not a list");
      var g = {}, f = p.field, fn = p.fn || "count";
      src.forEach(function (r) { var k = p.groupBy ? String(r[p.groupBy]) : "all"; (g[k] = g[k] || []).push(r); });
      var out = Object.keys(g).map(function (k) { var rows = g[k], nums = rows.map(function (r) { return Number(r[f]) || 0; }), sum = nums.reduce(function (a, b) { return a + b; }, 0);
        var v = fn === "sum" ? sum : fn === "avg" ? (nums.length ? sum / nums.length : 0) : fn === "min" ? Math.min.apply(null, nums) : fn === "max" ? Math.max.apply(null, nums) : rows.length; return { group: k, value: Math.round(v * 100) / 100 }; })
        .sort(function (a, b) { return p.sort === "asc" ? a.value - b.value : b.value - a.value; }).slice(0, Number(p.limit) || 100);
      (window.__IEBus ? window.__IEBus.set : put)(p.stateKey || "summary", p.groupBy ? out : (out[0] ? out[0].value : 0)); return out.length + " groups";
    },
    /* ---- 3D scene blueprint steps (sent to every 3D block on the page) ---- */
    set3D: function (p) { return send3D({ __IE3D: "set", cfg: p.settings || p }) + " 3D blocks updated"; },
    spawn3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "spawn" }, p)) + " spawned " + (p.id || p.shape || "box"); },
    move3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "move" }, p)) + " moved " + p.id; },
    color3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "color" }, p)) + " recolored " + p.id; },
    scale3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "scale" }, p)) + " scaled " + p.id; },
    rotate3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "rotate" }, p)) + " rotated " + p.id; },
    spin3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "spin" }, p)) + " spinning " + p.id; },
    visible3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "visible" }, p)) + " visibility " + p.id; },
    camera3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "camera" }, p)) + " camera moved"; },
    light3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "light" }, p)) + " lights updated"; },
    theater3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "theater" }, p)) + " theater " + (p.kind || "screen"); },
    remove3D: function (p) { return send3D(Object.assign({ __IE3D: "cmd", op: "remove" }, p)) + " removed " + p.id; },
    on3DEvent: function (p) {
      if (!window.__IEBus || !p.event) throw new Error("Choose an event, e.g. game:over");
      window.__IE3DSubs = window.__IE3DSubs || {}; if (window.__IE3DSubs[p.event]) window.__IE3DSubs[p.event]();
      window.__IE3DSubs[p.event] = window.__IEBus.subscribe(p.event, function (v) { if (p.message) toast(String(p.message).replace("{value}", typeof v === "object" ? JSON.stringify(v) : v)); if (p.stateKey && p.stateKey !== p.event) put(p.stateKey, v); L("3D event " + p.event); });
      return "listening " + p.event;
    },
    aiGenerate: function (p) {
      var t = token(); if (!t) throw new Error("Not signed in");
      fetch(FN, { method: "POST", headers: hdr(), body: JSON.stringify({ action: "chat", tab: "flow", messages: [{ role: "user", content: String(p.prompt || "") }], context: { plain: true } }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j.error) { L("aiGenerate: " + j.error, "error"); return; } put(p.stateKey || "ai", j.text); L("aiGenerate saved to state." + (p.stateKey || "ai")); })
        .catch(function () { L("aiGenerate network error", "error"); });
      return "asked AI";
    },
  };

  /* Admin tab visible only to Startup Factory Hub admins */
  var adminCss = document.createElement("style");
  adminCss.textContent = '[data-mode="admin"]{display:none!important}';
  document.head.appendChild(adminCss);
  (function () {
    var t = token(); if (!t) return;
    fetch(FN, { method: "POST", headers: hdr(), body: JSON.stringify({ action: "whoami" }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.isAdmin) adminCss.textContent = ""; })
      .catch(function () {});
  })();

  var css = document.createElement("style");
  css.textContent =
    ".iea{display:flex;flex-direction:column;height:100%;min-height:0;background:#0a0a0c;color:#e4e4e7;font:12px/1.5 system-ui,sans-serif}" +
    ".iea-h{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #27272a}" +
    ".iea-h img{width:26px;height:26px;border-radius:50%;box-shadow:0 0 12px #d946ef66}" +
    ".iea-t{font-weight:600;background:linear-gradient(90deg,#5eead4,#e879f9);-webkit-background-clip:text;color:transparent}" +
    ".iea-s{font-size:10px;color:#71717a}.iea-x{margin-left:auto;background:none;border:0;color:#71717a;cursor:pointer;font-size:11px}" +
    ".iea-l{flex:1 1 0;min-height:0;overflow-y:scroll;overflow-x:hidden;padding:12px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;scrollbar-color:#52525b #18181b}.iea-l::-webkit-scrollbar{width:8px}.iea-l::-webkit-scrollbar-track{background:#18181b}.iea-l::-webkit-scrollbar-thumb{background:#52525b;border-radius:8px}.iea-l::-webkit-scrollbar-thumb:hover{background:#71717a}" +
    "#ie-ai-slot{width:360px!important;min-width:360px!important;flex:0 0 360px!important;overflow:hidden}#ie-ai-slot>.iea{display:flex;flex-direction:column;height:100%;max-height:100%}.iea-l{overscroll-behavior:contain}.iea-h,.iea-f,.iea-att,.iea-cr{flex-shrink:0}" +
    ".iea-ph{margin-top:8px;border:1px solid #3f3f46;border-radius:10px;padding:8px 10px;background:#111114}.iea-ph ol{margin:4px 0 6px;padding-left:18px}.iea-ph li.ok{color:#71717a;text-decoration:line-through}" +
    ".iea-u{align-self:flex-end;max-width:88%;background:linear-gradient(135deg,#14b8a6,#a21caf);color:#fff;padding:8px 11px;border-radius:14px 14px 4px 14px}" +
    ".iea-a{max-width:100%;color:#d4d4d8;line-height:1.6}.iea-a p{margin:0 0 8px}.iea-a p:last-child{margin-bottom:0}.iea-a ul,.iea-a ol{margin:4px 0 8px;padding-left:18px}.iea-a li{margin:2px 0}.iea-a li::marker{color:#5eead4}.iea-hd{margin:12px 0 6px;font-weight:600;color:#fafafa;letter-spacing:.01em}h2.iea-hd{font-size:14px}h3.iea-hd{font-size:13px}h4.iea-hd{font-size:12px;color:#a1a1aa;text-transform:uppercase;font-size:10.5px;letter-spacing:.06em}.iea-a h2.iea-hd:first-child,.iea-a h3.iea-hd:first-child{margin-top:0}.iea-a b{color:#fafafa;font-weight:600}.iea-a a{color:#5eead4}.iea-q{border-left:2px solid #5eead4;padding:4px 10px;margin:6px 0;color:#a1a1aa;background:#5eead40d;border-radius:0 6px 6px 0}.iea-hr{border:0;border-top:1px solid #27272a;margin:10px 0}.iea-tb{border-collapse:collapse;margin:6px 0 10px;width:100%;font-size:11px}.iea-tb th,.iea-tb td{border:1px solid #27272a;padding:4px 6px;text-align:left}.iea-tb th{background:#18181b;color:#fafafa}.iea-d{margin-top:6px;font-size:10px;color:#5eead4}" +
    ".iea-pre{background:#18181b;border:1px solid #27272a;border-radius:8px;padding:8px;overflow:auto;font:11px/1.4 ui-monospace,monospace;white-space:pre}" +
    ".iea-code{background:#18181b;padding:1px 4px;border-radius:4px;font-family:ui-monospace,monospace}" +
    ".iea-e{color:#fca5a5;font-size:11px}.iea-sug{display:flex;flex-wrap:wrap;gap:6px}" +
    ".iea-sug button{background:#18181b;border:1px solid #3f3f46;color:#d4d4d8;border-radius:999px;padding:4px 10px;font-size:11px;cursor:pointer}" +
    ".iea-f{padding:10px;border-top:1px solid #27272a;display:flex;gap:6px;align-items:flex-end}" +
    ".iea-f textarea{flex:1;resize:none;background:#18181b;border:1px solid #3f3f46;border-radius:12px;color:#fafafa;padding:8px 10px;font:12px system-ui;max-height:120px;outline:none}" +
    ".iea-f textarea:focus{border-color:#14b8a6}.iea-f button{width:34px;height:34px;border-radius:10px;border:0;cursor:pointer;background:linear-gradient(135deg,#14b8a6,#c026d3);color:#fff;font-weight:700}" +
    ".iea-f button:disabled{opacity:.4}.iea-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#5eead4;margin-right:3px;animation:ieab 1s infinite}" +
    "@keyframes ieab{0%,100%{opacity:.2}50%{opacity:1}}" +
    ".iea-fab{position:fixed;right:18px;bottom:18px;z-index:9999;width:56px;height:56px;border-radius:50%;border:0;padding:0;cursor:pointer;background:none;box-shadow:0 0 24px #d946ef88}" +
    ".iea-fab img{width:100%;height:100%;border-radius:50%}" +
    ".iea-dr{position:fixed;right:18px;bottom:84px;z-index:9999;width:380px;height:560px;max-height:calc(100vh - 110px);border:1px solid #3f3f46;border-radius:16px;overflow:hidden;box-shadow:0 20px 60px #000c}";
  document.head.appendChild(css);

  var root = document.createElement("div");
  root.className = "iea";
  root.innerHTML =
    '<div class="iea-h"><img src="' + LOGO + '" alt=""><div><div class="iea-t">Genius AI</div><div class="iea-s" id="iea-tab"></div></div><button class="iea-x" id="iea-hide" title="Hide chat (full-screen canvas)">&#171;</button><button class="iea-x" id="iea-clr">New chat</button></div>' +
    '<div class="iea-l" id="iea-l"></div>' +
    '<div class="iea-att" id="iea-att"></div>' +
    '<div class="iea-f"><div class="iea-pl"><button id="iea-plus" title="Add files">+</button><div class="iea-menu" id="iea-menu"><div class="iea-mh">Upload</div><button data-up="file">Upload file</button><button data-up="media">Upload image or video</button><div class="iea-mh">Models</div><button data-m="chat">Chat <small>ideas, analysis, plans</small></button><button data-m="build">Build <small>makes the changes</small></button><div class="iea-ms">More models coming soon</div></div></div><textarea id="iea-in" rows="2" placeholder="Describe what to build..."></textarea><button id="iea-go">&#8593;</button><button id="iea-mic" title="Dictate with your voice — transcribed on your device by our self-hosted Whisper">&#127908;</button><button id="iea-talk" title="Talk with Genius — hands-free voice conversation, replies spoken aloud">&#128222;</button></div><div class="iea-cr" data-ie-credits-pill style="display:flex;justify-content:space-between;align-items:center;padding:2px 10px 6px;font:10px system-ui;color:#a1a1aa;cursor:pointer"><span data-ie-credits-text>Credits</span><span style="color:#a78bfa">Get more</span></div>' +
    '<input type="file" id="iea-ff" multiple hidden><input type="file" id="iea-fm" accept="image/*,video/*" multiple hidden>';
  css.textContent +=
    ".iea-pl{position:relative}.iea-pl>button{width:34px;height:34px;border-radius:10px;border:1px solid #3f3f46;background:#18181b;color:#e4e4e7;font-size:18px;cursor:pointer}" +
    ".iea-menu{display:none;position:absolute;bottom:40px;left:0;width:210px;background:#0a0a0c;border:1px solid #3f3f46;border-radius:10px;padding:4px;z-index:5;box-shadow:0 10px 30px #000a}.iea-menu.on{display:block}" +
    ".iea-menu button{display:flex;justify-content:space-between;width:100%;background:none;border:0;color:#e4e4e7;text-align:left;padding:7px 8px;border-radius:6px;cursor:pointer;font-size:12px;height:auto}.iea-menu button:hover,.iea-menu button.sel{background:#27272a}" +
    ".iea-menu small{color:#71717a;font-size:10px}.iea-mh{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#71717a;padding:6px 8px 2px}.iea-ms{font-size:10px;color:#52525b;padding:4px 8px}" +
    ".iea-att{display:flex;flex-wrap:wrap;gap:4px;padding:0 10px}.iea-att span{background:#18181b;border:1px solid #3f3f46;border-radius:8px;padding:2px 8px;font-size:10px;cursor:pointer}" +
    "#iea-mic,#iea-talk{width:34px;height:38px;flex:none;border-radius:10px;border:1px solid #3f3f46;background:#18181b;color:#e4e4e7;font-size:15px;cursor:pointer;margin-left:4px}" +
    ".iea-h{flex-wrap:nowrap}.iea-h>div{min-width:0}.iea-t,.iea-s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.iea-x{flex:none;white-space:nowrap}" +
    "#iea-open{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:90;writing-mode:vertical-rl;background:#18181b;color:#e4e4e7;border:1px solid #3f3f46;border-left:0;border-radius:0 10px 10px 0;padding:10px 5px;font:11px system-ui;cursor:pointer;display:none}" +
    "#iea-mic.rec{background:#7f1d1d;border-color:#ef4444;animation:ieaPulse 1.1s infinite}" +
    "#iea-talk.on{background:#065f46;border-color:#10b981;animation:ieaPulse 1.1s infinite}" +
    "@keyframes ieaPulse{0%,100%{opacity:1}50%{opacity:.55}}";
  var model = localStorage.getItem("iea-model") || "build", atts = [];
  var list = root.querySelector("#iea-l"), input = root.querySelector("#iea-in"), go = root.querySelector("#iea-go");

  var SUG = {
    canvas: ["Build a SaaS landing page", "Add pricing and testimonials", "Make a marketplace homepage"],
    flow: ["Build a lead capture flow and run it", "Create a metascript that adds a pricing section", "Load the signed-in user and greet them"],
    dev: ["Write a React pricing component", "Explain this project's structure", "Add a shadcn form with Zod"],
    database: ["Design tables for a marketplace", "Add a Subscriptions table", "Schema for a CRM"],
    deploy: ["Pre-launch checklist", "How do I deploy this?", "Review my project for issues"],
    admin: ["How should I price AI for my users?", "Compare flat fee vs per token", "Suggest paid plan tiers"],
  };
  /* Live progress: shows what Genius is doing while a build runs, and the files it wrote afterwards */
  var stageAt = 0, stageKind = "edit";
  var liveProgress = "", progressLabel = "Reading your project...";
  function stageText() { return progressLabel; }
  function fileChips(done) {
    var files = (done || []).map(function (d) { var m = /^(?:Live app|File|Updated|Edited)\s+(\S+)/.exec(d); return m && /[\/.]/.test(m[1]) ? m[1] : null; }).filter(Boolean);
    if (!files.length) return "";
    return '<div class="iea-sug" style="margin-top:6px">' + files.slice(0, 12).map(function (f) { return '<button data-file="' + esc(f) + '" title="Open in Dev">' + esc(f) + "</button>"; }).join("") + "</div>";
  }
  function render() {
    var tab = currentTab();
    root.querySelector("#iea-tab").textContent = "Helping on " + tab.charAt(0).toUpperCase() + tab.slice(1);
    var h = "";
    if (!messages.length) {
      h += '<div class="iea-a">Hi! I can build pages on the canvas, create flows, write code, design databases and help you deploy. What are we building?</div><div class="iea-sug">' +
        (SUG[tab] || SUG.canvas).map(function (s) { return "<button>" + esc(s) + "</button>"; }).join("") + "</div>";
    }
    messages.forEach(function (m, i) {
      if (m.hidden) return; // internal build machinery: model context only, never shown (founder: builds happen without showing code or instructions)
      if (m.role === "user") h += '<div class="iea-u">' + esc(m.content) + "</div>";
      else if (m.error) h += '<div class="iea-e">' + esc(m.content) + "</div>";
      else h += '<div class="iea-a">' + md(m.display != null ? m.display : (m.chat ? m.content : stripFences(m.content))) + (m.done && m.done.length ? '<div class="iea-d">&#10003; ' + esc(m.done.join(" · ")) + "</div>" : "") + fileChips(m.done) + (m.phases && i === messages.length - 1 && !busy ? phaseBox(m) : "") + (m.chat && i === messages.length - 1 && !busy ? '<div class="iea-sug" style="margin-top:6px"><button data-impl>Build this plan</button></div>' : "") + "</div>";
    });
    if (busy && liveProgress) h += '<div class="iea-a">' + md(liveProgress) + "</div>";
    if (busy) h += '<div class="iea-a"><span class="iea-dot"></span><span class="iea-dot" style="animation-delay:.2s"></span><span class="iea-dot" style="animation-delay:.4s"></span> <span id="iea-stage" style="color:#a1a1aa;font-size:11px">' + esc(stageText()) + '</span></div>';
    list.innerHTML = h;
    list.querySelectorAll("[data-file]").forEach(function (b) { b.onclick = function () { try { window.__IE && window.__IE.setMode("dev"); } catch (e) {} }; });
    list.querySelectorAll(".iea-sug button:not([data-file])").forEach(function (b) { b.onclick = b.hasAttribute("data-impl") ? function () { model = "build"; localStorage.setItem("iea-model", model); markModel(); send("Implement the plan you just described. Make surgical changes to the existing project only."); } : function () { send(b.textContent); }; });
    list.querySelectorAll("[data-ph]").forEach(function (b) { b.onclick = function () { var last = messages[messages.length - 1]; if (last && last.phases) nextPhase(last, b.getAttribute("data-ph") === "all"); }; });
    list.scrollTop = list.scrollHeight;
    go.disabled = busy;
  }
  /* Phase plans: Genius builds what fits in one job and splits the rest into at most 4 phases */
  var autoPhases = false;
  function parsePhases(text) {
    var records = window.__IEBuild.parse(text).records;
    var p = records.filter(function (r) { return r.type === "phases"; }).pop();
    if (!p || !Array.isArray(p.phases)) return null;
    var phases = p.phases.slice(0, 4).map(String);
    return { list: phases, current: Math.max(1, Math.min(phases.length, Number(p.current) || 1)) };
  }

  function phaseBox(m) {
    var p = m.phases, left = p.list.length - p.current;
    return '<div class="iea-ph"><b>Plan in ' + p.list.length + ' phases</b><ol>' + p.list.map(function (x, k) { return '<li class="' + (k < p.current ? "ok" : "") + '">' + esc(x) + "</li>"; }).join("") + "</ol>" +
      (left > 0 ? '<div class="iea-sug"><button data-ph="all">Auto-build all remaining phases</button><button data-ph="next">Approve phase ' + (p.current + 1) + "</button></div>" : "") + "</div>";
  }
  function nextPhase(m, all) {
    var p = m.phases, n = p.current + 1; autoPhases = !!all;
    model = "build"; try { localStorage.setItem("iea-model", model); } catch (e) {} markModel();
    send("Build phase " + n + " of " + p.list.length + ": " + p.list[n - 1] + ". Keep everything already built and edit it surgically. End with the phases block marking current " + n + ".");
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(messages.slice(-60))); } catch (e) {} }

  function send(text, opts) {
    text = (text || "").trim();
    var ready = atts.filter(function (a) { return a.url; });
    if (ready.length) { text += "\n\nReference files:\n" + ready.map(function (a) { return "- " + a.name + " (" + (a.type || "file") + "): " + a.url; }).join("\n"); atts = atts.filter(function (a) { return !a.url; }); drawAtts(); }
    if (!text || busy) return;
    var t = token();
    messages.push({ role: "user", content: text, hidden: !!(opts && opts.hidden) });
    input.value = "";
    if (!t) { messages.push({ role: "assistant", error: true, content: "Please sign in to Startup Factory Hub to use Genius AI." }); render(); save(); return; }
    var mode = model === "chat" ? "chat" : "build";
    liveProgress = ""; progressLabel = "Reading your project..."; stageAt = Date.now(); stageKind = mode === "chat" ? "chat" : buildKind(text);
    busy = true; render();
    migrateLegacy().then(function () { setTimeout(function () { doSend(t, text, mode, !!(opts && opts.internal)); if (window.__IEPin) { window.__IEPin = null; drawAtts(); } }, 200); });
  }
  /* 3D Studio route: 3D world/level/scene requests (or any Build while a studio scene is on the page) go to Genius 3D inside the studio frame */
  var STUDIO3D = /\b(3d|three[- ]?d)\b|\bin the (3d )?studio\b|\b(new|another|next|game|playable|sci[- ]?fi|cyberpunk|racing|open[- ]world)\s+(level|world|map|arena)\b|\b(level|world|arena)\b.*\b(character|player|npc|car|vehicle|sketchfab|drivable|walk)|\b(game|simulator|shooter|racer|platformer|rpg)\b.*\b(character|player|level|world|drivable|car|sketchfab)\b|\bsketchfab\b|\bdrivable\b|\bplaza\b/i;
  function studioFrames() { var out = []; (function walk(doc) { try { doc.querySelectorAll("iframe").forEach(function (f) { if (/\/imagine-studio/.test(f.getAttribute("src") || "")) out.push(f); else { try { walk(f.contentDocument); } catch (e) {} } }); } catch (e) {} })(document); return out; }
  function send3DStudio(text) {
    var fr = studioFrames();
    if (!fr.length && window.__IEStudio) {
      /* open the 3D Studio workspace and build there in a fresh level */
      window.__IEStudio.open();
      var sf = window.__IEStudio.frame();
      if (sf) { sf.src = "/imagine-studio?embedded=1&genius=" + encodeURIComponent(text); messages.push({ role: "assistant", content: "Opened the 3D Studio and started building your level there. Everything stays editable by hand, and the scene file appears in the Dev tab as scenes/level.json." }); return true; }
    }
    if (!fr.length) {
      var ie = window.__IE; if (!ie || !ie.addSection) return false;
      var s = Date.now().toString(36);
      ie.addSection({ id: "sec_studio_" + s, type: "section", style: { backgroundColor: "transparent", padding: "0px", overflow: "hidden", borderRadius: "20px", minHeight: "640px" },
        children: [{ id: "emb_studio_" + s, type: "embed", content: "/imagine-studio?embed=1&genius=" + encodeURIComponent(text), style: { minHeight: "640px" } }] });
      messages.push({ role: "assistant", content: "Building your 3D level in the 3D Studio. It is fully editable by hand, and its scene file appears in the Dev tab as scenes/level.json." });
      return true;
    }
    fr.forEach(function (f) { try { f.contentWindow.postMessage({ __IEStudio: "genius", prompt: text }, "*"); } catch (e) {} });
    messages.push({ role: "assistant", content: "Sent to Genius 3D in the 3D Studio. Changes apply to the open level." });
    return true;
  }
  window.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin) return;
    var d = ev.data; if (!d || !d.__IEStudio) return;
    if (d.__IEStudio === "scene" && d.json) { try { window.__IEFiles && window.__IEFiles.put("scenes/level.json", d.json, "json"); } catch (e) {} }
    if (d.__IEStudio === "reply" && d.text) { messages.push({ role: "assistant", content: String(d.text) }); render(); save(); }
    if (d.__IEStudio === "scene" && d.json) lastStudioJson = d.json;
  });
  /* Dev tab -> 3D Studio: hand edits to scenes/level.json reload the open level */
  var lastStudioJson = null;
  setInterval(function () {
    var cur = window.__IEFiles && window.__IEFiles.get("scenes/level.json");
    if (!cur || lastStudioJson === null || cur === lastStudioJson) return;
    try { JSON.parse(cur); } catch (e) { return; }
    lastStudioJson = cur;
    studioFrames().forEach(function (f) { try { f.contentWindow.postMessage({ __IEStudio: "load", json: cur }, "*"); } catch (e) {} });
  }, 1500);
  /* Client error beacon (2026-11-03): browser-side build failures never
   * reached the server, so they were invisible. Record them in a small
   * local ring and piggyback them on the next build request; imagine-ai
   * files them into the monthly usage record where they can be counted. */
  function ieNoteError(kind, msg) {
    try {
      var ring = JSON.parse(localStorage.getItem("ie-errors") || "[]");
      ring.push({ at: new Date().toISOString(), kind: String(kind || "build"), msg: String(msg || "").slice(0, 300) });
      localStorage.setItem("ie-errors", JSON.stringify(ring.slice(-50)));
    } catch (e) {}
    try { if (window.__IErrors) window.__IErrors.push({ kind: kind, msg: String(msg || "").slice(0, 300) }); } catch (e) {}
  }
  function ieTakeErrors() {
    try { var ring = JSON.parse(localStorage.getItem("ie-errors") || "[]"); if (ring.length) localStorage.removeItem("ie-errors"); return ring.slice(-20); } catch (e) { return []; }
  }
  window.__IENoteError = ieNoteError;
  function doSend(t, text, mode, internal) {
    if (!internal && mode !== "chat" && !doSend._retried && (STUDIO3D.test(text) || studioFrames().length && /\b(scene|level|model|object|this|it)\b/i.test(text) && !/\b(page|website|app|dashboard|store)\b/i.test(text))) {
      if (send3DStudio(text)) { busy = false; render(); save(); return; }
    }
    var history = messages.filter(function (m) { return !m.error; }).map(function (m) { return { role: m.role, content: m.content }; });
    var applied = [], appliedKeys = {}, streamed = "", streamParser = window.__IEBuild.parser(function (record) {
      if (mode === "chat" || !/^(addFile|updateFile|patchFile|addLiveApp)$/.test(record.type)) return;
      var key = JSON.stringify(record); if (appliedKeys[key]) return;
      var result = runActions(JSON.stringify(record) + "\n"); appliedKeys[key] = true; applied = applied.concat(result.done);
      progressLabel = result.done[result.done.length - 1] || "Applying changes...";
    });
    window.__IEBuild.prepare().then(function () { return     fetch(FN, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + t },
      body: JSON.stringify({ action: "chat", tab: currentTab(), messages: history, clientErrors: ieTakeErrors(), context: Object.assign(ctx(text), { intent: REBUILD.test(text) ? "rebuild" : "edit", build: buildKind(text), backend: (window.__IEBackend && window.__IEBackend.summary().slice(0, 4000)) || undefined }), model: mode === "chat" ? "chat" : model, mode: mode, stream: true, protocol: "records-v1" }),
    }); })
      .then(function (r) { return window.__IEBuild.readResponse(r, function (event) {
        if (event.type === "delta") {
          streamed += event.text; if (mode !== "chat") { try { streamParser.feed(event.text); } catch (fe) { ieNoteError("stream", fe.message); } }
          var partial = streamParser.result();
          var pc = partial.clean || ""; var fi = pc.indexOf("```"); if (fi >= 0) pc = pc.slice(0, fi);
          liveProgress = mode === "chat" ? streamed : pc;
          if (!applied.length) progressLabel = "Writing your changes (" + streamed.length + " characters)...";
          render();
        } else if (event.type === "status") { progressLabel = event.message; render(); }
      }); })
      .then(function (res) {
        if (res.j.credits && res.j.credits.balance != null) window.__IECredits.set(res.j.credits.balance);
        if (!res.ok || res.j.error) { ieNoteError("server", res.j.error || ("HTTP " + (res.j.status || "?"))); messages.push({ role: "assistant", error: true, content: res.j.error || "Something went wrong." }); if (res.j.code === "no_credits") window.__IECredits.openPlans(); return; }
        if (mode === "chat") { messages.push({ role: "assistant", content: res.j.text || "", display: res.j.text, done: [], chat: true }); return; }
        needFix = false;
        var kindNow = buildKind(text), exNow = extractActions(res.j.text || "").list;
        var builtApp = exNow.some(function (a) { return /^(addLiveApp|applyTemplate|updateFile|patchFile)$/.test(a.type); });
        if (kindNow === "app" && !builtApp && !doSend._retried) {
          doSend._retried = true;
          messages.push({ role: "assistant", content: res.j.text || "", hidden: true });
          messages.push({ role: "user", hidden: true, content: "That did not build a working app. Build it now as a real React live app: write each file as a code fence like ```tsx file=apps/<Name>.tsx (root, export default function App) plus module fences under apps/<name>/..., using real libraries (lucide-react, framer-motion, recharts, zustand, date-fns, three/@react-three/fiber when 3D) and IE.db for saved data. No widgets, no Flow nodes." });
          setTimeout(function () { doSend(t, text, mode); }, 50); return "retry";
        }
        var finalParsed = extractActions(res.j.text || "");
        var remaining = finalParsed.list.filter(function (a) { return !appliedKeys[JSON.stringify(a)]; });
        var out = remaining.length ? runActions(remaining.map(function (a) { return JSON.stringify(a); }).join("\n")) : { done: [], text: "" };
        out.done = applied.concat(out.done); out.text = finalParsed.clean;
        // Renderable-output gate: a build that produced no app, no file, no
        // section and no widget has NOT built anything, whatever the reply
        // text claims. Retry once with corrective instructions; after that,
        // report honestly instead of a false success.
        var renderable = out.done.some(function (d) { return /^(Live app|File |Updated |Edited |Built section|Added |Template |Table )/.test(d); });
        if (!renderable && !doSend._retried) {
          doSend._retried = true;
          messages.push({ role: "assistant", content: res.j.text || "", hidden: true });
          messages.push({ role: "user", hidden: true, content: "That attempt produced nothing visible — no page sections, no files, no app. Build it now for real: for a landing page or site, emit addCustomSection actions carrying the complete content as children (headings, paragraphs, buttons, cards with real items and prices), OR write a complete React live app as a file record for apps/<Name>.tsx (export default function App). Never patch a file that does not exist yet — create it with its full content. Never create an empty page." });
          setTimeout(function () { doSend(t, text, mode); }, 50); return "retry";
        }
        if (!renderable && doSend._retried) {
          messages.push({ role: "assistant", error: true, content: "Genius could not build that this time — nothing was added to your project. Please try again, or describe it a little differently." });
          doSend._retried = false;
          return;
        }
        if (!finalParsed.list.length && !doSend._retried) throw new Error("The AI returned no applicable changes; no files were changed");
        var ph = parsePhases(res.j.text || "");
        messages.push({ role: "assistant", content: res.j.text || "", display: stripFences(out.text || ""), done: out.done, phases: ph });
        if (res.j.credits && res.j.credits.refunded) messages.push({ role: "assistant", error: true, content: "Genius hit an error, so your credits for that request were returned." });
        if (ph && autoPhases && ph.current < ph.list.length) { var lastM = messages[messages.length - 1]; setTimeout(function () { nextPhase(lastM, true); }, 600); }
        else if (!ph || ph.current >= ph.list.length) autoPhases = false;
        if (needFix && !doSend._retried) {
          needFix = false; doSend._retried = true;
          messages.push({ role: "user", hidden: true, content: "Those Flow nodes cannot change the running app. Make the change by editing the existing apps/* file with patchFile (exact find/replace snippets copied from the current file). Do not add Flow nodes." });
          setTimeout(function () { doSend(t, text, mode); }, 50); return "retry";
        }
        doSend._retried = false;
      })
      .catch(function (e) { autoPhases = false; doSend._retried = false; ieNoteError("build", e.message || "Network error"); messages.push({ role: "assistant", error: true, content: (e.message || "Network error. Please try again.") + (applied.length ? " Completed changes were kept." : "") }); })
      .then(function (v) { if (v === "retry") { render(); return; } busy = false; liveProgress = ""; render(); save(); input.focus(); });
  }
  go.onclick = function () { send(input.value); };

  /* Voice (founder directive 2026-10-25): dictation + realtime Talk with
   * Genius, on the SAME self-hosted voice core as every other Genius
   * surface. The host page exposes window.__sfhVoice (on-device Whisper
   * transcription + role-voiced speech); ai.js only records the mic and
   * passes audio blobs / text across the frame boundary. No Groq, no
   * cloud speech service — the audio never leaves the visitor's device
   * for transcription. */
  var micBtn = root.querySelector("#iea-mic"), talkBtn = root.querySelector("#iea-talk");
  var vRec = null, vChunks = [], talkOn = false, talkTimer = 0, talkHeard = 0, vSpeaking = false, vListening = false;
  function vBridge() { try { var w = window; while (w) { if (w.__sfhVoice) return w.__sfhVoice; if (w.parent === w) return null; w = w.parent; } } catch (e) {} return null; }
  function vNote(t) { var s = root.querySelector("#iea-tab"); if (!s) return; s.textContent = t; setTimeout(function () { try { render(); } catch (e) {} }, 2800); }
  function stripFences(t) {
    var lines = String(t || "").split("\n"), out = [], inF = false;
    for (var i = 0; i < lines.length; i++) {
      if (/^\s*```/.test(lines[i])) { inF = !inF; continue; }
      if (!inF) out.push(lines[i]);
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function vStrip(t) { return String(t || "").replace(/```[\s\S]*?```/g, " code block ").replace(/`([^`]*)`/g, "$1").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/[#>*_~|]{2,}/g, " ").replace(/\s+/g, " ").trim().slice(0, 1200); }
  function vStopTracks(stream) { try { stream && stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
  function vRecord(onBlob) {
    if (!navigator.mediaDevices || !window.MediaRecorder) { vNote("Voice input isn't supported in this browser."); vTalkOff(); return; }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      vChunks = [];
      var mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg", "audio/mp4"].filter(function (m) { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } })[0];
      var rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      vRec = rec; vListening = true;
      var startedAt = Date.now(), heard = false, silenceSince = 0, ac = null, an = null;
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an); } catch (e) {}
      var levelTimer = setInterval(function () {
        if (!an) return;
        var buf = new Uint8Array(an.fftSize); an.getByteTimeDomainData(buf);
        var sum = 0; for (var i = 0; i < buf.length; i++) { var d = (buf[i] - 128) / 128; sum += d * d; }
        var rms = Math.sqrt(sum / buf.length);
        if (rms > 0.04) { heard = true; silenceSince = 0; }
        else if (heard && Date.now() - startedAt > 900) { if (!silenceSince) silenceSince = Date.now(); if (Date.now() - silenceSince > 1600) { try { rec.stop(); } catch (e) {} } }
      }, 120);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) vChunks.push(e.data); };
      rec.onstop = function () {
        clearInterval(levelTimer); try { ac && ac.close(); } catch (e) {}
        vStopTracks(stream); if (vRec === rec) vRec = null; vListening = false;
        if (micBtn) micBtn.classList.remove("rec");
        var blob = new Blob(vChunks, { type: (vChunks[0] && vChunks[0].type) || "audio/webm" });
        if (blob.size) onBlob(blob);
      };
      rec.start(250);
      if (micBtn && !talkOn) micBtn.classList.add("rec");
    }).catch(function () { vNote("Microphone access was denied."); vTalkOff(); });
  }
  function vTranscribe(blob, done) {
    var b = vBridge();
    if (!b) { vNote("Voice loads from the full Startup Factory Hub page."); done(""); return; }
    if (micBtn) micBtn.innerHTML = "&#8230;";
    b.transcribe(blob).then(function (text) { if (micBtn) micBtn.innerHTML = "&#127908;"; done((text || "").trim()); })
      .catch(function () { if (micBtn) micBtn.innerHTML = "&#127908;"; vNote("I couldn't transcribe that — try again."); done(""); });
  }
  if (micBtn) micBtn.onclick = function () {
    if (vRec) { try { vRec.stop(); } catch (e) {} return; }
    if (talkOn) { vTalkOff(); return; }
    vRecord(function (blob) { vTranscribe(blob, function (text) { if (text) { input.value = (input.value.trim() ? input.value.trim() + " " : "") + text; input.focus(); } }); });
  };
  function vTalkOff() {
    if (!talkOn) return;
    talkOn = false; clearInterval(talkTimer);
    if (vRec) { try { vRec.stop(); } catch (e) {} }
    var b = vBridge(); if (b) b.stopSpeaking();
    if (talkBtn) { talkBtn.classList.remove("on"); talkBtn.innerHTML = "&#128222;"; }
  }
  function vTalkListen() {
    if (!talkOn || vListening || vSpeaking || busy) return;
    vRecord(function (blob) {
      if (!talkOn) return;
      vTranscribe(blob, function (text) { if (talkOn && text) send(text); });
    });
  }
  function vTalkTick() {
    if (!talkOn) return;
    if (vSpeaking || vListening) return;
    if (busy) return;
    /* A finished reply waits in messages[]: speak it, then listen again. */
    for (var i = messages.length - 1; i >= talkHeard; i--) {
      if (messages[i].role === "assistant") {
        talkHeard = messages.length;
        var b = vBridge(); if (!b) { vTalkOff(); return; }
        var spoken = vStrip(messages[i].content);
        if (!spoken) { vTalkListen(); return; }
        vSpeaking = true;
        b.speak(spoken, "Genius").then(function () { vSpeaking = false; vTalkListen(); }).catch(function () { vSpeaking = false; vTalkListen(); });
        return;
      }
    }
    talkHeard = messages.length;
    vTalkListen();
  }
  if (talkBtn) talkBtn.onclick = function () {
    if (talkOn) { vTalkOff(); return; }
    if (!vBridge()) { vNote("Voice loads from the full Startup Factory Hub page."); return; }
    talkOn = true; talkHeard = messages.length;
    talkBtn.classList.add("on"); talkBtn.innerHTML = "&#128308;";
    talkTimer = setInterval(vTalkTick, 600);
    vTalkListen();
  };
  var menu = root.querySelector("#iea-menu");
  function markModel() { menu.querySelectorAll("[data-m]").forEach(function (b) { b.classList.toggle("sel", b.getAttribute("data-m") === model); }); }
  markModel();
  root.querySelector("#iea-plus").onclick = function () { menu.classList.toggle("on"); };
  menu.querySelectorAll("[data-m]").forEach(function (b) { b.onclick = function () { model = b.getAttribute("data-m"); localStorage.setItem("iea-model", model); markModel(); menu.classList.remove("on"); }; });
  menu.querySelectorAll("[data-up]").forEach(function (b) { b.onclick = function () { menu.classList.remove("on"); root.querySelector(b.getAttribute("data-up") === "file" ? "#iea-ff" : "#iea-fm").click(); }; });
  window.__IEPinSet = function (d) {
    if (!d) { window.__IEPin = null; drawAtts(); return; }
    var parts = String(d.loc || "").split(":"); window.__IEPin = { file: parts.slice(0, -2).join(":"), line: parts.slice(-2)[0], tag: d.tag, text: d.text };
    if (model === "chat") { model = "build"; try { localStorage.setItem("iea-model", model); } catch (e) {} }
    drawAtts(); try { input.focus(); } catch (e) {}
  };
  function drawAtts() { var a = root.querySelector("#iea-att"), pin = window.__IEPin; a.innerHTML = (pin ? '<span data-pin title="Genius AI will edit this exact element. Click to remove.">Selected &lt;' + esc(pin.tag || "el") + "&gt; " + esc(pin.file) + ":" + esc(String(pin.line)) + " &times;</span>" : "") + atts.map(function (x, i) { return '<span data-i="' + i + '" title="Remove">' + esc(x.name) + (x.url ? "" : " (uploading)") + " &times;</span>"; }).join(""); a.querySelectorAll("span").forEach(function (sp) { if (sp.hasAttribute("data-pin")) { sp.onclick = function () { window.__IEPinSet(null); }; return; } sp.onclick = function () { atts.splice(+sp.getAttribute("data-i"), 1); drawAtts(); }; }); }
  function uid(t) { try { return JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub; } catch (e) { return ""; } }
  function upload(files) {
    var t = token(); if (!t) { messages.push({ role: "assistant", error: true, content: "Please sign in to upload files." }); render(); return; }
    Array.prototype.forEach.call(files, function (f) {
      var item = { name: f.name, type: f.type, url: "" }; atts.push(item); drawAtts();
      var path = uid(t) + "/imagine-ai/" + Date.now() + "-" + f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      fetch(SB + "/storage/v1/object/imagine-media/" + path, { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + t, "Content-Type": f.type || "application/octet-stream", "x-upsert": "true" }, body: f })
        .then(function (r) { if (!r.ok) return r.json().then(function (j) { throw new Error(j.message || j.error || "Upload failed"); }); item.url = SB + "/storage/v1/object/public/imagine-media/" + path; drawAtts(); })
        .catch(function (e) { atts.splice(atts.indexOf(item), 1); drawAtts(); messages.push({ role: "assistant", error: true, content: f.name + ": " + e.message }); render(); });
    });
  }
  ["#iea-ff", "#iea-fm"].forEach(function (sel) { var el = root.querySelector(sel); el.onchange = function () { upload(el.files); el.value = ""; }; });

  // Prompts from the Startup Factory Hub assistant bubble (parent window, same origin only)
  window.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin || !ev.data || ev.data.iea !== "send") return;
    var id = ev.data.id, before = messages.length;
    send(String(ev.data.text || ""));
    var poll = setInterval(function () {
      if (busy) return;
      clearInterval(poll);
      var last = messages.slice(before).filter(function (m) { return m.role === "assistant"; }).pop();
      var text = last ? (last.display || last.content) + (last.done && last.done.length ? "\n\nDone: " + last.done.join(", ") : "") : "Done.";
      ev.source && ev.source.postMessage({ iea: "reply", id: id, text: text }, location.origin);
    }, 300);
  });

  // Self-healing: live apps report crashes; "Auto-repair with AI" sends the broken file + stack for a surgical patch
  var healAt = {};
  window.__IEAutoHeal = function (d) {
    d = d || {}; var f = String(d.file || ""); if (!f || busy) return false;
    if (healAt[f] && Date.now() - healAt[f] < 20000) return false; healAt[f] = Date.now();
    var srcTxt = ""; try { srcTxt = (window.__IEFiles && window.__IEFiles.get(f)) || ""; } catch (e) {}
    if (model === "chat") { model = "build"; try { localStorage.setItem("iea-model", model); } catch (e) {} }
    send("Auto-repair: the live app " + f + " crashed with this error. Fix it with patchFile on the exact broken code; keep every working feature and do not rebuild.\n\nError: " + String(d.message || "").slice(0, 800) + (d.stack ? "\nStack: " + String(d.stack).slice(0, 1200) : "") + (srcTxt ? "\n\nCurrent " + f + " (first 6000 chars):\n" + srcTxt.slice(0, 6000) : ""), { hidden: true, internal: true });
    return true;
  };
  // Automatic repair: per-file cap every 5 minutes, waits while Genius is
  // busy. Plan-aware (finish plan Job 9): free stays at 2 tries; paying
  // plans and admins get 8. The tier is window.__IEPlanTier, published by
  // the credits module below from the imagine-ai credits action — the same
  // paid test the server uses (plan set and not "free", or admin). It
  // defaults to free until the first credits refresh lands.
  var FREE_HEAL_CAP = 2, PRO_HEAL_CAP = 8, HEAL_WINDOW_MS = 300000;
  function healCap() {
    var t = String(window.__IEPlanTier || "free").toLowerCase();
    return t && t !== "free" ? PRO_HEAL_CAP : FREE_HEAL_CAP;
  }
  var healTries = {};
  function autoHeal(d, wait) {
    var f = String(d.file || ""); if (!f) return;
    var t = healTries[f] = (healTries[f] || []).filter(function (x) { return Date.now() - x < HEAL_WINDOW_MS; });
    if (t.length >= healCap()) return;
    if (busy) { if ((wait || 0) < 20) setTimeout(function () { autoHeal(d, (wait || 0) + 1); }, 3000); return; }
    if (window.__IEAutoHeal(d)) t.push(Date.now());
  }
  window.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin && ev.origin !== "null") return;
    var d = ev.data; if (!d || typeof d !== "object") return;
    if (d.ie === "liveapp-error") { ieNoteError("liveapp", (d.file || "") + ": " + (d.message || "")); try { window.__IE && window.__IE.log("Live app " + d.file + " crashed: " + d.message + " (Genius AI is repairing it)", "error"); } catch (e) {} setTimeout(function () { autoHeal(d); }, 800); }
    if (d.ie === "liveapp-autoheal") window.__IEAutoHeal(d);
  });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value); } });
  root.querySelector("#iea-clr").onclick = function () { messages = []; save(); render(); };
  /* Chat collapse (founder, 2026-11-03): hide the chat column for a
   * full-screen canvas; a slim left-edge tab brings it back. */
  var chatHidden = localStorage.getItem("iea-hide") === "1", openPill = null;
  function applyChatVis() {
    var slot = document.getElementById("ie-ai-slot");
    if (slot) slot.style.display = chatHidden ? "none" : "";
    if (!openPill) { openPill = document.createElement("button"); openPill.id = "iea-open"; openPill.type = "button"; openPill.textContent = "Genius AI \u00BB"; openPill.title = "Open Genius AI chat"; openPill.onclick = function () { chatHidden = false; localStorage.setItem("iea-hide", "0"); applyChatVis(); }; document.body.appendChild(openPill); }
    openPill.style.display = chatHidden ? "block" : "none";
  }
  var hideBtn = root.querySelector("#iea-hide");
  if (hideBtn) hideBtn.onclick = function () { chatHidden = true; localStorage.setItem("iea-hide", "1"); applyChatVis(); };
  setInterval(applyChatVis, 700);

  // Floating launcher for Flow / Dev / Database / Deploy (and canvas when AI tab closed)
  var fab = document.createElement("button");
  fab.className = "iea-fab"; fab.title = "Genius AI"; fab.innerHTML = '<img src="' + LOGO + '" alt="Genius AI">';
  var drawer = document.createElement("div"); drawer.className = "iea-dr"; drawer.style.display = "none";
  var open = false;
  fab.onclick = function () { open = !open; place(); };

  var lastMode = "";
  function place() {
    var slot = document.getElementById("ie-ai-slot");
    if (slot) {
      if (root.parentNode !== slot) slot.appendChild(root);
      drawer.style.display = "none";
      fab.style.display = "none";
    } else if (true) {
      // AI chat lives only inside an AI tab slot; never float over other tabs.
      fab.style.display = "none"; drawer.style.display = "none";
      if (root.parentNode && root.parentNode !== drawer) root.parentNode.removeChild(root);
    } else if (window.top !== window) {
      // Embedded in Startup Factory Hub: the site's single assistant bubble handles chat.
      fab.style.display = "none"; drawer.style.display = "none";
    } else {
      if (root.parentNode !== drawer) drawer.appendChild(root);
      if (!fab.parentNode) { document.body.appendChild(fab); document.body.appendChild(drawer); }
      fab.style.display = "block";
      drawer.style.display = open ? "block" : "none";
    }
    if (currentTab() !== lastMode) { lastMode = currentTab(); render(); }
  }
  function start() {
    render();
    place();
    new MutationObserver(place).observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
    setTimeout(function () { input.focus(); }, 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

/* ---------- AI credits: balance pill (header + chat) and plans modal ---------- */
(function () {
  var SB = "https://zqiihhmdsdgwdcwmryym.supabase.co", FN = SB + "/functions/v1/imagine-ai", CK = SB + "/functions/v1/create-genius-checkout", PT = SB + "/functions/v1/customer-portal";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpxaWloaG1kc2Rnd2Rjd21yeXltIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0MTAyMDcsImV4cCI6MjA3Mzk4NjIwN30.ppEJAvP7mVrX-6uXA1_AlaJEDHPBcb297irRyBBT3YI";
  var PLANS = [
    // Same plans as src/lib/genius-plans.ts; checkout refuses any other price.
    { name: "Imagine Starter", price: 9, credits: 180, id: "price_1UNF7bK5N1RcUVuYHlnpmkkA" },
    { name: "Imagine Pro", price: 29, credits: 600, id: "price_1UNF7vK5N1RcUVuY121ICYxa" },
    { name: "Imagine Studio", price: 60, credits: 1400, id: "price_1UNapwK5N1RcUVuYx1SW05kL" }
  ];
  function token() {
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { try { return JSON.parse(localStorage.getItem(k)).access_token; } catch (e) {} } }
    return null;
  }
  function post(url, body) {
    var t = token(); if (!t) return Promise.reject(new Error("Please sign in first."));
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + t }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || j.error) throw new Error(j.error || "Request failed"); return j; }); });
  }
  var state = { balance: null, admin: false, plan: "free" };
  // Finish plan Job 9: publish the plan tier so plan-aware features in the
  // chat module (the auto-heal cap) can read it as window.__IEPlanTier.
  // Admin counts as paid, matching the server's paid test in imagine-ai.
  function publishTier() { try { window.__IEPlanTier = state.admin ? "admin" : String(state.plan || "free"); } catch (e) {} }
  publishTier();
  function fmt(n) { return (Math.round(n * 10) / 10).toLocaleString(); }
  function paint() {
    var txt = !token() ? "Sign in for credits" : state.admin ? "Admin: unlimited" : state.balance == null ? "Credits" : fmt(state.balance) + " credits";
    var col = state.admin || state.balance == null ? "#e4e4e7" : state.balance <= 0 ? "#f87171" : state.balance <= 10 ? "#fbbf24" : "#e4e4e7";
    document.querySelectorAll("[data-ie-credits-text]").forEach(function (e) { e.textContent = txt; e.style.color = col; });
  }
  function refresh() {
    if (!token()) { paint(); return; }
    post(FN, { action: "credits" }).then(function (j) { state.balance = j.balance; state.admin = !!j.isAdmin; state.plan = j.plan || "free"; publishTier(); paint(); }).catch(function () {});
  }
  var modal = null;
  function openPlans() {
    if (modal) return;
    modal = document.createElement("div");
    modal.style.cssText = "position:fixed;inset:0;z-index:400;background:rgba(0,0,0,.7);display:grid;place-items:center;padding:12px;font:13px system-ui;color:#e4e4e7";
    var cards = PLANS.map(function (p) {
      return '<div style="border:1px solid #27272a;border-radius:14px;padding:14px;background:#0f0f12;display:flex;flex-direction:column;gap:6px"><b>' + p.name + '</b><div style="font-size:24px;font-weight:700">$' + p.price + '<span style="font-size:11px;color:#71717a">/mo</span></div><div style="color:#a1a1aa;font-size:11px">' + p.credits.toLocaleString() + ' credits every month, unused credits roll over, plus 5 free daily</div><button data-buy="' + p.id + '" style="margin-top:auto;height:34px;border-radius:9999px;border:0;background:#7c3aed;color:#fff;cursor:pointer;font:600 12px system-ui">Subscribe</button></div>';
    }).join("");
    modal.innerHTML = '<div style="width:min(720px,100%);max-height:90vh;overflow:auto;background:#09090b;border:1px solid #27272a;border-radius:18px;padding:18px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:16px">Get more AI credits</b><button data-x style="background:none;border:0;color:#a1a1aa;font-size:18px;cursor:pointer">&times;</button></div>' +
      '<div style="color:#a1a1aa;font-size:12px;margin-bottom:12px">Balance: <b data-ie-credits-text></b>. Chats and small changes cost 1 credit; bigger builds cost more, depending on their size. Editing by hand, undo and versions are free. Everyone gets 5 free credits every day.</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">' + cards + '</div>' +
      '<div style="display:flex;align-items:center;margin-top:12px;gap:8px;flex-wrap:wrap;border:1px solid #27272a;border-radius:14px;padding:12px;background:#0f0f12"><b>Buy credits once</b><label style="color:#a1a1aa;font-size:11px">USD, $15 minimum <input data-amount type="number" min="15" step="1" value="15" style="width:80px;height:30px;margin-left:6px;border-radius:8px;border:1px solid #27272a;background:#18181b;color:#e4e4e7;padding:0 8px"></label><button data-pack style="margin-left:auto;height:34px;border-radius:9999px;border:0;background:#7c3aed;color:#fff;cursor:pointer;font:600 12px system-ui;padding:0 14px"></button></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:8px;flex-wrap:wrap"><span data-msg style="color:#a1a1aa;font-size:11px"></span><button data-portal style="height:30px;border-radius:9999px;border:1px solid #27272a;background:#18181b;color:#e4e4e7;padding:0 12px;cursor:pointer;font:11px system-ui">Manage billing</button></div></div>';
    document.body.appendChild(modal); paint();
    var msg = modal.querySelector("[data-msg]");
    function close() { if (modal) { modal.remove(); modal = null; } }
    modal.onclick = function (e) { if (e.target === modal) close(); };
    modal.querySelector("[data-x]").onclick = close;
    function checkout(what) {
      msg.textContent = "Opening secure checkout...";
      what.returnPath = window.top !== window ? "/imagine-engine" : location.pathname;
      post(CK, what).then(function (j) {
        // Browsers block a new tab opened after a wait; go there directly then.
        if (!window.open(j.url, "_blank")) { try { window.top.location.href = j.url; } catch (e) { location.href = j.url; } return; }
        msg.textContent = "Finish checkout in the new tab. Your credits update automatically."; poll();
      }).catch(function (e) { msg.textContent = e.message; });
    }
    modal.querySelectorAll("[data-buy]").forEach(function (b) {
      b.onclick = function () { checkout({ priceId: b.getAttribute("data-buy") }); };
    });
    var amount = modal.querySelector("[data-amount]"), pack = modal.querySelector("[data-pack]");
    function paintPack() {
      var usd = Number(amount.value) || 0;
      pack.disabled = usd < 15; pack.style.opacity = usd < 15 ? ".5" : "1";
      pack.textContent = usd < 15 ? "Buy credits" : "Buy " + Math.floor(Math.round(usd * 100) / 6).toLocaleString() + " credits";
    }
    amount.oninput = paintPack; paintPack();
    pack.onclick = function () { checkout({ priceId: "credits", amount: Number(amount.value) }); };
    modal.querySelector("[data-portal]").onclick = function () {
      post(PT, {}).then(function (j) { window.open(j.url, "_blank"); }).catch(function () { msg.textContent = "No billing account yet. Subscribe to a plan first."; });
    };
  }
  // After checkout, sync the subscription (grants monthly credits) and refresh for a few minutes.
  function poll() {
    var n = 0, iv = setInterval(function () { n++; post(SB + "/functions/v1/check-genius-plan", {}).then(function (j) { if (j.balance != null) { state.balance = j.balance; paint(); } }).catch(function () {}); if (n > 20) clearInterval(iv); }, 15000);
  }
  window.__IECredits = { refresh: refresh, openPlans: openPlans, set: function (b) { state.balance = Number(b); paint(); }, get: function () { return state.balance; } };
  document.addEventListener("click", function (e) { var p = e.target.closest && e.target.closest("[data-ie-credits-pill]"); if (!p) return; if (!token()) { signIn(); return; } openPlans(); });
  function signIn() { var w = window.top || window; var back = ""; try { back = w.location.pathname + w.location.search; } catch (er) { w = window; back = location.pathname + location.search; } try { w.location.href = "/auth?redirect=" + encodeURIComponent(back); } catch (er) { location.href = "/auth?redirect=" + encodeURIComponent(back); } }
  window.__IESignIn = signIn;
  // Header pill next to undo/redo
  setInterval(function () {
    var slot = document.getElementById("ie-hist-slot"); if (!slot || slot.querySelector("[data-ie-credits-pill]")) return;
    var b = document.createElement("button"); b.setAttribute("data-ie-credits-pill", "1"); b.title = "AI credits";
    b.style.cssText = "height:28px;border-radius:9999px;background:#18181b;border:1px solid #3b2a63;font:11px system-ui;padding:0 10px;cursor:pointer;white-space:nowrap;margin-left:4px";
    b.innerHTML = '<span data-ie-credits-text>Credits</span>'; slot.appendChild(b); paint();
  }, 500);
  // Sync plan credits once per load (monthly rollover), then keep balance fresh.
  if (token()) post(SB + "/functions/v1/check-genius-plan", {}).then(function (j) { if (j.balance != null) { state.balance = j.balance; paint(); } refresh(); }).catch(refresh); else paint();
  setInterval(refresh, 60000);
})();

/* ---------- Dev tab files + live apps (React/TSX or A-Frame HTML) ---------- */
(function () {
  function langOf(n, l) { if (l) return l; var m = /\.(\w+)$/.exec(n); return m ? m[1] : "ts"; }
  function pid() { var ie = window.__IE; return (ie && ie.raw && ie.raw.pid) || "default"; }
  function stripProseText(source) {
    var s = String(source == null ? "" : source);
    s = s.replace(/^\s*```[a-zA-Z]*\s*\n/, "").replace(/\n\s*```\s*$/, "");
    var lines = s.split("\n"), i = 0;
    while (i < lines.length) {
      var t = lines[i].trim();
      if (!t) { i++; continue; }
      if (/^(import\b|export\b|const\b|let\b|var\b|function\b|class\b|interface\b|type\b|enum\b|declare\b|abstract\b|async\b|if\b|for\b|while\b|switch\b|return\b|throw\b|try\b|do\b|@|<!doctype|<[a-zA-Z]|\/\/|\/\*|\*)/.test(t)) break;
      i++;
    }
    return i > 0 && i < lines.length ? lines.slice(i).join("\n") : s;
  }
  function put(name, content, lang) {
    // Write-time twin of the liveapp root-content guard: code files are
    // stored clean, so a prose preamble never reaches the compiler at all.
    if (/\.(tsx?|jsx?|mts)$/.test(name)) content = stripProseText(content);
    var ie = window.__IE; if (!ie || !ie.raw || !ie.raw.setFiles) return null;
    var id = "file_" + name.replace(/[^A-Za-z0-9]/g, "_");
    var folder = name.indexOf("/") > -1 ? name.split("/")[0] : undefined;
    ie.raw.setFiles(function (fs) {
      var hit = false;
      var out = fs.map(function (f) { if (f.name === name) { hit = true; return Object.assign({}, f, { content: content }); } return f; });
      if (!hit) out.push({ id: id, name: name, lang: langOf(name, lang), folder: folder, content: content });
      return out;
    });
    // Durable per-project copy of EVERY app file (not just roots): the
    // bundle's project save does not always keep runtime-added files, and a
    // multi-file app whose modules vanish after reload renders broken.
    try { localStorage.setItem("ie-live:" + pid() + ":" + name, content); } catch (e) {}
    return id;
  }
  function liveApp(name, code, kind) {
    var ie = window.__IE; if (!ie || !ie.addSection) return null;
    kind = kind === "html" || /^\s*(<!doctype|<html)/i.test(code) ? "html" : kind === "aframe" || /<a-scene/i.test(code) ? "aframe" : "react";
    var slug = String(name).replace(/[^A-Za-z0-9]/g, "") || "App";
    var file = "apps/" + slug + (kind === "react" ? ".tsx" : ".html");
    var exists = !!get(file) && !!document.querySelector('iframe[src*="' + encodeURIComponent(file) + '"]');
    put(file, code, kind === "react" ? "tsx" : "html");
    try { localStorage.setItem("ie-live:" + file, code); } catch (e) {}
    if (exists) return file; /* already on the canvas: updating the file hot-reloads it, no duplicate section */
    return mountApp(file, kind);
  }
  /* Mount an app file on the canvas as a live app section. liveApp uses it
     for root files (apps/<Name>.tsx); runActions uses it for folder roots
     (apps/<Name>/App.tsx), which the records protocol delivers as plain
     files - without a section they never become a live app: no canvas or
     Play presence, and the rehydration gate below cannot see them after a
     reload. No-op when a frame for the file is already on the canvas. */
  function mountApp(file, kind) {
    var ie = window.__IE; if (!ie || !ie.addSection) return null;
    if (document.querySelector('iframe[src*="' + encodeURIComponent(file) + '"]')) return file;
    var s = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    ie.addSection({ id: "sec_live_" + s, type: "section", style: { backgroundColor: "transparent", borderColor: "#27272a", borderWidth: "1px", borderStyle: "solid", borderRadius: "20px", padding: "0px", overflow: "hidden" },
      children: [{ id: "emb_live_" + s, type: "embed", content: "/imagine-engine/blocks/liveapp.html?b=1&kind=" + kind + "&file=" + encodeURIComponent(file), style: {} }] });
    return file;
  }
  /* live apps read their source from the Dev tab, so edits there re-render the canvas */
  function get(name) { var f = ((window.__IE && window.__IE.raw && window.__IE.raw.files) || []).filter(function (x) { return x.name === name; })[0]; if (f) return f.content; try { return localStorage.getItem("ie-live:" + pid() + ":" + name) || localStorage.getItem("ie-live:" + name); } catch (e) { return null; } }
  window.__IEFiles = { put: put, liveApp: liveApp, get: get, mountApp: mountApp };
  // Rehydrate: if the bundle restored a project without some runtime-added
  // app files, put back the stored modules of every app that is still alive
  // (referenced by a project file or by a live app frame on the canvas), so
  // built apps survive reloads whole and show in the project file explorer.
  setInterval(function () {
    var ie = window.__IE; if (!ie || !ie.raw || !ie.raw.setFiles) return;
    var prefix = "ie-live:" + pid() + ":", stored = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(prefix) === 0) stored.push(k.slice(prefix.length)); } } catch (e) { return; }
    if (!stored.length) return;
    var have = {}; (ie.raw.files || []).forEach(function (f) { have[f.name] = 1; });
    var alive = {};
    Object.keys(have).forEach(function (n) { var m = /^apps\/([^/]+)/.exec(n); if (m) alive[m[1].replace(/\.(tsx|html)$/, "")] = 1; });
    document.querySelectorAll('iframe[src*="liveapp.html"]').forEach(function (fr) { var m = /file=apps%2F([^%&]+)/.exec(fr.getAttribute("src") || ""); if (m) alive[decodeURIComponent(m[1]).split("/")[0].replace(/\.(tsx|html)$/, "")] = 1; });
    // The persisted registry of live apps is the project's saved sections
    // (ie-projects via raw.projects): a mounted section's embed is proof the
    // app is alive even before its iframe renders - e.g. after a reload
    // straight into the Dev tab, or on another page of the project. The
    // iframe scan above misses both, and its stem for folder apps
    // (apps/<Name>/App.tsx) was the whole path tail, never the folder name,
    // so folder-style builds were never rehydrated.
    try {
      var proj = (ie.raw.projects || []).filter(function (p) { return p.id === ie.raw.pid; })[0];
      var walk = function (nodes) { (nodes || []).forEach(function (nd) { if (!nd) return; if (typeof nd.content === "string") { var mm = /liveapp\.html[^"]*?[?&]file=([^&"]+)/.exec(nd.content); if (mm) { try { alive[decodeURIComponent(mm[1]).replace(/^apps\//, "").split("/")[0].replace(/\.(tsx|html)$/, "")] = 1; } catch (e) {} } } if (nd.children) walk(nd.children); }); };
      if (proj) (proj.pages || []).forEach(function (pg) { walk(pg.sections); });
    } catch (e) {}
    stored.forEach(function (n) {
      if (have[n]) return;
      var m = /^apps\/([^/]+)/.exec(n); if (!m || !alive[m[1].replace(/\.(tsx|html)$/, "")]) return;
      var c = null; try { c = localStorage.getItem(prefix + n); } catch (e) {}
      if (c != null) put(n, c);
    });
  }, 3000);
})();
