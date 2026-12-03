/* Full mock-up, core: state, menu, routing, dialogs, the WO field list, the needed-by rules and the status change box.
   Runs on the made-up data in ../dash/data.js (window.D). Nothing saves; reload to reset.
   Built against spec/PM-App-Spec.xlsx: Screens, WO Page, List Views and Dashboard Sets tabs, Requirements N44 to N69. */
(() => {
  'use strict';
  const D = window.D;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (id) => document.getElementById(id);
  const TODAY = D.today, iso = D.iso;
  const parse = (s) => { if (!s) return null; const [y, m, d] = String(s).split('-').map(Number); return y && m && d ? new Date(y, m - 1, d) : null; };
  const hf = (v) => (v ? String(Math.round(v * 100) / 100) : '');
  const fmt = (d) => (d ? D.fmt(d) : '');

  /* who you are in the mock-up: one made-up person per role */
  const PERSONA = { Engineer: 'Sam Carter', Manager: 'Rachel Kim', Leadership: 'Owen Price', Billing: 'Nora Fitch', 'Super user': 'Sam Carter', Staff: 'Ben Alvarez' };
  const ROLE_NOTE = { Engineer: 'Engineer', Manager: 'Engineering manager', Leadership: 'Leadership', Billing: 'Billing', 'Super user': 'Super user', Staff: 'Staff, time only' };
  const S = { role: 'Engineer', page: 'home', wo: null, toast: '', dlg: null, signedIn: true };
  const me = () => PERSONA[S.role];
  const can = {
    edit: () => ['Engineer', 'Manager', 'Super user'].includes(S.role),
    status: () => S.role !== 'Staff',
    bill: () => ['Billing', 'Super user'].includes(S.role),
    approve: () => ['Manager', 'Leadership'].includes(S.role),
    admin: () => S.role === 'Super user',
    shareViews: () => ['Manager', 'Super user'].includes(S.role),
  };
  const menu = () => [['home', 'Home']].concat(S.role === 'Staff' ? [] : S.role === 'Billing' ? [['wos', 'WOs']] : [['schedule', 'Schedule'], ['wos', 'WOs']], [['time', 'Time']], can.admin() ? [['admin', 'Admin']] : []);

  const audit = [
    { when: 'Nov 24, 4:12 PM', who: 'Sam Carter', what: 'Status list NMP: flag-after days on Waiting on Customer: Info changed from 14 to 10' },
    { when: 'Nov 23, 9:40 AM', who: 'Rachel Kim', what: 'Time entry moved: General, Existing Customer Support to E26102, Customer Communication (entered by Dana Whitlow)' },
    { when: 'Nov 20, 2:05 PM', who: 'Sam Carter', what: 'List value added: Industry, Data center' },
  ];
  const log = (what) => audit.unshift({ when: 'Just now', who: me(), what });

  /* ---------------------------------------------------------------- WO fields (MVP Fields and WO Page tabs) */
  const engPeople = () => D.people.filter((p) => p.team === 'Engineering' && p.role !== 'Manager').map((p) => p.name);
  const F = {
    type: { l: 'WO type' }, cust: { l: 'Customer' }, site: { l: 'Site' }, scope: { l: 'Scope description', t: 'text' }, contact: { l: 'Customer contact' },
    eng: { l: 'Assigned engineer', opts: engPeople }, qc: { l: 'QC reviewer', opts: engPeople }, due: { l: 'Client due date', t: 'date' },
    industry: { l: 'Industry', opts: () => D.INDUSTRIES }, phase: { l: 'Phase of operation', t: 'checks', opts: () => D.PHASES },
    monitors: { l: 'Monitors required', t: 'number' }, planned: { l: 'Planned deploy / field date', t: 'date' }, studyLen: { l: 'Study length (days)', t: 'number' },
    deploy: { l: 'Actual deploy date', ask: 'Date the monitors were deployed', askSIG: 'Date the equipment was measured', t: 'date' },
    pickup: { l: 'Actual pickup date', ask: 'Date the monitors were picked up', t: 'date' },
    ambNeeded: { l: 'Ambient needed?', t: 'yn' }, ambWO: { l: 'Ambient WO#', opts: () => D.wos.filter((w) => w.type === 'AMB' && !w.rev && D.open(w)).map((w) => w.id) },
    infoDate: { l: 'Information complete', t: 'date' }, billingComment: { l: 'Billing comment', t: 'text' },
  };
  const SCOPE = { NMP: 'Noise mitigation plan for drilling and completions', NIA: 'Noise impact assessment for the facility', AMB: 'Ambient sound survey ahead of operations', SIG: 'Signature measurement of the equipment on site', CR: 'Complaint response monitoring and compliance report', CM: 'Continuous monitoring during operations' };
  const CONTACTS = ['R. Alvarez, 555-0142', 'T. Nguyen, 555-0178', 'M. Okafor, 555-0113', 'J. Petersen, 555-0166', 'L. Castillo, 555-0191'];
  D.wos.forEach((w, i) => { if (w.scope == null) w.scope = SCOPE[w.type] + (w.studyLen && w.type === 'AMB' ? ` (${w.studyLen}-day study)` : ''); if (w.contact == null) w.contact = CONTACTS[i % CONTACTS.length]; });
  const isEmpty = (w, f) => (f === 'phase' ? !w.phase || !w.phase.length : f === 'ambWO' ? w.ambNeeded === true && !w.ambWO : w[f] == null || w[f] === '');
  const show = (v) => (v instanceof Date ? fmt(v) : v === true ? 'Yes' : v === false ? 'No' : Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v));
  function setField(w, f, v) {
    const old = show(w[f]); w[f] = v;
    if (f === 'eng' && v && !w.assignedAt) w.assignedAt = TODAY;
    if (f === 'ambNeeded' && v !== true) w.ambWO = null;
    log(`${D.label(w)}: ${F[f] ? F[f].l : f} changed from ${old || 'blank'} to ${show(v) || 'blank'}`);
  }

  /* ---------------------------------------------------------------- needed-by rules (WO Page tab, columns K to P; N49 to N51) */
  const idx = (type, name) => D.WF[type].findIndex((s) => s.name === name);
  const RULES = {};
  D.types.forEach((type) => {
    const fw = D.WF[type][1].name, model = type === 'NMP' || type === 'NIA', mon = ['AMB', 'CM', 'CR'].includes(type);
    const r = [['eng', fw, 'req'], ['due', fw, 'ask'], ['industry', fw, 'ask'], ['phase', fw, 'ask'], ['qc', model ? 'Waiting for Model QC' : type === 'SIG' ? 'Waiting for Calibration QC' : 'Waiting for Locations QC', 'ask']];
    if (mon) r.push(['monitors', 'Scheduled', 'ask']);
    if (!model) r.push(['planned', 'Scheduled', 'ask']);
    if (type === 'AMB' || type === 'CR') r.push(['studyLen', 'Scheduled', 'ask']);
    if (mon) r.push(['deploy', 'Deployed', 'req', 1], ['pickup', type === 'CM' ? 'Picked Up' : 'Waiting for Processing', 'req', 1]);
    if (type === 'SIG') r.push(['deploy', 'Waiting for Data Processing', 'req', 1]);
    if (model) r.push(['ambNeeded', 'Modeling', 'ask'], ['ambWO', 'Modeling', 'ask'], ['infoDate', 'Ready for Report', 'ask']);
    RULES[type] = r.map(([f, by, lvl, stamp]) => ({ f, by, bi: idx(type, by), lvl, stamp: !!stamp })).filter((x) => x.bi >= 0);
  });
  /* what a move to status t still needs. Typed dates (stamp) are asked only when the job enters that status. */
  const missing = (w, t) => (D.WF[w.type][t].kind === 'Done' ? [] : RULES[w.type].filter((r) => (r.stamp ? r.bi === t : r.bi <= t) && isEmpty(w, r.f)));
  const missingNow = (w) => (D.done(w) ? [] : RULES[w.type].filter((r) => (r.stamp ? r.bi <= w.si && D.first(w, r.by) : r.bi <= w.si) && isEmpty(w, r.f)).map((r) => F[r.f].l));

  /* ---------------------------------------------------------------- form pieces */
  const val = (id) => { const n = $(id); return n ? n.value : ''; };
  function input(f, id, w, extra) {
    const d = F[f], v = w ? w[f] : null, c = extra ? ' ' + extra : '';
    if (d.t === 'date') return `<input type="date" id="${id}"${c} value="${v ? iso(v) : ''}">`;
    if (d.t === 'number') return `<input type="number" min="0" id="${id}"${c} value="${v == null ? '' : v}">`;
    if (d.t === 'text') return `<textarea id="${id}"${c} rows="2">${esc(v)}</textarea>`;
    if (d.t === 'yn') return `<select id="${id}"${c}><option value="">Not answered</option><option${v === true ? ' selected' : ''}>Yes</option><option${v === false ? ' selected' : ''}>No</option></select>`;
    if (d.t === 'checks') return `<span id="${id}">${d.opts().map((o, i) => `<label style="margin-right:12px;white-space:nowrap"><input type="checkbox" id="${id}-${i}"${c} value="${esc(o)}"${(v || []).includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</span>`;
    if (d.opts) return `<select id="${id}"${c}><option value="">${f === 'eng' ? 'Unassigned' : 'Not yet'}</option>${d.opts().map((o) => `<option${v === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    return `<input type="text" id="${id}"${c} value="${esc(v)}">`;
  }
  function read(f, id) {
    const d = F[f];
    if (d.t === 'checks') return d.opts().filter((o, i) => $(id + '-' + i) && $(id + '-' + i).checked);
    const v = val(id);
    if (d.t === 'date') return parse(v);
    if (d.t === 'number') return v === '' ? null : +v;
    if (d.t === 'yn') return v === 'Yes' ? true : v === 'No' ? false : null;
    return v.trim() || null;
  }
  const blank = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
  const field = (label, html, cls, must) => `<label class="f ${cls || ''}"><span>${label}${must ? '<b class="must">required</b>' : ''}</span>${html}</label>`;

  /* ---------------------------------------------------------------- milestones as dated records (Decisions 131, 132, 160) */
  const msOf = (w) => D.WF[w.type].map((s, i) => [s, i]).filter(([s]) => s.milestone).map(([s, i]) => {
    const man = (w.ms || {})[s.milestone]; if (man) return Object.assign({ name: s.milestone, si: i }, man);
    const h = w.history.find((x) => x.si === i);
    return { name: s.milestone, si: i, date: h ? h.date : null, how: h ? (h.back ? 'Backdated' : 'On the day') : '', by: h ? h.by : '' };
  });
  function setMs(w, name, rec) { (w.ms = w.ms || {})[name] = Object.assign({ by: me(), entered: TODAY }, rec); log(`${D.label(w)}: milestone "${name}" ${rec.date ? 'dated ' + fmt(rec.date) : rec.how.toLowerCase()}`); }

  /* ---------------------------------------------------------------- the status change box (N50, N71) */
  function applyMove(w, t, date) {
    const from = D.st(w).name;
    w.history.push({ si: t, date, by: me(), entered: TODAY, back: iso(date) !== iso(TODAY), skipped: Math.max(0, t - w.si - 1) });
    w.si = t; if (!D.active(w)) w.pri = null;
    log(`${D.label(w)}: status ${from} to ${D.st(w).name}, dated ${fmt(date)}`);
  }
  function requestMove(w, t) {
    const flow = D.WF[w.type], to = flow[t]; if (!to || t === w.si) return;
    if (!can.status()) { S.toast = 'Your role cannot change a status.'; return; }
    if (to.name === 'Closed' && !can.bill()) { S.toast = 'Billing closes a work order, once the last invoice is in.'; return; }
    const cancel = to.name === 'Cancelled', m = missing(w, t), stamp = m.find((x) => x.stamp), rest = m.filter((x) => !x.stamp), skip = t - w.si - 1;
    const jump = skip > 0 && !cancel && to.kind !== 'Done' ? msOf(w).filter((x) => x.si > w.si && x.si < t && !x.date && !x.how) : [];   /* milestones jumped over that still need an answer */
    const closeWarn = to.name === 'Closed' && !w.invoices.length && !w.billingComment;
    if (!m.length && !cancel && !closeWarn && !jump.length) { applyMove(w, t, TODAY); S.toast = `${D.label(w)} moved to ${to.name}, dated today.`; return; }
    const sig = w.type === 'SIG';
    S.dlg = {
      title: `${cancel ? 'Cancel' : 'Move'} ${D.label(w)}${cancel ? '' : ' to ' + to.name}`, sub: `${w.cust}, ${w.site}. Now: ${D.st(w).name}.`, saveLabel: cancel ? 'Cancel the work order' : to.name === 'Closed' ? 'Close' : 'Move',
      wide: jump.length > 0,
      body: () => (jump.length ? `<p class="banner warn">This jumps over ${jump.length} ${jump.length === 1 ? 'milestone' : 'milestones'}. Give each one an answer: the date it happened, or say it did not happen or the date is not known.</p>` : '') +
        (t < w.si && !cancel ? '<p class="banner">This moves the job back. The earlier dates are kept.</p>' : '') +
        (closeWarn ? '<p class="banner warn">No invoices are recorded and there is no billing comment. Close it anyway?</p>' : '') +
        field(stamp ? (sig && F[stamp.f].askSIG) || F[stamp.f].ask : cancel ? 'Date cancelled' : 'Date of the change', `<input type="date" id="dl-date" max="${iso(TODAY)}" value="${stamp ? '' : iso(TODAY)}">`, '', !!stamp) +
        (stamp ? `<span class="row"><button class="btn small" data-act="dlg-day" data-d="${iso(TODAY)}">Today</button><button class="btn small" data-act="dlg-day" data-d="${iso(D.addDays(TODAY, -1))}">Yesterday</button><span class="mute">Typed by hand. It is also the date of the status change.</span></span>` : '') +
        (cancel ? field('Reason', '<textarea id="dl-reason" rows="2"></textarea>', '', true) : '') +
        (rest.length ? `<div class="fs">${rest.map((x) => field(F[x.f].l + (x.lvl === 'req' ? '' : ' <i class="mute">can skip</i>'), input(x.f, 'dl-' + x.f, w), F[x.f].t === 'checks' || F[x.f].t === 'text' ? 'wide' : '', x.lvl === 'req')).join('')}</div>` : '') +
        (jump.length ? `<table class="t dense ms-ask"><thead><tr><th>Milestone jumped over</th><th>Date it happened</th><th>or</th></tr></thead><tbody>${jump.map((x, i) => `<tr><td>${esc(x.name)}</td><td><input type="date" id="dl-ms-${i}" max="${iso(TODAY)}" aria-label="Date of ${esc(x.name)}"></td><td><select id="dl-mh-${i}" aria-label="No date for ${esc(x.name)}"><option value="">I have the date</option><option>Did not happen</option><option>Date unknown</option></select></td></tr>`).join('')}</tbody></table>` : ''),
      save: () => {
        const date = parse(val('dl-date')); if (!date) return stamp ? 'Enter the date. It is not assumed from today.' : 'Enter the date of the change.';
        if (date > TODAY) return 'The date cannot be in the future.';
        const ans = [];
        for (let i = 0; i < jump.length; i++) {
          const d = parse(val('dl-ms-' + i)), h = val('dl-mh-' + i), nm = jump[i].name;
          if (!d && !h) return `Answer for "${nm}": the date, did not happen, or date unknown.`;
          if (d && h) return `"${nm}" has both a date and "${h}". Keep one.`;
          if (d && (iso(d) > iso(date) || iso(d) < iso(w.created))) return `"${nm}" must fall between the request date and the date of this move.`;
          ans.push(d ? { date: d, how: 'Filled in on a skip' } : { date: null, how: h });
        }
        const vals = {};
        for (const x of rest) { const v = read(x.f, 'dl-' + x.f); if (x.lvl === 'req' && blank(v)) return `${F[x.f].l} is required for this move.`; vals[x.f] = v; }
        const reason = cancel ? val('dl-reason').trim() : ''; if (cancel && !reason) return 'Give a reason for cancelling.';
        Object.keys(vals).forEach((f) => { if (!blank(vals[f])) setField(w, f, vals[f]); });
        if (stamp) { setField(w, stamp.f, date); if (sig) w.pickup = date; }
        if (cancel) { w.cancelReason = reason; w.comments.unshift({ by: me(), date: TODAY, text: 'Cancelled: ' + reason }); }
        jump.forEach((x, i) => setMs(w, x.name, ans[i]));
        applyMove(w, t, date); S.toast = `${D.label(w)} ${cancel ? 'cancelled' : 'moved to ' + to.name}, dated ${fmt(date)}.`;
      },
    };
  }
  const holder = (w) => D.st(w).holder;
  const pill = (w) => `<span class="pill" data-h="${holder(w)}">${esc(D.st(w).name)}</span>`;
  const statusPick = (w, idp) => (!can.status() || D.done(w) ? pill(w) : `<select class="pill" data-h="${holder(w)}" data-ch="status" data-k="${w.key}" id="${idp}-${w.key}" aria-label="Status of ${D.label(w)}">${D.WF[w.type].map((s, i) => (s.kind === 'Done' ? '' : `<option value="${i}"${i === w.si ? ' selected' : ''}>${esc(s.name)}</option>`)).join('')}</select>`);
  const nextBtn = (w) => { const n = D.WF[w.type][w.si + 1]; return can.status() && !D.done(w) && n && n.kind !== 'Done' ? `<button class="nextb" data-act="next" data-k="${w.key}" title="Move to ${esc(n.name)}">${esc(n.name)} ›</button>` : ''; };
  const dueChip = (w) => { if (!w.due) return '<span class="mute">None</span>'; const n = D.between(TODAY, w.due); return fmt(w.due) + (D.active(w) ? (n < 0 ? ` <span class="chip red">${-n} d late</span>` : n <= 7 ? ` <span class="chip amber">${n ? 'in ' + n + ' d' : 'today'}</span>` : '') : ''); };

  /* ---------------------------------------------------------------- frame */
  const pages = {}, after = {}, acts = {}, chg = {};
  const on = (name, fn) => { acts[name] = fn; }, onChange = (name, fn) => { chg[name] = fn; };
  function dialogHtml() {
    const d = S.dlg; if (!d) return '';
    return `<div class="veil" data-act="dlg-veil"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t"${d.wide ? ' style="width:680px"' : ''}><h2 id="dlg-t">${esc(d.title)}</h2>${d.sub ? `<p class="mute">${esc(d.sub)}</p>` : ''}${d.body()}${d.err ? `<p class="err">${esc(d.err)}</p>` : ''}
      <span class="row"><span class="spacer"></span><button class="btn" data-act="dlg-cancel">${d.save ? 'Cancel' : 'Close'}</button>${d.save ? `<button class="btn primary" data-act="dlg-save">${esc(d.saveLabel || 'Save')}</button>` : ''}</span></div></div>`;
  }
  function render() {
    const y = window.scrollY, focus = document.activeElement && document.activeElement.id;
    const top = $('top'), main = $('main');
    if (!S.signedIn) { top.innerHTML = '<div class="top-in"><strong>Urban Engineering</strong></div>'; main.innerHTML = pages.signin(); return; }
    top.innerHTML = `<div class="top-in"><strong>Urban Engineering</strong><nav aria-label="Menu">${menu().map(([k, n]) => `<button data-act="go" data-p="${k}" aria-current="${S.page === k || (S.page === 'wo' && k === S.back) ? 'page' : 'false'}">${n}</button>`).join('')}</nav><span class="spacer"></span>
      <label class="as">Mock-up: view as <select data-ch="role" id="role">${Object.keys(PERSONA).map((r) => `<option value="${r}"${r === S.role ? ' selected' : ''}>${ROLE_NOTE[r]} (${PERSONA[r]})</option>`).join('')}</select></label>
      <button class="me" data-act="go" data-p="settings">${esc(me())}</button></div>`;
    let body; try { body = (pages[S.page] || pages.home)(); } catch (e) { body = `<p class="err">This screen failed to draw: ${esc(e && e.stack ? e.stack : e)}</p>`; }
    main.innerHTML = (S.toast ? `<p class="banner toast">${esc(S.toast)} <button class="link" data-act="toast-x">Dismiss</button></p>` : '') + body + dialogHtml();
    if (after[S.page]) { try { after[S.page](); } catch (e) { if (window.console) console.error(e); } }
    if (focus && $(focus)) { try { $(focus).focus({ preventScroll: true }); } catch (e) { /* not focusable */ } }
    window.scrollTo(0, y);
  }
  function go(page, key) { const h = page === 'wo' ? 'wo-' + key : page === 'settings' ? 'my-settings' : page;   /* claude.ai reserves #settings on published pages */ if (location.hash.replace('#', '') === h) route(); else location.hash = h; }
  function route() {
    let h = location.hash.replace('#', '') || 'home'; if (h === 'my-settings') h = 'settings';
    if (h === 'selftest' && A.selftest) return A.selftest();
    if (h.startsWith('shot-') && A.shots && A.shots[h.slice(5)]) { A.shots[h.slice(5)](); return render(); }   /* preset states, for screenshots */
    S.toast = ''; S.dlg = null;
    if (h.startsWith('wo-') && D.byKey(h.slice(3))) { if (S.page !== 'wo') S.back = S.page === 'schedule' ? 'schedule' : 'wos'; S.page = 'wo'; S.wo = h.slice(3); }
    else if (h === 'signin') { S.signedIn = false; S.page = 'signin'; }
    else { S.signedIn = true; S.page = pages[h] && (h === 'settings' || menu().some((m) => m[0] === h)) ? h : 'home'; }
    render(); window.scrollTo(0, 0);
  }
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const a = el.dataset.act; if (a === 'dlg-veil' && ev.target !== el) return;
    if (acts[a] && acts[a](el, ev) === false) return;
    render();
  });
  document.addEventListener('change', (ev) => { const el = ev.target; if (!el.dataset || !el.dataset.ch || !chg[el.dataset.ch]) return; if (chg[el.dataset.ch](el, ev) === false) return; render(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && S.dlg) { S.dlg = null; render(); } });
  window.addEventListener('hashchange', route);

  on('go', (el) => { go(el.dataset.p); return false; });
  on('open', (el) => { go('wo', el.dataset.k); return false; });
  on('toast-x', () => { S.toast = ''; });
  on('dlg-cancel', () => { S.dlg = null; }); on('dlg-veil', () => { S.dlg = null; });
  on('dlg-day', (el) => { $('dl-date').value = el.dataset.d; return false; });
  on('dlg-save', () => {
    const d = S.dlg, keep = {}; document.querySelectorAll('.dlg input, .dlg select, .dlg textarea').forEach((n) => { if (n.id) keep[n.id] = n.type === 'checkbox' ? n.checked : n.value; });
    const err = d.save();
    if (err) { d.err = err; render(); Object.keys(keep).forEach((id) => { const n = $(id); if (n) { if (n.type === 'checkbox') n.checked = keep[id]; else n.value = keep[id]; } }); return false; }
    if (S.dlg === d) S.dlg = null;
  });
  on('next', (el) => { const w = D.byKey(el.dataset.k); requestMove(w, w.si + 1); });
  onChange('status', (el) => { requestMove(D.byKey(el.dataset.k), +el.value); });
  onChange('role', (el) => { S.role = el.value; S.toast = ''; if (!(S.page === 'settings' || menu().some((m) => m[0] === S.page))) { go('home'); return false; } });

  /* work orders created in the mock-up are not in the data file's own index */
  const byKey0 = D.byKey; D.byKey = (k) => byKey0(k) || D.wos.find((w) => w.key === k);
  const A = (window.APP = { D, S, PERSONA, ROLE_NOTE, me, can, menu, audit, log, F, RULES, isEmpty, setField, missing, missingNow, msOf, setMs, requestMove, applyMove, input, read, blank, field, val,
    pill, statusPick, nextBtn, dueChip, holder, pages, after, on, onChange, render, go, route, esc, $, parse, hf, fmt, iso, TODAY, show });
})();
