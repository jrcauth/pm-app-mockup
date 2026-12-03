/* Full mock-up, time: My time (week grid, month view, phone day view) and Approvals.
   Spec: Screens tab rows 9 to 12; N60 to N68; Decisions 118, 119 and 123. One cell is one time entry. */
(() => {
  'use strict';
  const A = window.APP, { D, S, can, me, esc, $, fmt, iso, TODAY, hf, field, on, onChange } = A;
  const DAY = 864e5, DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const sum = (a) => a.reduce((t, x) => t + (x || 0), 0);
  const WS0 = D.weekStart(TODAY), dayOf = (ws, i) => D.addDays(ws, i), di = (ws, d) => Math.round((d - ws) / DAY);
  const T = (S.time = { tab: 'mine', week: WS0, view: 'week', sel: null, addTo: null, addTask: '', addGen: false, genTask: '', extra: {}, groups: {}, pday: Math.min(6, di(WS0, TODAY)), forceGrid: false, msg: '', bad: false,
    ap: { week: D.addDays(WS0, -7), person: null, sendBack: false, msg: '' }, kept: {}, mv: null });
  const pw = (p, ws) => p + '|' + iso(ws);
  const entriesIn = (p, ws) => { const end = D.addDays(ws, 7); return D.entries.filter((e) => e.person === p && e.date >= ws && e.date < end); };
  const keyOf = (r) => (r.general ? `G|${r.task}|${r.sub || ''}` : `W|${r.wo}|${r.task}|${r.sub || ''}|${r.oos ? 1 : 0}`);
  const offOn = (p, d) => { const t = D.timeOff.find((x) => x.person === p && iso(x.date) === iso(d)); return t ? t.type : ''; };

  function sheet(p, ws) {
    const rows = [], map = {};
    const add = (spec) => { const k = keyOf(spec); if (!map[k]) rows.push((map[k] = { key: k, general: !!spec.general, wo: spec.general ? null : spec.wo, task: spec.task, sub: spec.sub || '', oos: !!spec.oos, cells: [[], [], [], [], [], [], []] })); return map[k]; };
    entriesIn(p, ws).forEach((e) => { const i = di(ws, e.date); if (i >= 0 && i < 7) add(e).cells[i].push(e); });
    (T.extra[pw(p, ws)] || []).forEach(add);
    const order = []; rows.forEach((r) => { if (!r.general && !order.includes(r.wo)) order.push(r.wo); });
    (T.groups[pw(p, ws)] || []).forEach((k) => { if (!order.includes(k)) order.push(k); });
    rows.sort((a, b) => (a.general !== b.general ? (a.general ? 1 : -1) : a.general ? 0 : order.indexOf(a.wo) - order.indexOf(b.wo)));
    return { rows, order, off: DAYS.map((_, i) => offOn(p, dayOf(ws, i))) };
  }
  const remember = (p, ws, sh) => { T.extra[pw(p, ws)] = sh.rows.map((r) => ({ general: r.general, wo: r.wo, task: r.task, sub: r.sub, oos: r.oos })); T.groups[pw(p, ws)] = sh.order.slice(); };
  const cellH = (r, d) => sum(r.cells[d].map((e) => e.hours)), cellNote = (r, d) => r.cells[d].map((e) => e.note).filter(Boolean).join('; ');
  const rowH = (r) => sum(DAYS.map((_, d) => cellH(r, d)));
  const dayTotals = (sh) => DAYS.map((_, d) => sum(sh.rows.map((r) => cellH(r, d))));
  function weekStatus(p, ws) { const es = entriesIn(p, ws); if (!es.length) return 'Nothing logged'; const st = new Set(es.map((e) => e.status)); return st.has('rejected') ? 'Sent back' : st.has('draft') ? 'Draft' : st.has('submitted') ? 'Submitted' : 'Approved'; }
  const locked = (st) => st === 'Submitted' || st === 'Approved';
  const stChip = (st) => `<span class="chip${st === 'Approved' ? ' green' : st === 'Sent back' || st === 'Nothing logged' ? ' red' : st === 'Submitted' ? ' amber' : ''}">${st}</span>`;
  const rowLabel = (r) => (r.general ? `${esc(r.task)}${r.sub ? ` <span class="mute">› ${esc(r.sub)}</span>` : ''}` : `${esc(r.task)} <span class="mute">› ${esc(r.sub)}</span>`);
  const plain = (r) => (r.general ? 'General, ' + r.task : `${r.wo}, ${r.task} › ${r.sub}`);
  function fit(w) { const s = D.st(w), Tk = D.TASKS[w.type], has = (n) => (Tk[n] ? n : null);
    if (s.kind === 'Customer') return has('Customer Communication') || Object.keys(Tk)[0];
    return { P: has('Project Administrative'), F: /Process/.test(s.name) ? has('Data Processing') : has('Field Work'), M: has('Modeling') || has('Data Processing'), L: has('Customer Communication'), R: has('Report'), D: has('Report') }[s.stage] || Object.keys(Tk)[0]; }

  /* ---------------------------------------------------------------- the grid (editable for My time, read-only with comments for Approvals) */
  let lastKeys = [];
  function grid(p, ws, sh, o) {
    o = o || {}; const ro = !!o.ro, cur = iso(ws) === iso(WS0), flags = o.flags || {}, cols = 9 + (o.notes ? 1 : 0);
    lastKeys = sh.rows.map((r) => r.key);
    const head = `<thead><tr><th>Work order, task</th>${DAYS.map((n, d) => `<th class="c${d > 4 ? ' we' : ''}${cur && iso(dayOf(ws, d)) === iso(TODAY) ? ' today' : ''}">${n} ${dayOf(ws, d).getDate()}</th>`).join('')}<th class="num">Total</th>${o.notes ? '<th>Comments</th>' : ''}</tr></thead>`;
    const cell = (r, ri, d) => { const v = cellH(r, d), n = cellNote(r, d), need = r.general && v && !n, rej = r.cells[d].find((e) => e.status === 'rejected');
      return `<td class="c${d > 4 ? ' we' : ''}${need ? ' need' : n ? ' has' : ''}${rej ? ' rej' : ''}" id="td-${ri}-${d}" title="${esc(rej ? 'Sent back: ' + rej.rejectReason : n)}">${ro ? hf(v) : `<input inputmode="decimal" id="c-${ri}-${d}" data-ch="cell" data-key="${esc(r.key)}" data-d="${d}" value="${hf(v)}" aria-label="${esc(plain(r))}, ${DAYS[d]}">`}</td>`; };
    const notes = (r) => (o.notes ? `<td class="notes">${r.cells.map((c, d) => { const n = cellNote(r, d); return n ? `<b>${DAYS[d]}</b> ${esc(n)}` : ''; }).filter(Boolean).join(' · ') || (r.general && rowH(r) ? '<span class="chip red">No comment</span>' : '')}</td>` : '');
    const line = (r) => { const ri = lastKeys.indexOf(r.key);
      return `<tr class="r${flags[r.key] ? ' flag' : ''}"><td class="lab">${rowLabel(r)}${r.general ? '' : ro ? (r.oos ? ' <span class="chip amber">Out of scope</span>' : '') : `<button class="oos" data-act="oos" data-key="${esc(r.key)}" aria-pressed="${r.oos}" title="Mark this row out of scope">Out of scope</button>`}${flags[r.key] ? ' <span class="chip amber">Check</span>' : ''}${o.move ? ` <button class="link rowact" data-act="mv-open" data-key="${esc(r.key)}">Move</button>` : ''}${ro ? '' : ` <button class="link rowact" data-act="rowdel" data-key="${esc(r.key)}" title="Remove this row">Remove</button>`}</td>${DAYS.map((_, d) => cell(r, ri, d)).join('')}<td class="num tot" id="rt-${ri}">${hf(rowH(r))}</td>${notes(r)}</tr>`; };
    const adder = (k) => { const w = D.byKey(k), Tk = D.TASKS[w.type], f = fit(w), task = T.addTask || f;
      return `<tr class="r"><td class="lab" colspan="${cols}"><span class="row"><select id="addtask" data-ch="addtask" aria-label="Task"><optgroup label="Fits ${esc(D.st(w).name)}"><option${task === f ? ' selected' : ''}>${esc(f)}</option></optgroup><optgroup label="Other tasks">${Object.keys(Tk).filter((x) => x !== f).map((x) => `<option${task === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</optgroup></select>
        <select id="addsub" aria-label="Sub-task"><option value="">Pick a sub-task</option>${(Tk[task] || []).map((x) => `<option>${esc(x)}</option>`).join('')}</select><button class="btn primary small" data-act="addrow" data-k="${k}">Add row</button><button class="btn small" data-act="addcancel">Cancel</button></span></td></tr>`; };
    let body = '';
    sh.order.forEach((k) => { const w = D.byKey(k), rs = sh.rows.filter((r) => !r.general && r.wo === k); if (!w) return;
      body += `<tr class="g"><td colspan="8"><button class="link" data-act="open" data-k="${k}"><b>${D.label(w)}</b></button> <span class="chip">${w.type}</span> ${esc(w.cust)}<span class="sub">${esc(w.site)}</span> &nbsp;${A.pill(w)}${ro || D.done(w) ? '' : ` &nbsp;<button class="link" data-act="addto" data-k="${k}">Add task</button>`}</td><td class="num tot" id="gt-${sh.order.indexOf(k)}">${hf(sum(rs.map(rowH)))}</td>${o.notes ? '<td></td>' : ''}</tr>` + rs.map(line).join('') + (!ro && T.addTo === k ? adder(k) : ''); });
    const gen = sh.rows.filter((r) => r.general), gsub = D.GENERAL[T.genTask] || [];
    body += `<tr class="g"><td colspan="${cols}">General <span class="gennote">${ro ? 'No work order' : 'If a work order exists for the work, log the time on the work order. General is for everything else, and each General entry needs a comment.'}</span>${ro ? '' : ' &nbsp;<button class="link" data-act="addgen">Add General row</button>'}</td></tr>` + gen.map(line).join('');
    if (!ro && T.addGen) body += `<tr class="r"><td class="lab" colspan="${cols}"><span class="row"><select id="gentask" data-ch="gentask" aria-label="General task"><option value="">Pick a General task</option>${Object.keys(D.GENERAL).map((x) => `<option${T.genTask === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>${gsub.length ? `<select id="gensub" aria-label="Sub-task"><option value="">No sub-task</option>${gsub.map((x) => `<option>${esc(x)}</option>`).join('')}</select>` : ''}<button class="btn primary small" data-act="addgenrow">Add row</button><button class="btn small" data-act="addcancel">Cancel</button></span></td></tr>`;
    body += `<tr class="r"><td class="lab" style="padding-left:8px"><b>Time off</b> <span class="mute">all day, no hours</span></td>${DAYS.map((_, d) => `<td class="c${d > 4 ? ' we' : ''}">${ro || d > 4 ? (sh.off[d] ? `<span class="chip">${sh.off[d]}</span>` : '') : `<select class="off" id="off-${d}" data-ch="off" data-d="${d}" aria-label="Time off ${DAYS[d]}"><option value=""></option>${D.TIME_OFF_TYPES.map((x) => `<option${sh.off[d] === x ? ' selected' : ''}>${x}</option>`).join('')}</select>`}</td>`).join('')}<td></td>${o.notes ? '<td></td>' : ''}</tr>`;
    const dt = dayTotals(sh);
    return `<div class="scroll"><table class="t wk">${head}<tbody>${body}</tbody><tfoot><tr><td>Day total</td>${dt.map((v, d) => `<td class="c${d > 4 ? ' we' : ''}" id="dt-${d}">${hf(v)}</td>`).join('')}<td class="num" id="wt">${hf(sum(dt))}</td>${o.notes ? '<td></td>' : ''}</tr></tfoot></table></div>`;
  }
  function refreshTotals() {
    const p = me(), sh = sheet(p, T.week), set = (id, v) => { const n = $(id); if (n) n.textContent = v; }, dt = dayTotals(sh);
    sh.rows.forEach((r) => { const ri = lastKeys.indexOf(r.key); if (ri < 0) return; set('rt-' + ri, hf(rowH(r)));
      DAYS.forEach((_, d) => { const td = $(`td-${ri}-${d}`); if (!td) return; const v = cellH(r, d), n = cellNote(r, d), need = r.general && !!v && !n; td.classList.toggle('need', need); td.classList.toggle('has', !!n && !need); td.title = n; }); });
    sh.order.forEach((k, i) => set('gt-' + i, hf(sum(sh.rows.filter((r) => !r.general && r.wo === k).map(rowH)))));
    dt.forEach((v, d) => set('dt-' + d, hf(v))); set('wt', hf(sum(dt)));
    const tot = sum(dt), av = D.available(p, T.week); set('paceT', `${hf(tot) || 0} of ${av} hours`); const b = $('paceB'); if (b) b.style.width = Math.min(100, (tot / Math.max(av, 1)) * 100) + '%';
  }
  let nid = 0;
  function setHours(p, ws, r, d, v) {
    const cell = r.cells[d], drop = (e) => { const i = D.entries.indexOf(e); if (i >= 0) D.entries.splice(i, 1); const a = D.entriesFor(e.wo || ''), j = a.indexOf(e); if (j >= 0) a.splice(j, 1); };
    if (cell.length) { if (v > 0) { cell[0].hours = v; cell.slice(1).forEach(drop); } else cell.forEach(drop); return; }
    if (v <= 0) return;
    const per = D.person(p), e = { id: 'N' + ++nid, person: p, date: dayOf(ws, d), wo: r.general ? null : r.wo, task: r.task, sub: r.sub, hours: v, oos: r.oos, general: r.general, genClass: r.general ? (per && per.team === 'Engineering' ? 'Engineering' : 'General') : null, training: null, note: '', status: 'draft', rejectReason: '', createdAt: TODAY, approver: null, approvedAt: null, submittedAt: null };
    D.entries.push(e); if (e.wo) { const a = D.entriesFor(e.wo); if (a.length) a.push(e); }
  }
  const findRow = (key) => sheet(me(), T.week).rows.find((r) => r.key === key);

  /* ---------------------------------------------------------------- My time */
  function myTime() {
    const p = me(), ws = T.week, sh = sheet(p, ws), st = weekStatus(p, ws), lock = locked(st), dt = dayTotals(sh), tot = sum(dt), av = D.available(p, ws);
    remember(p, ws, sh);
    const future = ws >= WS0, phone = window.innerWidth < 720 && !T.forceGrid;
    const nav = `<div class="row"><div class="seg"><button data-act="tview" data-v="week" aria-pressed="${T.view === 'week'}">Week</button><button data-act="tview" data-v="month" aria-pressed="${T.view === 'month'}">Month</button></div>
      <button class="btn" data-act="tweek" data-n="-1" aria-label="Previous week">‹</button><b>Week of ${fmt(ws)}</b><button class="btn" data-act="tweek" data-n="1" ${future ? 'disabled' : ''} aria-label="Next week">›</button>${iso(ws) === iso(WS0) ? '' : '<button class="link" data-act="tweek" data-n="0">This week</button>'}
      <span class="pace"><b id="paceB" style="width:${Math.min(100, (tot / Math.max(av, 1)) * 100)}%"></b></span><span id="paceT">${hf(tot) || 0} of ${av} hours</span><span class="spacer"></span>${stChip(st)}
      ${lock ? '' : '<button class="btn" data-act="copyweek">Copy last week\'s rows</button><button class="btn primary" data-act="submit">Submit week</button>'}</div>`;
    if (T.view === 'month') { const weeks = [5, 4, 3, 2, 1, 0].map((n) => D.addDays(WS0, -7 * n));
      return nav + `<div class="sheet scroll"><table class="t cal"><thead><tr><th>Week of</th>${DAYS.map((n) => `<th class="num">${n}</th>`).join('')}<th class="num">Total</th><th class="num">Available</th><th>Status</th></tr></thead><tbody>${weeks.map((w) => { const s2 = sheet(p, w), d2 = dayTotals(s2);
        return `<tr data-act="tgo" data-w="${iso(w)}" class="${iso(w) === iso(WS0) ? 'cur' : ''}"><td>${fmt(w)}</td>${d2.map((v, d) => `<td class="d${v ? '' : ' zero'}">${s2.off[d] ? `<span class="chip">${s2.off[d]}</span>` : v ? hf(v) : '0'}</td>`).join('')}<td class="num"><b>${hf(sum(d2)) || 0}</b></td><td class="num">${D.available(p, w)}</td><td>${stChip(weekStatus(p, w))}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="row"><span class="mute">Click a week to open it. A submitted or approved week opens read-only.</span><span class="spacer"></span><button class="btn" data-act="export">Export my time</button></div>`; }
    const rejected = entriesIn(p, ws).filter((e) => e.status === 'rejected');
    const banner = (lock ? `<p class="banner">This week is ${st.toLowerCase()}, so it is locked.${st === 'Approved' ? ' Approved hours count on the dashboards.' : ' It counts on the dashboards once it is approved.'}</p>` : '') +
      (rejected.length ? `<p class="banner warn">${rejected.length} ${rejected.length === 1 ? 'entry was' : 'entries were'} sent back: ${esc([...new Set(rejected.map((e) => e.rejectReason).filter(Boolean))].join('; ') || 'see the marked cells')}. Fix and submit again.</p>` : '') +
      (T.msg ? `<p class="banner ${T.bad ? 'warn' : 'toast'}">${esc(T.msg)}</p>` : '');
    if (phone) { const d = T.pday;
      return nav + banner + `<div class="strip">${DAYS.map((n, i) => `<button data-act="pday" data-d="${i}" aria-pressed="${i === d}">${n} ${dayOf(ws, i).getDate()}<b>${hf(dt[i]) || '0'}</b></button>`).join('')}</div>
        ${sh.off[d] ? `<p class="banner">Time off: ${sh.off[d]}, all day</p>` : ''}
        ${sh.rows.map((r) => { const v = cellH(r, d), n = cellNote(r, d), w = r.general ? null : D.byKey(r.wo);
          return `<div class="pcard" style="${v ? '' : 'opacity:.72'}"><div>${w ? `<b>${D.label(w)}</b> <span class="mute">${esc(w.cust)}</span>` : '<span class="chip">General</span>'}<br>${rowLabel(r)}${n ? `<br><span class="mute">${esc(n)}</span>` : ''}</div><span class="step">${lock ? `<b>${hf(v) || 0}</b>` : `<button data-act="step" data-key="${esc(r.key)}" data-n="-0.25" aria-label="Less">−</button><b>${hf(v) || 0}</b><button data-act="step" data-key="${esc(r.key)}" data-n="0.25" aria-label="More">+</button>`}</span></div>`; }).join('') || '<p class="mute">No rows this week yet.</p>'}
        ${lock ? '' : '<button class="btn" data-act="fullgrid">Add a work order or task (opens the week grid)</button>'}`; }
    const onSheet = sh.order, mine = D.wos.filter((w) => D.open(w) && (w.eng === p || w.qc === p) && !onSheet.includes(w.key)).sort((a, b) => (D.yourMove(b, p) ? 1 : 0) - (D.yourMove(a, p) ? 1 : 0)).slice(0, 6);
    const addbar = lock ? '' : `<div class="row"><span class="mute">Add a work order:</span>${mine.map((w) => `<button class="btn small" data-act="addwo" data-k="${w.key}"><b>${D.label(w)}</b> ${esc(w.cust)} · ${esc(D.st(w).name)}</button>`).join('') || '<span class="mute">all of yours are on the sheet</span>'}
      <input type="search" id="wosearch" data-ch="wosearch" list="wolist" placeholder="Search all open work orders" aria-label="Search all open work orders"><datalist id="wolist">${D.wos.filter(D.open).map((w) => `<option value="${w.key}">${esc(w.cust)}, ${esc(w.site)}</option>`).join('')}</datalist></div>`;
    const notebar = lock ? '' : `<div class="notebar row"><span class="mute" id="noteLab">Click an hours cell to add a comment to that entry.</span><input type="text" id="noteIn" data-ch="note" placeholder="Comment" aria-label="Comment for the selected entry" disabled></div>`;
    return nav + banner + addbar + `<div class="sheet">${grid(p, ws, sh, { ro: lock })}${notebar}</div>`;
  }

  /* ---------------------------------------------------------------- Approvals (N66 to N68) */
  const myPeople = () => D.people.filter((x) => D.approverOf(x.name) === me());
  const split = (sh) => { const w = sum(sh.rows.filter((r) => !r.general && !r.oos).map(rowH)), o = sum(sh.rows.filter((r) => !r.general && r.oos).map(rowH)), g = sum(sh.rows.filter((r) => r.general).map(rowH)); return { w, o, g, t: w + o + g }; };
  const STAGE_ORDER = { P: 0, F: 1, M: 2, L: 3, R: 4 };
  function checks(p, ws) {
    const es = entriesIn(p, ws), groups = {}, out = [];
    const put = (rule, e) => { const id = rule + '|' + keyOf(e); (groups[id] = groups[id] || { id, rule, entries: [] }).entries.push(e); };
    es.forEach((e) => {
      if (e.general && e.task === 'Existing Customer Support') put('g', e); else if (e.general && !e.note) put('n', e);
      if (e.wo) { const w = D.byKey(e.wo), ts = D.taskStage(e); if (!w) return; const del = D.deliveredAt(w), cur = STAGE_ORDER[D.st(w).stage];
        if (del && e.date > del) put('d', e); else if (D.open(w) && ts && STAGE_ORDER[ts] > (cur == null ? 9 : cur)) put('s', e); }
    });
    const TITLE = { g: 'General time that may belong on a work order', n: 'General entry with no comment', d: 'Time on a delivered work order', s: "Task is ahead of the job's status" };
    Object.values(groups).forEach((g) => { if (T.kept[g.id]) return;
      const e = g.entries[0], h = hf(sum(g.entries.map((x) => x.hours))), days = [...new Set(g.entries.map((x) => DAYS[di(ws, x.date)]))].join(', '), w = e.wo ? D.byKey(e.wo) : null, notes = [...new Set(g.entries.map((x) => x.note).filter(Boolean))].slice(0, 2).map((n) => '"' + n + '"').join(', ');
      const d = g.rule === 'g' ? `${days}: ${h} h on Existing Customer Support${notes ? ' (' + notes + ')' : ''}. If the customer has an open work order, this belongs on it.`
        : g.rule === 'n' ? `${days}: ${h} h on ${e.task}.`
        : g.rule === 'd' ? `${days}: ${h} h on ${D.label(w)} (${e.task} › ${e.sub}), delivered ${fmt(D.deliveredAt(w))}. Right if it is follow-up; a customer change may need a revision.`
        : `${days}: ${h} h on ${e.task} › ${e.sub} for ${D.label(w)}, which is still at ${D.st(w).name}. Either the status is behind or the task is wrong.`;
      out.push({ id: g.id, t: TITLE[g.rule], d, entries: g.entries, move: g.rule !== 'n' }); });
    DAYS.forEach((n, d) => { const date = dayOf(ws, d), h = sum(es.filter((e) => di(ws, e.date) === d).map((e) => e.hours));
      if (h > 10 && !T.kept['h' + d]) out.push({ id: 'h' + d, t: 'A long day', d: `${n}: ${hf(h)} hours in one day.`, entries: [] });
      if (d < 5 && !h && !offOn(p, date) && date < TODAY && !T.kept['z' + d]) out.push({ id: 'z' + d, t: 'A working day with no hours', d: `${n} ${fmt(date)} has no hours and no time off.`, entries: [] }); });
    return out.slice(0, 8);
  }
  function approvals() {
    const ap = T.ap, ws = ap.week, ppl = myPeople(); if (!ap.person || !ppl.find((x) => x.name === ap.person)) ap.person = (ppl.find((x) => weekStatus(x.name, ws) === 'Submitted') || ppl[0] || {}).name;
    const head = `<div class="row"><button class="btn" data-act="apweek" data-n="-1" aria-label="Previous week">‹</button><b>Week of ${fmt(ws)}</b><button class="btn" data-act="apweek" data-n="1" ${ws >= WS0 ? 'disabled' : ''} aria-label="Next week">›</button><span class="spacer"></span><span class="mute">${ppl.filter((x) => weekStatus(x.name, ws) === 'Submitted').length} waiting on you</span></div>`;
    if (!ppl.length) return head + '<p class="sheet pad mute">Nobody is set to have their time approved by you.</p>';
    const list = `<div class="sheet"><ul class="people">${ppl.map((x) => { const sh = sheet(x.name, ws), sp = split(sh), st = weekStatus(x.name, ws), n = st === 'Submitted' ? checks(x.name, ws).length : 0, av = D.available(x.name, ws);
      return `<li><button data-act="apperson" data-p="${esc(x.name)}" aria-pressed="${x.name === ap.person}"><span><b>${esc(x.name)}</b>${n ? ` <span class="chip amber">${n} to check</span>` : ''}</span><span class="num">${hf(sp.t) || 0} of ${av} h</span><span style="justify-self:start">${stChip(st)}</span><span></span><span class="split"><i class="w" style="width:${(sp.w / 44) * 100}%"></i><i class="o" style="width:${(sp.o / 44) * 100}%"></i><i class="g" style="width:${(sp.g / 44) * 100}%"></i></span></button></li>`; }).join('')}</ul></div>`;
    const p = ap.person, sh = sheet(p, ws), sp = split(sh), st = weekStatus(p, ws), sub = st === 'Submitted', ch = sub ? checks(p, ws) : [], flags = {};
    ch.forEach((c) => c.entries.forEach((e) => { flags[keyOf(e)] = 1; }));
    const detail = `<div class="sheet pad stack"><div class="row"><h1 style="font:700 19px var(--head)">${esc(p)}</h1>${stChip(st)}<span class="spacer"></span>${sub ? '<button class="btn" data-act="apsend">Send week back</button><button class="btn primary" data-act="apok">Approve week</button>' : ''}</div>
        <div class="legend"><span><i style="background:var(--accent)"></i>Work orders <b>${hf(sp.w) || 0} h</b></span><span><i style="background:var(--h-customer)"></i>Out of scope <b>${hf(sp.o) || 0} h</b></span><span><i style="background:var(--gen)"></i>General <b>${hf(sp.g) || 0} h</b> (${Math.round((sp.g / Math.max(sp.t, 1)) * 100)}%)</span><span>Time off <b>${sh.off.slice(0, 5).filter(Boolean).length} d</b></span><span>Total <b>${hf(sp.t) || 0} of ${D.available(p, ws)} h</b></span></div>
        ${sub ? '<p class="mute">Approving confirms the hours are on the right work order, task and bucket. Approved hours are what the dashboards count.</p>' : st === 'Approved' ? '<p class="mute">Approved and locked. These hours count on the dashboards.</p>' : '<p class="mute">Not submitted yet, so there is nothing to approve.</p>'}
        ${ap.sendBack ? `<div class="row"><input type="text" id="sbreason" placeholder="What needs fixing? (required)" style="flex:1 1 240px" aria-label="Reason"><button class="btn primary" data-act="apsendok">Send back</button><button class="btn" data-act="apsendx">Cancel</button></div>` : ''}
        ${ap.msg ? `<p class="banner toast">${esc(ap.msg)}</p>` : ''}</div>
      ${ch.length ? `<div class="sheet pad"><h2 style="font:700 15px var(--head);margin-bottom:10px">Check before approving</h2><ul class="checks">${ch.map((c) => `<li><b>${esc(c.t)}</b><span class="mute">${esc(c.d)}</span><span class="row">${c.move ? `<button class="btn small primary" data-act="mv-check" data-id="${esc(c.id)}">Move it</button>` : ''}<button class="btn small" data-act="keep" data-id="${esc(c.id)}">It's right, keep it</button>${c.entries.length ? `<button class="btn small" data-act="sendentry" data-id="${esc(c.id)}">Send this entry back</button>` : ''}</span></li>`).join('')}</ul></div>` : ''}
      <div class="sheet">${grid(p, ws, sh, { ro: true, notes: true, flags, move: sub })}</div>`;
    return head + `<div class="ap">${list}<div class="stack">${detail}</div></div>`;
  }
  /* move an entry (or a whole row) to the right work order, task or bucket: logged, and the employee sees it */
  function moveDialog(entries, what) {
    T.mv = { entries, wo: entries[0].wo || '', task: entries[0].general ? '' : entries[0].task };
    S.dlg = { title: 'Move time to the right place', sub: what, saveLabel: 'Move',
      body: () => { const m = T.mv, w = m.wo ? D.byKey(m.wo) : null, Tk = w ? D.TASKS[w.type] : D.GENERAL, subs = Tk[m.task] || [];
        return `<div class="fs">${field('Work order', `<select id="mv-wo" data-ch="mv-wo"><option value="">General (no work order)</option>${D.wos.filter(D.open).map((x) => `<option value="${x.key}"${m.wo === x.key ? ' selected' : ''}>${D.label(x)} ${esc(x.cust)}, ${esc(x.site)}</option>`).join('')}</select>`, 'wide')}
          ${field('Task', `<select id="mv-task" data-ch="mv-task"><option value="">Pick a task</option>${Object.keys(Tk).map((x) => `<option${m.task === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`, '', true)}${field('Sub-task', `<select id="mv-sub"><option value="">${subs.length ? 'Pick a sub-task' : 'None'}</option>${subs.map((x) => `<option>${esc(x)}</option>`).join('')}</select>`, '', !!w)}</div><p class="mute">The old and new values are logged, and ${esc(entries[0].person.split(' ')[0])} sees the change.</p>`; },
      save: () => { const m = T.mv, sub = A.val('mv-sub'), w = m.wo ? D.byKey(m.wo) : null; if (!m.task) return 'Pick a task.'; if (w && !sub) return 'Pick a sub-task. It is required on work order time.';
        m.entries.forEach((e) => { const from = e.wo ? `${e.wo}, ${e.task}` : `General, ${e.task}`; if (e.wo) { const a = D.entriesFor(e.wo), i = a.indexOf(e); if (i >= 0) a.splice(i, 1); }
          e.wo = w ? w.key : null; e.general = !w; e.task = m.task; e.sub = sub; e.oos = w ? e.oos : false; if (w) { const a = D.entriesFor(w.key); if (a.length) a.push(e); }
          A.log(`Time entry moved: ${from} to ${w ? w.key : 'General'}, ${m.task} (entered by ${e.person})`); });
        T.ap.msg = `Moved ${m.entries.length === 1 ? 'the entry' : m.entries.length + ' entries'} to ${w ? D.label(w) : 'General'}, ${m.task}. The change is logged.`; T.mv = null; } };
  }

  A.pages.time = () => { const tabs = can.approve() ? `<div class="seg"><button data-act="ttab" data-v="mine" aria-pressed="${T.tab === 'mine'}">My time</button><button data-act="ttab" data-v="approvals" aria-pressed="${T.tab === 'approvals'}">Approvals</button></div>` : '';
    const ap = can.approve() && T.tab === 'approvals';
    return `<div class="ph"><h1>Time</h1>${tabs}</div>` + (ap ? approvals() : myTime()); };

  /* ---------------------------------------------------------------- events */
  on('ttab', (el) => { T.tab = el.dataset.v; T.msg = ''; }); on('tview', (el) => { T.view = el.dataset.v; });
  on('tweek', (el) => { const n = +el.dataset.n; T.week = n === 0 ? WS0 : D.addDays(T.week, 7 * n); if (T.week > WS0) T.week = WS0; T.msg = ''; T.addTo = null; T.addGen = false; });
  on('tgo', (el) => { T.week = A.parse(el.dataset.w); T.view = 'week'; T.msg = ''; });
  on('pday', (el) => { T.pday = +el.dataset.d; }); on('fullgrid', () => { T.forceGrid = true; });
  on('step', (el) => { const r = findRow(el.dataset.key); if (r) setHours(me(), T.week, r, T.pday, Math.max(0, cellH(r, T.pday) + +el.dataset.n)); });
  on('oos', (el) => { const r = findRow(el.dataset.key); if (!r) return; const v = !r.oos; r.cells.forEach((c) => c.forEach((e) => { e.oos = v; })); const ex = T.extra[pw(me(), T.week)] || []; const spec = ex.find((x) => keyOf(x) === r.key); if (spec) spec.oos = v; });
  on('rowdel', (el) => { const r = findRow(el.dataset.key); if (!r) return; DAYS.forEach((_, d) => setHours(me(), T.week, r, d, 0)); const k = pw(me(), T.week); T.extra[k] = (T.extra[k] || []).filter((x) => keyOf(x) !== r.key); });
  const addGroup = (k) => { const key = pw(me(), T.week); T.groups[key] = (T.groups[key] || []).concat(k); T.addTo = k; T.addTask = ''; T.addGen = false; };
  on('addwo', (el) => addGroup(el.dataset.k));
  onChange('wosearch', (el) => { const w = D.byKey(el.value.trim().toUpperCase()); if (!w || !D.open(w)) return false; addGroup(w.key); });
  on('addto', (el) => { T.addTo = el.dataset.k; T.addTask = ''; T.addGen = false; });
  on('addgen', () => { T.addGen = true; T.addTo = null; T.genTask = ''; }); on('addcancel', () => { T.addTo = null; T.addGen = false; });
  onChange('addtask', (el) => { T.addTask = el.value; }); onChange('gentask', (el) => { T.genTask = el.value; });
  const pushRow = (spec) => { const k = pw(me(), T.week); T.extra[k] = (T.extra[k] || []).concat(spec); };
  on('addrow', (el) => { const task = A.val('addtask'), sub = A.val('addsub'); if (!task || !sub) { T.msg = 'Pick a task and a sub-task to add the row. A sub-task is required on work order time.'; T.bad = true; return; } pushRow({ general: false, wo: el.dataset.k, task, sub, oos: false }); T.addTo = null; T.msg = ''; });
  on('addgenrow', () => { const task = A.val('gentask'); if (!task) return false; pushRow({ general: true, task, sub: A.val('gensub') || '' }); T.addGen = false; });
  on('copyweek', () => { const p = me(), prev = sheet(p, D.addDays(T.week, -7)), rows = prev.rows.filter((r) => r.general || (D.byKey(r.wo) && D.open(D.byKey(r.wo)))); rows.forEach((r) => pushRow({ general: r.general, wo: r.wo, task: r.task, sub: r.sub, oos: r.oos })); T.msg = `${rows.length} rows from last week are on the sheet with no hours. Rows for closed work orders are left off.`; T.bad = false; });
  on('submit', () => { const p = me(), sh = sheet(p, T.week), miss = []; sh.rows.forEach((r) => DAYS.forEach((n, d) => { if (r.general && cellH(r, d) && !cellNote(r, d)) miss.push(`${n}: ${r.task} needs a comment`); }));
    if (miss.length) { T.bad = true; T.msg = 'Not submitted yet. ' + miss.join('; ') + '.'; return; }
    const es = entriesIn(p, T.week); if (!es.length) { T.bad = true; T.msg = 'There is nothing to submit yet.'; return; }
    es.forEach((e) => { if (e.status === 'draft' || e.status === 'rejected') { e.status = 'submitted'; e.submittedAt = TODAY; e.approver = D.approverOf(p); e.rejectReason = ''; } });
    T.bad = false; T.msg = `Week submitted to ${D.approverOf(p)}. It is locked until it is approved or sent back.`; });
  onChange('cell', (el) => { const r = findRow(el.dataset.key); if (!r) return false; let v = parseFloat(String(el.value).replace(',', '.')); v = isNaN(v) || v < 0 ? 0 : Math.min(24, Math.round(v * 4) / 4); setHours(me(), T.week, r, +el.dataset.d, v); el.value = hf(v); refreshTotals(); return false; });
  onChange('note', (el) => { if (!T.sel) return false; const r = findRow(T.sel.key); if (r && r.cells[T.sel.d].length) { r.cells[T.sel.d][0].note = el.value.trim(); refreshTotals(); } else { el.value = ''; const lab = $('noteLab'); if (lab) lab.textContent = 'Type the hours first, then the comment.'; } return false; });
  onChange('off', (el) => { const p = me(), date = dayOf(T.week, +el.dataset.d), i = D.timeOff.findIndex((x) => x.person === p && iso(x.date) === iso(date)); if (i >= 0) D.timeOff.splice(i, 1); if (el.value) D.timeOff.push({ person: p, date, type: el.value }); });
  document.addEventListener('focusin', (ev) => { const el = ev.target; if (!el.dataset || el.dataset.ch !== 'cell') return; const d = +el.dataset.d, r = findRow(el.dataset.key); if (!r) return; T.sel = { key: r.key, d }; const lab = $('noteLab'), inp = $('noteIn');
    if (lab && inp) { lab.innerHTML = `Comment for <b>${DAYS[d]}</b>, ${esc(plain(r))}${r.general ? ' <span class="chip red">required on General</span>' : ''}`; inp.disabled = false; inp.value = cellNote(r, d); } });
  document.addEventListener('keydown', (ev) => { const el = ev.target; if (ev.key !== 'Enter' || !el.dataset || el.dataset.ch !== 'cell') return; const m = /^c-(\d+)-(\d+)$/.exec(el.id); if (!m) return; const n = $(`c-${+m[1] + 1}-${m[2]}`); if (n) { ev.preventDefault(); n.focus(); n.select(); } });
  let wide = window.innerWidth >= 720; window.addEventListener('resize', () => { const w = window.innerWidth >= 720; if (w !== wide) { wide = w; if (S.page === 'time') A.render(); } });

  on('apweek', (el) => { const ap = T.ap; ap.week = D.addDays(ap.week, 7 * +el.dataset.n); if (ap.week > WS0) ap.week = WS0; ap.msg = ''; ap.sendBack = false; ap.person = null; });
  on('apperson', (el) => { T.ap.person = el.dataset.p; T.ap.msg = ''; T.ap.sendBack = false; });
  on('apok', () => { const ap = T.ap; entriesIn(ap.person, ap.week).forEach((e) => { if (e.status === 'submitted') { e.status = 'approved'; e.approver = me(); e.approvedAt = TODAY; } }); A.log(`Week of ${fmt(ap.week)} approved for ${ap.person}`); ap.msg = 'Approved. These hours now count on the dashboards and the entries are locked.'; });
  on('apsend', () => { T.ap.sendBack = true; }); on('apsendx', () => { T.ap.sendBack = false; });
  on('apsendok', () => { const ap = T.ap, why = A.val('sbreason').trim(); if (!why) return false; entriesIn(ap.person, ap.week).forEach((e) => { if (e.status === 'submitted') { e.status = 'rejected'; e.rejectReason = why; } }); ap.sendBack = false; A.log(`Week of ${fmt(ap.week)} sent back to ${ap.person}: ${why}`); ap.msg = `Sent back with your note: "${why}". The week reopens for ${ap.person.split(' ')[0]} to fix and submit again.`; });
  const checkById = (id) => checks(T.ap.person, T.ap.week).find((c) => c.id === id);
  on('keep', (el) => { T.kept[el.dataset.id] = 1; T.ap.msg = 'Kept as entered.'; });
  on('mv-check', (el) => { const c = checkById(el.dataset.id); if (c) moveDialog(c.entries, c.d); });
  on('mv-open', (el) => { const r = sheet(T.ap.person, T.ap.week).rows.find((x) => x.key === el.dataset.key); if (r) moveDialog(r.cells.flat(), `${plain(r)}: ${hf(rowH(r))} h this week`); });
  onChange('mv-wo', (el) => { T.mv.wo = el.value; T.mv.task = ''; }); onChange('mv-task', (el) => { T.mv.task = el.value; });
  on('sendentry', (el) => { const c = checkById(el.dataset.id); if (!c) return;
    S.dlg = { title: 'Send this entry back', sub: c.d, saveLabel: 'Send back', body: () => field('What needs fixing?', '<textarea id="se-why" rows="2"></textarea>', '', true),
      save: () => { const why = A.val('se-why').trim(); if (!why) return 'Give a reason.'; c.entries.forEach((e) => { e.status = 'rejected'; e.rejectReason = why; }); T.ap.msg = 'That entry went back with your note. The week shows as sent back until it is fixed and submitted again.'; } }; });
  A.sheet = sheet; A.weekStatus = weekStatus;
})();
