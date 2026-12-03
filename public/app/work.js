/* Full mock-up, work orders: the Schedule and WO register (one table with saved views), New work order, and the WO page.
   Spec: List Views and WO Page tabs; N52 to N59. */
(() => {
  'use strict';
  const A = window.APP, { D, S, F, can, me, esc, $, fmt, iso, TODAY, hf, field, input, on, onChange } = A, C = window.C;
  const sum = (a) => a.reduce((t, x) => t + (x || 0), 0);
  const hrs = (w, status) => sum(D.entriesFor(w).filter((e) => e.status === status).map((e) => e.hours));
  const isMgr = () => ['Manager', 'Leadership', 'Super user'].includes(S.role);
  const hold = (w) => D.holdNow(w);
  const daysOut = (w) => (w.deploy ? D.between(w.deploy, w.pickup || TODAY) : null);
  const reportDate = (w) => (w.type === 'CM' ? null : D.deliveredAt(w));
  const people = F.eng.opts;

  /* ---------------------------------------------------------------- columns */
  const cellSel = (w, f, idp) => (can.edit() && !D.done(w) ? `<select class="cell" data-ch="lset" data-f="${f}" data-k="${w.key}" id="${idp}-${w.key}" aria-label="${F[f].l} for ${D.label(w)}"><option value="">${f === 'eng' ? 'Unassigned' : 'None'}</option>${people().map((n) => `<option${w[f] === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` : esc(w[f]) || '<span class="mute">None</span>');
  const stg = (code, name) => ({ l: name, stg: 1, get: (w) => C.stageCell(D.stage(w, code)).outerHTML });
  const COL = {
    pri: { l: '#', num: 1, get: (w) => (w.pri ? (S.list.canDrag ? `<button class="btn small" data-act="primv" data-k="${w.key}" data-n="-1" aria-label="Move up">▲</button> <button class="btn small" data-act="primv" data-k="${w.key}" data-n="1" aria-label="Move down">▼</button> ` : '') + w.pri : ''), sort: (w) => w.pri || 9999 },
    wo: { l: 'WO', get: (w) => `<button class="link" data-act="open" data-k="${w.key}"><b>${w.id}</b></button>${w.rev ? ` <span class="chip">REV ${w.rev}</span>` : ''}${hold(w) && D.open(w) ? ' <span class="chip amber">On hold</span>' : ''}`, sort: (w) => w.key },
    type: { l: 'Type', get: (w) => `<span class="chip">${w.type}</span>`, sort: (w) => w.type },
    cust: { l: 'Customer', clip: 1, get: (w) => esc(w.cust), sort: (w) => w.cust }, site: { l: 'Site', clip: 1, get: (w) => esc(w.site), sort: (w) => w.site },
    P: stg('P', 'Prelim'), Fd: stg('F', 'Field'), M: stg('M', 'Model'), L: stg('L', 'Results'), R: stg('R', 'Report'),
    status: { l: 'Status', get: (w) => A.statusPick(w, 'ls'), sort: (w) => w.si },
    next: { l: 'Next step', get: (w) => A.nextBtn(w) },
    withh: { l: 'Who has it', get: (w) => (D.done(w) ? '' : `<span class="pill" data-h="${A.holder(w)}">${esc(D.who(w))}</span>`), sort: (w) => A.holder(w) },
    days: { l: 'Days in status', num: 1, get: (w) => { if (D.done(w)) return ''; const n = D.daysIn(w); return n >= 14 ? `<span class="chip red">${n} d</span>` : n >= 7 ? `<span class="chip amber">${n} d</span>` : n + ' d'; }, sort: (w) => D.daysIn(w) },
    due: { l: 'Client due', get: (w) => A.dueChip(w), sort: (w) => (w.due ? +w.due : 9e15) },
    eng: { l: 'Engineer', get: (w) => cellSel(w, 'eng', 'le'), sort: (w) => w.eng || 'zz' }, qc: { l: 'QC reviewer', get: (w) => cellSel(w, 'qc', 'lq'), sort: (w) => w.qc || 'zz' },
    note: { l: 'Latest note', wrap: 1, get: (w) => esc(w.comments[0] ? w.comments[0].text : '') },
    hours: { l: 'Hours', num: 1, get: (w) => hf(hrs(w, 'approved')), sort: (w) => hrs(w, 'approved') },
    created: { l: 'Date created', get: (w) => fmt(w.created), sort: (w) => +w.created },
    phase: { l: 'Phase', get: (w) => esc((w.phase || []).join(', ')) }, contact: { l: 'Customer contact', get: (w) => esc(w.contact) }, scope: { l: 'Scope', wrap: 1, get: (w) => esc(w.scope) },
    industry: { l: 'Industry', get: (w) => esc(w.industry), sort: (w) => w.industry || '' },
    planned: { l: 'Planned deploy', get: (w) => fmt(w.planned), sort: (w) => +w.planned || 9e15 }, studyLen: { l: 'Study length', num: 1, get: (w) => (w.studyLen ? w.studyLen + ' d' : '') }, monitors: { l: 'Monitors', num: 1, get: (w) => (w.monitors == null ? '' : w.monitors) },
    deploy: { l: 'Actual deploy', get: (w) => fmt(w.deploy), sort: (w) => +w.deploy || 9e15 }, pickup: { l: 'Actual pickup', get: (w) => fmt(w.pickup), sort: (w) => +w.pickup || 9e15 },
    daysOut: { l: 'Days deployed', num: 1, get: (w) => (daysOut(w) == null ? '' : daysOut(w) + (w.pickup ? '' : ' so far')), sort: (w) => daysOut(w) || 0 },
    report: { l: 'Report provided', get: (w) => fmt(reportDate(w)), sort: (w) => +reportDate(w) || 9e15 },
    inv: { l: 'Invoices', get: (w) => (w.invoices.length ? `${w.invoices.length}, last ${fmt(w.invoices[w.invoices.length - 1].date)}` : '<span class="mute">None</span>') + (can.bill() && D.open(w) ? ` <button class="btn small" data-act="addinv" data-k="${w.key}">Add invoice</button>` : ''), sort: (w) => w.invoices.length },
    bcomment: { l: 'Billing comment', wrap: 1, get: (w) => esc(w.billingComment) },
    holdWhy: { l: 'Hold reason', get: (w) => esc(hold(w) ? hold(w).reason : '') }, holdSince: { l: 'On hold since', get: (w) => (hold(w) ? fmt(hold(w).start) : ''), sort: (w) => (hold(w) ? +hold(w).start : 0) },
    missing: { l: 'Missing fields', wrap: 1, get: (w) => A.missingNow(w).map((x) => `<span class="chip amber">${esc(x)}</span>`).join(' ') },
  };
  const NAMES = { pri: 'Priority' };
  const colName = (c) => NAMES[c] || COL[c].l;

  /* ---------------------------------------------------------------- views (List Views tab) */
  const notDelivered = (w) => D.open(w) && !D.deliveredAt(w);
  const VIEWS = {
    schedule: {
      'Call board': { cols: ['pri', 'wo', 'type', 'cust', 'site', 'P', 'Fd', 'M', 'L', 'R', 'status', 'next', 'days', 'due', 'eng', 'qc', 'note'], sort: 'pri', f: notDelivered, who: 'Shared with everyone in engineering', holdsLast: 1 },
      'My jobs': { cols: ['wo', 'type', 'cust', 'site', 'status', 'next', 'days', 'due', 'hours'], sort: 'due', group: 'withh', f: (w) => D.open(w) && (w.eng === me() || w.qc === me()), who: 'Shared with everyone in engineering' },
      Unassigned: { cols: ['wo', 'type', 'cust', 'site', 'due', 'eng', 'created', 'note'], sort: 'due', f: (w) => D.open(w) && !w.eng, who: 'Shared with managers', mgr: 1 },
      'By engineer': { cols: ['wo', 'type', 'cust', 'status', 'days', 'due', 'hours'], sort: 'due', group: 'eng', f: D.active, who: 'Shared with managers', mgr: 1 },
      'QC queue': { cols: ['wo', 'type', 'cust', 'status', 'days', 'due', 'eng', 'qc'], sort: 'days', dir: -1, group: 'qc', f: (w) => D.active(w) && A.holder(w) === 'QC', who: 'Shared with everyone in engineering' },
      'Waiting on customer': { cols: ['wo', 'type', 'cust', 'site', 'status', 'days', 'due', 'eng', 'note'], sort: 'days', dir: -1, group: 'cust', f: (w) => D.active(w) && A.holder(w) === 'Customer', who: 'Shared with everyone in engineering' },
      'On hold': { cols: ['wo', 'type', 'cust', 'holdWhy', 'holdSince', 'eng', 'note'], sort: 'holdSince', f: (w) => D.open(w) && !!hold(w), who: 'Shared with everyone in engineering' },
    },
    wos: {
      'All work orders': { cols: ['wo', 'created', 'cust', 'site', 'eng', 'type', 'phase', 'contact', 'scope', 'planned', 'studyLen', 'monitors', 'due', 'deploy', 'pickup', 'report', 'status', 'inv', 'hours'], sort: 'wo', dir: -1, f: () => true, who: 'Shared with everyone in engineering and Billing' },
      Billing: { cols: ['wo', 'type', 'cust', 'site', 'status', 'report', 'deploy', 'pickup', 'daysOut', 'studyLen', 'monitors', 'inv', 'bcomment', 'hours'], sort: 'report', f: (w) => D.open(w) && A.holder(w) === 'Billing', who: 'Shared with Billing, Leadership and managers', colours: 1 },
      'Monitors out': { cols: ['wo', 'type', 'cust', 'site', 'monitors', 'deploy', 'daysOut', 'studyLen', 'eng'], sort: 'deploy', f: (w) => D.open(w) && !!w.deploy && !w.pickup, who: 'Shared with Billing and managers' },
      'Missing information': { cols: ['wo', 'type', 'cust', 'status', 'missing', 'eng'], sort: 'days', dir: -1, group: 'eng', f: (w) => D.open(w) && A.missingNow(w).length > 0, who: 'Shared with managers', mgr: 1 },
    },
  };
  S.list = { view: { schedule: null, wos: null }, cfg: {}, saved: { schedule: [], wos: [] }, dense: true, colsOpen: false, q: '', canDrag: false };
  const defView = (list) => (list === 'schedule' ? (S.role === 'Engineer' ? 'My jobs' : 'Call board') : S.role === 'Billing' ? 'Billing' : 'All work orders');
  const viewsFor = (list) => Object.keys(VIEWS[list]).filter((n) => !VIEWS[list][n].mgr || isMgr()).concat(S.list.saved[list].map((v) => v.name));
  function current(list) {
    const L = S.list; let name = L.view[list]; if (!name || !viewsFor(list).includes(name)) name = L.view[list] = defView(list);
    const base = VIEWS[list][name] || L.saved[list].find((v) => v.name === name), key = list + '|' + name;
    if (!L.cfg[key]) L.cfg[key] = { cols: base.cols.slice(), group: base.group || '', sort: base.sort, dir: base.dir || 1 };
    return { name, base, cfg: L.cfg[key] };
  }
  const GROUPS = [['eng', 'Engineer'], ['qc', 'QC reviewer'], ['withh', 'Who has it'], ['type', 'WO type'], ['cust', 'Customer']];
  const gkey = (w, g) => (g === 'eng' ? w.eng || 'Unassigned' : g === 'qc' ? w.qc || 'No reviewer' : g === 'withh' ? (A.holder(w) === 'Urban' && w.eng === me() ? 'Your move' : A.holder(w) === 'QC' && w.qc === me() ? 'Your move (review)' : 'With ' + A.holder(w)) : g === 'type' ? w.type : w.cust);

  function listPage(list) {
    const L = S.list, { name, base, cfg } = current(list), q = L.q.trim().toLowerCase();
    let rows = D.wos.filter(base.f).filter((w) => !q || (w.key + ' ' + w.cust + ' ' + w.site).toLowerCase().includes(q));
    const sorter = COL[cfg.sort] && COL[cfg.sort].sort;
    if (sorter) rows = rows.slice().sort((a, b) => { const x = sorter(a), y = sorter(b); return (x > y ? 1 : x < y ? -1 : 0) * cfg.dir; });
    if (base.holdsLast) rows = rows.filter((w) => !hold(w)).concat(rows.filter((w) => hold(w)));
    L.canDrag = list === 'schedule' && name === 'Call board' && cfg.sort === 'pri' && cfg.dir === 1 && !cfg.group && !q && can.edit();
    const cols = cfg.cols.filter((c) => COL[c]);
    const tr = (w) => `<tr class="${base.colours ? (w.invoices.length ? 'inv' : 'pink') : D.done(w) ? 'shut' : ''}">${cols.map((c) => `<td class="${COL[c].num ? 'num' : ''}${COL[c].wrap ? ' wrap' : ''}${COL[c].clip ? ' clip' : ''}${COL[c].stg ? ' stg' : ''}">${COL[c].get(w)}</td>`).join('')}</tr>`;
    let body;
    if (cfg.group) { const gs = []; rows.forEach((w) => { const k = gkey(w, cfg.group); let g = gs.find((x) => x.k === k); if (!g) gs.push((g = { k, rows: [] })); g.rows.push(w); }); gs.sort((a, b) => (/^Your move/.test(a.k) ? -1 : /^Your move/.test(b.k) ? 1 : a.k > b.k ? 1 : -1));
      body = gs.map((g) => `<tr class="grp"><td colspan="${cols.length}">${esc(g.k)} <span class="mute" style="font-weight:400">${g.rows.length}</span></td></tr>` + g.rows.map(tr).join('')).join(''); } else body = rows.map(tr).join('');
    const picker = L.colsOpen ? `<div class="sheet pad"><div class="row" style="margin-bottom:8px"><b>Columns</b><span class="mute">Tick to show. The arrows change the order.</span><span class="spacer"></span><button class="btn small" data-act="colsclose">Done</button></div><ul class="colpick">${cfg.cols.concat(Object.keys(COL).filter((c) => !cfg.cols.includes(c))).map((c) => `<li><label><input type="checkbox" id="col-${c}" data-ch="lcol" data-c="${c}"${cfg.cols.includes(c) ? ' checked' : ''}> ${colName(c)}</label>${cfg.cols.includes(c) ? `<span class="mv"><button class="btn small" data-act="colmv" data-c="${c}" data-n="-1" aria-label="Move left">‹</button><button class="btn small" data-act="colmv" data-c="${c}" data-n="1" aria-label="Move right">›</button></span>` : ''}</li>`).join('')}</ul></div>` : '';
    const title = list === 'schedule' ? 'Schedule' : 'Work orders';
    return `<div class="ph"><h1>${title}</h1><div class="views">${viewsFor(list).map((n) => `<button data-act="lview" data-l="${list}" data-v="${esc(n)}" aria-pressed="${n === name}">${esc(n)}</button>`).join('')}</div><button class="link" data-act="lsave" data-l="${list}">Save as a new view</button><span class="spacer"></span>${can.edit() || can.bill() ? '<button class="btn primary" data-act="newwo">New work order</button>' : ''}</div>
      <div class="row"><input type="search" id="lq" data-ch="lq" value="${esc(L.q)}" placeholder="Find a WO, customer or site" aria-label="Find a WO, customer or site"><button class="btn" data-act="colsopen">Columns</button>
        <label>Group by <select id="lgroup" data-ch="lgroup" data-l="${list}"><option value="">Nothing</option>${GROUPS.map(([k, n]) => `<option value="${k}"${cfg.group === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <div class="seg"><button data-act="dense" data-v="1" aria-pressed="${L.dense}">Compact</button><button data-act="dense" data-v="0" aria-pressed="${!L.dense}">Roomy</button></div>
        <span class="spacer"></span><span class="mute">${rows.length} work orders · ${esc(base.who || 'Only you')}</span><button class="btn" data-act="export">Export</button></div>
      ${picker}${base.colours ? '<p class="mute"><span class="chip" style="background:#fdeaf1;color:#8a2a52">Pink</span> delivered, not invoiced &nbsp; <span class="chip" style="background:#e9f5e9;color:#1a6b3c">Green</span> invoiced, not closed. The WO Log colours.</p>' : ''}
      <div class="sheet scroll"><table class="t lt${L.dense ? ' dense' : ''}"><thead><tr>${cols.map((c) => `<th class="${COL[c].num ? 'num' : ''}${COL[c].stg ? ' stg' : ''}">${COL[c].sort ? `<button data-act="lsort" data-l="${list}" data-c="${c}">${COL[c].l}${cfg.sort === c ? (cfg.dir > 0 ? ' ▲' : ' ▼') : ''}</button>` : COL[c].l}</th>`).join('')}</tr></thead>
        <tbody>${body || `<tr><td colspan="${cols.length}" class="mute" style="padding:28px;text-align:center">No work orders in this view.</td></tr>`}</tbody></table></div>`;
  }
  A.pages.schedule = () => listPage('schedule');
  A.pages.wos = () => listPage('wos');
  const listOf = () => (S.page === 'wos' ? 'wos' : 'schedule');
  on('lview', (el) => { S.list.view[el.dataset.l] = el.dataset.v; S.list.colsOpen = false; });
  on('lsave', (el) => { const list = el.dataset.l, { base, cfg } = current(list), n = 'My view ' + (S.list.saved[list].length + 1); S.list.saved[list].push({ name: n, cols: cfg.cols.slice(), group: cfg.group, sort: cfg.sort, dir: cfg.dir, f: base.f, who: can.shareViews() ? 'Only you. You can share it from Admin.' : 'Only you' }); S.list.view[list] = n; S.toast = `Saved as "${n}". Only you see it until it is shared.`; });
  on('colsopen', () => { S.list.colsOpen = true; }); on('colsclose', () => { S.list.colsOpen = false; });
  on('colmv', (el) => { const c = current(listOf()).cfg.cols, i = c.indexOf(el.dataset.c), j = i + +el.dataset.n; if (j >= 0 && j < c.length) { c.splice(i, 1); c.splice(j, 0, el.dataset.c); } });
  onChange('lcol', (el) => { const cfg = current(listOf()).cfg, c = el.dataset.c; if (el.checked) cfg.cols.push(c); else cfg.cols = cfg.cols.filter((x) => x !== c); });
  onChange('lgroup', (el) => { current(el.dataset.l).cfg.group = el.value; });
  onChange('lq', (el) => { S.list.q = el.value; });
  on('dense', (el) => { S.list.dense = el.dataset.v === '1'; });
  on('lsort', (el) => { const cfg = current(el.dataset.l).cfg; if (cfg.sort === el.dataset.c) cfg.dir = -cfg.dir; else { cfg.sort = el.dataset.c; cfg.dir = 1; } });
  on('export', () => { S.toast = 'In the app this downloads the rows and columns of this view as an Excel file.'; });
  on('primv', (el) => { const w = D.byKey(el.dataset.k), list = D.wos.filter((x) => notDelivered(x) && !hold(x) && x.pri).sort((a, b) => a.pri - b.pri), i = list.indexOf(w), o = list[i + +el.dataset.n]; if (o) { const p = w.pri; w.pri = o.pri; o.pri = p; A.log(`${D.label(w)}: priority changed to ${w.pri}`); } });
  /* assigning an engineer: one pick, and on a new request the same step offers to start the job (N53) */
  function assign(w, name) {
    A.setField(w, 'eng', name || null);
    if (name && w.si === 0) { const nx = D.WF[w.type][1].name; S.dlg = { title: `${D.label(w)} assigned to ${name}`, sub: `${w.cust}, ${w.site}`, saveLabel: 'Done', body: () => `<label><input type="checkbox" id="startnow" checked> Start it now: move to ${esc(nx)}</label><p class="mute">The job leaves the intake queue when it starts. Untick to leave it in Request Received.</p>`, save: () => { if ($('startnow').checked) A.requestMove(w, 1); } }; }
    else S.toast = `${D.label(w)} ${name ? 'assigned to ' + name : 'is unassigned'}.`;
  }
  onChange('lset', (el) => { const w = D.byKey(el.dataset.k); if (el.dataset.f === 'eng') assign(w, el.value); else { A.setField(w, el.dataset.f, el.value || null); S.toast = `${D.label(w)}: ${F[el.dataset.f].l} set to ${el.value || 'none'}.`; } });

  /* ---------------------------------------------------------------- New work order (N52) */
  on('newwo', () => {
    S.dlg = { title: 'New work order', sub: 'Only the first four are needed now. The rest is asked for when the job starts.', saveLabel: 'Create', wide: true,
      body: () => `<div class="fs">${field('WO type', `<select id="nw-type">${D.types.map((t) => `<option>${t}</option>`).join('')}</select>`, '', true)}
        ${field('Customer', `<input type="text" id="nw-cust" list="custs" placeholder="Type; past names are suggested">`, '', true)}${field('Site', `<input type="text" id="nw-site" list="sites">`, '', true)}
        ${field('Scope description', '<textarea id="nw-scope" rows="2"></textarea>', 'wide', true)}
        ${field('Client due date <i class="mute">can wait</i>', '<input type="date" id="nw-due">')}${field('Industry <i class="mute">can wait</i>', `<select id="nw-ind"><option value="">From the customer's last job</option>${D.INDUSTRIES.map((x) => `<option>${x}</option>`).join('')}</select>`)}
        ${field('Customer contact <i class="mute">can wait</i>', '<input type="text" id="nw-contact">')}${field('Phase of operation <i class="mute">can wait</i>', input('phase', 'nw-phase', null), 'wide')}</div>
        <datalist id="custs">${D.customers.map((c) => `<option value="${esc(c.name)}">`).join('')}</datalist><datalist id="sites">${D.sites.map((s) => `<option value="${esc(s.name)}">`).join('')}</datalist>
        <p class="mute">The WO# is issued when you create it. The job starts at Request Received with no engineer, and shows in the Unassigned view.</p>`,
      save: () => {
        const type = A.val('nw-type'), cust = A.val('nw-cust').trim(), site = A.val('nw-site').trim(), scope = A.val('nw-scope').trim();
        if (!cust || !site || !scope) return 'Customer, site and scope description are needed to create the work order.';
        const pre = type === 'CM' ? 'EO26' : 'E26', n = Math.max(...D.wos.filter((w) => w.id.startsWith(pre) && /^\d+$/.test(w.id.slice(pre.length))).map((w) => +w.id.slice(pre.length))) + 1, id = pre + String(n).padStart(3, '0');
        const known = D.customers.find((c) => c.name.toLowerCase() === cust.toLowerCase()), model = type === 'NMP' || type === 'NIA';
        const w = { id, key: id, type, cust: known ? known.name : cust, industry: A.val('nw-ind') || (known ? known.industry : null), site, eng: null, qc: null, created: TODAY, assignedAt: null, due: A.parse(A.val('nw-due')), phase: A.read('phase', 'nw-phase'), monitors: null, studyLen: null, planned: null, deploy: null, pickup: null,
          si: 0, history: [{ si: 0, date: TODAY, by: me(), entered: TODAY, back: false, skipped: 0 }], holds: [], invoices: [], billingComment: '', rev: null, parent: null, cancelReason: null, ambNeeded: model ? null : null, ambWO: null, infoDate: null,
          pri: Math.max(0, ...D.wos.map((x) => x.pri || 0)) + 1, comments: [], budget: null, scope, contact: A.val('nw-contact').trim() || null };
        D.wos.push(w); A.log(`${id} created (${type}, ${w.cust})`); S.toast = `${id} created.`; A.go('wo', id);
      } };
  });

  /* ---------------------------------------------------------------- invoices, hold, cancel, close, reopen, revisions */
  on('addinv', (el) => { const w = D.byKey(el.dataset.k);
    S.dlg = { title: `Invoice for ${D.label(w)}`, sub: `${w.cust}, ${w.site}. No amounts are kept in the app.`, saveLabel: 'Add invoice', body: () => `<div class="fs">${field('Date sent', `<input type="date" id="inv-d" value="${iso(TODAY)}">`, '', true)}${field('Invoice number', '<input type="text" id="inv-n">', '', true)}</div>`,
      save: () => { const d = A.parse(A.val('inv-d')), n = A.val('inv-n').trim(); if (!d || !n) return 'Enter the date sent and the invoice number.'; w.invoices.push({ date: d, no: n }); A.log(`${D.label(w)}: invoice ${n} added`); S.toast = `Invoice ${n} added to ${D.label(w)}.`; } }; });
  onChange('hold-on', (el) => { const w = D.byKey(el.dataset.k); if (!el.value) return false; w.holds.push({ reason: el.value, start: TODAY, end: null }); A.log(`${D.label(w)}: put on hold (${el.value})`); S.toast = `${D.label(w)} is on hold. It drops out of the priority order until the hold ends.`; });
  on('hold-off', (el) => { const w = D.byKey(el.dataset.k), h = hold(w); if (h) h.end = TODAY; A.log(`${D.label(w)}: hold ended`); });
  on('cancel', (el) => { const w = D.byKey(el.dataset.k); A.requestMove(w, D.WF[w.type].findIndex((s) => s.name === 'Cancelled')); });
  on('close', (el) => { const w = D.byKey(el.dataset.k); A.requestMove(w, D.WF[w.type].findIndex((s) => s.name === 'Closed')); });
  on('reopen', (el) => { const w = D.byKey(el.dataset.k), prev = w.history.slice().reverse().find((h) => D.WF[w.type][h.si].kind !== 'Done'); A.applyMove(w, prev ? prev.si : 0, TODAY); S.toast = `${D.label(w)} reopened at ${D.st(w).name}. Who reopened it and when is logged.`; });
  on('addrev', (el) => { const w = D.byKey(el.dataset.k), n = Math.max(1, ...D.wos.filter((x) => x.id === w.id).map((x) => x.rev || 1)) + 1;
    const r = Object.assign({}, w, { key: w.id + '-R' + n, rev: n, parent: w.id, si: 0, history: [{ si: 0, date: TODAY, by: me(), entered: TODAY, back: false, skipped: 0 }], holds: [], invoices: [], comments: [], due: null, billingComment: '', pri: Math.max(0, ...D.wos.map((x) => x.pri || 0)) + 1, created: TODAY, phase: (w.phase || []).slice() });
    D.wos.push(r); if (D.st(w).name === 'Closed') { const di = D.WF[w.type].findIndex((s) => s.name === 'Delivered' || s.name === 'Picked Up'); A.applyMove(w, di, TODAY); }
    A.log(`${w.id}: REV ${n} added`); S.toast = `REV ${n} added. It has its own row on the Schedule, its own engineer, reviewer and due date, and its own hours.`; A.go('wo', r.key); });
  on('addnote', (el) => { const w = D.byKey(el.dataset.k), t = A.val('note-in').trim(); if (!t) return false; w.comments.unshift({ by: me(), date: TODAY, text: t }); });
  onChange('wf', (el) => { const w = D.byKey(S.wo), f = el.dataset.f; const v = A.read(f, 'wf-' + f); if (f === 'eng') assign(w, v); else A.setField(w, f, v); });

  /* ---------------------------------------------------------------- WO page (WO Page tab; N54, N55) */
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v || '<span class="mute" style="font-weight:400">Not yet</span>'}</b></div>`;
  const card = (title, sub, body) => `<section class="sheet pad card"><h2>${title}${sub ? `<span>${sub}</span>` : ''}</h2>${body}</section>`;
  A.pages.wo = () => {
    const w = D.byKey(S.wo), s = D.st(w), flow = D.WF[w.type], h = hold(w), done = D.done(w), ed = can.edit() && !done, bill = can.bill();
    const fld = (f, cls) => field(F[f].l, ed ? input(f, 'wf-' + f, w, `data-ch="wf" data-f="${f}"`) : `<output>${esc(A.show(w[f])) || '<span class="mute">Not yet</span>'}</output>`, cls);
    const miss = A.missingNow(w), isField = ['AMB', 'SIG', 'CM', 'CR'].includes(w.type), model = w.type === 'NMP' || w.type === 'NIA';
    const kids = D.wos.filter((x) => x.parent === w.id && x.key !== w.key), delivered = !!D.deliveredAt(w);
    const appr = hrs(w, 'approved'), wait = hrs(w, 'submitted'), oos = sum(D.entriesFor(w).filter((e) => e.status === 'approved' && e.oos).map((e) => e.hours));
    const byTask = Object.entries(D.hoursBy(D.entriesFor(w).filter((e) => e.status === 'approved'), (e) => e.task)).sort((a, b) => b[1] - a[1]), mx = byTask.length ? byTask[0][1] : 1;
    const header = `<p class="row mute"><button class="link" data-act="go" data-p="${S.back || 'wos'}">${S.back === 'schedule' ? 'Schedule' : 'Work orders'}</button><span>/ ${D.label(w)}</span></p>
      <header class="sheet rec"><div><p class="mute"><b>${D.label(w)}</b> <span class="chip">${w.type}</span>${w.parent ? ` <button class="link" data-act="open" data-k="${w.parent}">Revision of ${w.parent}</button>` : ''}</p><h1>${esc(w.cust)}</h1><p class="mute">${esc(w.site)}</p></div>
        <div class="kv"><span>Status</span><span class="row">${A.statusPick(w, 'ws')}${A.nextBtn(w)}</span><span>${done ? 'Since ' + fmt(w.history[w.history.length - 1].date) : `With ${esc(D.who(w))} for ${D.daysIn(w)} ${D.daysIn(w) === 1 ? 'day' : 'days'}`}</span></div>
        ${field('Assigned engineer', ed ? input('eng', 'wf-eng', w, 'data-ch="wf" data-f="eng"') : `<output>${esc(w.eng) || '<span class="chip amber">Unassigned</span>'}</output>`)}
        ${field('QC reviewer', ed ? input('qc', 'wf-qc', w, 'data-ch="wf" data-f="qc"') : `<output>${esc(w.qc) || 'None'}</output>`)}
        ${field('Client due date', ed ? input('due', 'wf-due', w, 'data-ch="wf" data-f="due"') : `<output>${A.dueChip(w)}</output>`)}
        ${kv('Priority', w.pri ? String(w.pri) : 'None')}${kv('Hours logged', (hf(appr) || '0') + (wait ? ` <span class="chip">${hf(wait)} waiting for approval</span>` : ''))}
        ${miss.length ? `<p class="banner warn">Missing: ${miss.map((x) => `<span class="chip amber">${esc(x)}</span>`).join(' ')}</p>` : ''}
        ${h ? `<p class="banner">On hold since ${fmt(h.start)}: ${esc(h.reason)} ${can.status() ? `<button class="btn small" data-act="hold-off" data-k="${w.key}">Take off hold</button>` : ''}</p>` : ''}
        ${done ? `<p class="banner">${esc(s.name)}${w.cancelReason ? ': ' + esc(w.cancelReason) : ''}. No time can be logged to it. ${can.status() ? `<button class="btn small" data-act="reopen" data-k="${w.key}">Reopen</button>` : ''}</p>` : ''}
        ${!done && can.status() ? `<div class="row" style="flex-basis:100%">${h ? '' : `<select data-ch="hold-on" data-k="${w.key}" id="holdsel" aria-label="Put on hold"><option value="">Put on hold</option>${D.HOLD_REASONS.map((r) => `<option>${esc(r)}</option>`).join('')}</select>`}
          ${delivered && !w.rev ? `<button class="btn" data-act="addrev" data-k="${w.key}">Add revision</button>` : ''}${bill && s.holder === 'Billing' ? `<button class="btn primary" data-act="close" data-k="${w.key}">Close work order</button>` : ''}<span class="spacer"></span><button class="btn danger" data-act="cancel" data-k="${w.key}">Cancel work order</button></div>` : ''}
        ${done && !w.rev && s.name === 'Closed' && can.status() ? `<div class="row" style="flex-basis:100%"><button class="btn" data-act="addrev" data-k="${w.key}">Add revision</button><span class="mute">Adding a revision reopens the work order.</span></div>` : ''}</header>`;
    const summary = card('Summary', '', `<div class="fs">${fld('scope', 'wide')}${fld('industry')}${fld('contact')}${fld('phase', 'wide')}${kv('Date assigned', fmt(w.created))}${w.assignedAt ? kv('Engineer assigned on', fmt(w.assignedAt)) : ''}</div>`);
    const fieldCard = isField ? card('Field work', 'shown on AMB, SIG, CM and CR', `<div class="fs">${w.type === 'SIG' ? '' : fld('monitors')}${fld('planned')}${w.type === 'AMB' || w.type === 'CR' ? fld('studyLen') : ''}${fld('deploy')}${fld('pickup')}${kv('Days deployed', daysOut(w) == null ? '' : daysOut(w) + (w.pickup ? '' : ' so far'))}</div><p class="mute" style="margin-top:8px">Deploy and pickup dates are typed in the status change box, and can be corrected here.</p>`) : '';
    const amb = w.ambWO ? D.byId(w.ambWO) : null;
    const info = model ? card('Information and ambient', 'shown on NMP and NIA', `<div class="fs">${fld('infoDate')}${fld('ambNeeded')}${w.ambNeeded ? fld('ambWO') : ''}${amb ? kv('Ambient status', `<button class="link" data-act="open" data-k="${amb.key}">${esc(D.st(amb).name)}</button>`) : w.ambNeeded ? '<p class="f"><span>&nbsp;</span><span class="chip amber">Ambient needed, none linked</span></p>' : ''}</div>`) : '';
    const billing = card('Billing', 'Billing edits; everyone reads. No dollar amounts.', `<div class="fs">${w.type === 'CM' ? '' : kv('Report provided', fmt(reportDate(w)))}${isField ? kv('Actual deploy', fmt(w.deploy)) + kv('Actual pickup', fmt(w.pickup)) + kv('Days deployed', daysOut(w) == null ? '' : String(daysOut(w))) : ''}${w.studyLen ? kv('Study length sold', w.studyLen + ' days') : ''}${w.monitors != null ? kv('Monitors', String(w.monitors)) : ''}${kv('Out of scope hours', hf(oos) || 'None')}</div>
      <table class="t" style="margin-top:10px;max-width:520px"><thead><tr><th>Invoice sent</th><th>Invoice number</th></tr></thead><tbody>${w.invoices.map((x) => `<tr><td>${fmt(x.date)}</td><td>${esc(x.no)}</td></tr>`).join('') || '<tr><td colspan="2" class="mute">No invoices yet</td></tr>'}</tbody></table>
      <div class="row" style="margin-top:8px">${bill && D.open(w) ? `<button class="btn" data-act="addinv" data-k="${w.key}">Add invoice</button>` : '<span class="mute">Billing adds invoices and closes the work order.</span>'}</div>
      <div style="margin-top:10px">${field('Billing comment', bill && !done ? input('billingComment', 'wf-billingComment', w, 'data-ch="wf" data-f="billingComment"') : `<output>${esc(w.billingComment) || '<span class="mute">None</span>'}</output>`)}</div>`);
    const hours = card('Hours', `${hf(appr) || 0} approved${wait ? `, ${hf(wait)} waiting for approval` : ''}`, (byTask.length ? `<ul class="bars">${byTask.map(([t, v]) => `<li><span>${esc(t)}</span><i><b style="width:${(v / mx) * 100}%"></b></i><em>${hf(v)}</em></li>`).join('')}</ul>` : '<p class="mute">No approved hours yet.</p>') + (done ? '' : '<p style="margin-top:8px"><button class="link" data-act="go" data-p="time">Log time on the timesheet</button></p>'));
    const notes = card('Notes', '', `<div class="row"><input type="text" id="note-in" placeholder="Add a note" style="flex:1 1 200px;min-width:0" aria-label="Add a note"><button class="btn" data-act="addnote" data-k="${w.key}">Add</button></div><ul class="feed">${w.comments.map((c) => `<li><b>${esc(c.by)}</b><time>${fmt(c.date)}</time><p>${esc(c.text)}</p></li>`).join('') || '<li class="mute">No notes yet.</li>'}</ul>`);
    const hist = w.history.slice().reverse();
    const ms = A.msOf(w), dated = ms.filter((m) => m.date).length;
    const howChip = (m) => (!m.how ? '<span class="mute">Not yet</span>' : `<span class="chip${m.how === 'Did not happen' || m.how === 'Date unknown' ? ' amber' : ''}">${m.how}</span>`);
    const milestones = card('Milestones', `${dated} of ${ms.length} dated. Recorded in any order; each one says how it was captured.`, `<div class="scroll"><table class="t dense"><thead><tr><th>Milestone</th><th>Date</th><th>How it was captured</th><th>By</th><th></th></tr></thead><tbody>${ms.map((m) => `<tr><td>${m.si === w.si ? `<b>${esc(m.name)}</b>` : esc(m.name)}</td><td class="num${m.date ? '' : ' mute'}">${m.date ? fmt(m.date) : m.how ? 'No date' : 'Not yet'}</td><td>${howChip(m)}</td><td class="mute">${esc(m.by || '')}</td><td class="num">${can.status() ? `<button class="link" data-act="ms-edit" data-k="${w.key}" data-m="${esc(m.name)}">${m.date || m.how ? 'Correct' : 'Record'}</button>` : ''}</td></tr>`).join('')}${model ? `<tr><td>Information complete</td><td class="num${w.infoDate ? '' : ' mute'}">${w.infoDate ? fmt(w.infoDate) : 'Not yet'}</td><td>${w.infoDate ? '<span class="chip">Entered by hand</span>' : '<span class="mute">Not yet</span>'}</td><td></td><td class="num mute">On Details</td></tr>` : ''}</tbody></table></div>`);
    const edits = A.audit.filter((x) => x.what.startsWith(D.label(w) + ':'));
    const changelog = card('Status history', 'every status change, newest first', `<ul class="tl">${hist.map((x, k) => `<li><span class="dot" data-h="${flow[x.si].holder}"></span>${k === 0 ? `<b>${esc(flow[x.si].name)}</b>` : esc(flow[x.si].name)}${x.back ? ' <span class="chip">backdated</span>' : ''}${x.skipped ? ` <span class="chip amber">skipped ${x.skipped}</span>` : ''}<time>${fmt(x.date)} · ${esc(x.by)}</time></li>`).join('')}</ul>`) +
      card('Edits', 'who changed what on this work order', edits.length ? `<ul class="tl">${edits.map((x) => `<li>${esc(x.what.slice(D.label(w).length + 2))}<time>${esc(x.when)} · ${esc(x.who)}</time></li>`).join('')}</ul>` : '<p class="mute">No edits in this session. Change a field, a status or a milestone and it shows here.</p>');
    const revs = kids.length ? card('Revisions', '', `<ul class="tl">${kids.map((k) => `<li><button class="link" data-act="open" data-k="${k.key}">REV ${k.rev}</button> ${A.pill(k)}<time>${esc(k.eng || 'Unassigned')}</time></li>`).join('')}</ul>`) : '';
    const lastInv = w.invoices[w.invoices.length - 1];
    const glance = card('Billing at a glance', '', `<div class="fs">${kv('Invoices', lastInv ? `${w.invoices.length}, last sent ${fmt(lastInv.date)}` : 'None yet')}${w.type === 'CM' ? '' : kv('Report provided', fmt(reportDate(w)))}${kv('Billing comment', esc(w.billingComment) || '<span class="mute" style="font-weight:400">None</span>')}</div><p style="margin-top:8px"><button class="link" data-act="wtab" data-t="billing">Open the Billing tab</button></p>`);
    const T = [['details', 'Details'], ['milestones', 'Milestones', `${dated}/${ms.length}`], ['billing', 'Billing', w.invoices.length ? String(w.invoices.length) : ''], ['changelog', 'Change log']];
    const lay = S.wlay || 'left', tab = T.some((x) => x[0] === S.wtab) ? S.wtab : 'details';
    const laySeg = `<p class="row mute wo-lay"><span>Try a layout:</span><span class="seg">${[['left', 'Tabs on the left'], ['top', 'Tabs on top'], ['page', 'One page']].map(([k, l]) => `<button data-act="wlay" data-t="${k}" aria-pressed="${lay === k}">${l}</button>`).join('')}</span></p>`;
    if (lay === 'page') return header + laySeg + `<div class="cols"><div class="stack">${summary}${fieldCard}${info}${billing}${hours}</div><div class="stack">${notes}${milestones}${changelog}${revs}</div></div>`;
    const panel = { details: `<div class="cols"><div class="stack">${summary}${fieldCard}${info}${hours}</div><div class="stack">${glance}${notes}${revs}</div></div>`, milestones, billing, changelog }[tab];
    const nav = `<nav class="${lay === 'left' ? 'vt' : 'tabs'}" aria-label="Work order sections">${T.map(([k, l, n]) => `<button data-act="wtab" data-t="${k}" aria-pressed="${tab === k}">${l}${n ? ` <span class="chip">${n}</span>` : ''}</button>`).join('')}</nav>`;
    return header + laySeg + (lay === 'left' ? `<div class="wo-l">${nav}<div class="stack">${panel}</div></div>` : nav + `<div class="stack" style="margin-top:12px">${panel}</div>`);
  };
  on('wtab', (el) => { S.wtab = el.dataset.t; });
  on('wlay', (el) => { S.wlay = el.dataset.t; });
  on('ms-edit', (el) => {
    const w = D.byKey(el.dataset.k), name = el.dataset.m, cur = A.msOf(w).find((m) => m.name === name);
    S.dlg = { title: `${cur.date || cur.how ? 'Correct' : 'Record'} a milestone`, sub: `${D.label(w)}: ${name}`, saveLabel: 'Save',
      body: () => field('Date it happened', `<input type="date" id="ms-date" max="${iso(TODAY)}" value="${cur.date ? iso(cur.date) : ''}">`) + field('or', `<select id="ms-how"><option value="">I have the date</option><option${cur.how === 'Did not happen' ? ' selected' : ''}>Did not happen</option><option${cur.how === 'Date unknown' ? ' selected' : ''}>Date unknown</option></select>`) + '<p class="mute">The status does not change. The change is logged.</p>',
      save: () => {
        const d = A.parse(A.val('ms-date')), h = A.val('ms-how');
        if (!d && !h) return 'Enter the date, or pick did not happen or date unknown.';
        if (d && h) return 'Keep the date or the other answer, not both.';
        if (d && d > TODAY) return 'The date cannot be in the future.';
        A.setMs(w, name, d ? { date: d, how: iso(d) === iso(TODAY) ? 'On the day' : 'Backdated' } : { date: null, how: h }); S.toast = `Milestone recorded on ${D.label(w)}.`;
      } };
  });
  A.COL = COL; A.VIEWS = VIEWS; A.viewsFor = viewsFor;
})();
