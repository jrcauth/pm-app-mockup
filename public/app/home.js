/* Full mock-up, the rest: Home (dashboards you switch between), Admin, My settings, Sign in, and the self-test.
   Spec: Dashboard Sets tab; Charts tab column P; N44 to N48; Decisions 112, 113, 123, 124. Charts come from ../dash (window.DASH). */
(() => {
  'use strict';
  const A = window.APP, { D, S, can, me, esc, $, fmt, field, on, onChange } = A, DASH = window.DASH, CAT = window.CATALOG || [];
  const ROLES = ['Engineer', 'Manager', 'Leadership', 'Billing'];
  const byId = {}; CAT.forEach((c) => { byId[c.id] = c; });
  const pre = (id) => id.split('-')[0];

  /* who can view and add a chart: the rule behind Charts tab column P */
  function rolesOf(c) {
    const p = (c.persona || '').toLowerCase().trim(), per = (c.perPerson || '').toLowerCase();
    if (per.startsWith('yes') || per.startsWith('team and per person')) return ['Manager', 'Leadership'];
    if (p.startsWith('engineer') || p.includes('everyone')) return ['Engineer', 'Manager', 'Leadership', 'Billing', 'Staff'];
    const out = ['Leadership']; if (p.includes('eng manager') || p === 'leadership') out.push('Manager'); if (p.includes('finance') || p === 'leadership') out.push('Billing'); return out;
  }
  const timeOnly = (c) => /hour|week|reject|training|time/i.test(c.element);
  const canSee = (c) => !!c && c.tier !== 'Cut' && DASH.has(c.id) && (S.role === 'Super user' || (rolesOf(c).includes(S.role) && (S.role !== 'Staff' || timeOnly(c))));
  const idsOf = (prefixes, each) => prefixes.flatMap((p) => { const l = CAT.filter((c) => pre(c.id) === p && c.tier !== 'Cut' && DASH.has(c.id)).map((c) => c.id); return each ? l.slice(0, each) : l; });

  const EVERY = ['Engineer', 'Manager', 'Leadership', 'Billing', 'Staff'], ML = ['Manager', 'Leadership'], MLB = ['Manager', 'Leadership', 'Billing'];
  const SETS = [
    ['My day', 'Home', 'What do I need to do today, and is my time in?', EVERY, ['Engineer', 'Staff', 'Super user'], idsOf(['ENG'])],
    ['Team today', 'Home', 'What needs my attention on the team today?', ML, ['Manager'], idsOf(['MGR'])],
    ['Scorecard', 'Home', 'Is engineering healthy, and is it getting better?', MLB, ['Leadership'], idsOf(['LDR'])],
    ['Billing', 'Home', 'What can be invoiced, and what is waiting?', ['Billing', 'Leadership'], ['Billing'], idsOf(['FIN'])],
    ['Project management', 'Shared', 'How are jobs moving, where do they wait, and who is loaded?', ML, [], idsOf(['BN', 'CT', 'CAP', 'MGR'], 2)],
    ['Board meeting', 'Shared', 'The numbers for the board session', ['Leadership'], [], idsOf(['LDR', 'CT', 'HRS', 'CUS'], 2)],
    ['Bottlenecks', 'Shared', 'Where do jobs wait?', ML, [], idsOf(['BN'])], ['Cycle Time', 'Shared', 'How long does each kind of job take, and are we on time?', ML, [], idsOf(['CT'])],
    ['Hours', 'Shared', 'Where do the hours go, and what does a job take?', MLB, [], idsOf(['HRS'])], ['Capacity', 'Shared', 'Who is overloaded, who has room, and what is coming?', ML, [], idsOf(['CAP'])],
    ['Data health', 'Shared', 'Can the numbers be trusted?', ML, [], idsOf(['DH'])], ['QC', 'Shared', 'Is review keeping up, and is work passing first time?', ML, [], idsOf(['QC'])],
    ['Customers & industries', 'Shared', 'Who drives our work, and where is the mix heading?', MLB, [], idsOf(['CUS'])], ['Billing flow', 'Shared', 'How fast do we bill, and is the unbilled pile growing?', ['Billing', 'Leadership'], [], idsOf(['BILL'])],
    ['Field & monitors', 'Shared', 'What is deployed, what is coming back, and does field work run to plan?', MLB, [], idsOf(['FLD'])],
  ].map(([n, kind, q, roles, home, all]) => ({ n, kind, q, roles, home, all, c: all.slice(0, 8), sys: true }));
  const H = (S.home = { dash: null, edit: false, picker: false, q: '', mine: {}, homePick: {} });
  const dashList = () => { const hp = H.homePick[S.role]; return SETS.filter((d) => S.role === 'Super user' || d.roles.includes(S.role)).sort((a, b) => (b.n === hp ? 2 : b.home.includes(S.role) ? 1 : 0) - (a.n === hp ? 2 : a.home.includes(S.role) ? 1 : 0)).concat(H.mine[S.role] || []); };
  const curDash = () => { const l = dashList(); const d = l.find((x) => x.n === H.dash) || l[0]; H.dash = d.n; return d; };
  /* a shared dashboard stays as it is: the first change saves the person's own copy (the super user edits the shared one) */
  function ownCopy() { const d = curDash(); if (!d.sys || can.admin()) return d; const mine = (H.mine[S.role] = H.mine[S.role] || []); const c = { n: d.n + ' (mine)', kind: 'Personal', q: d.q, roles: [S.role], home: [], all: d.all, c: d.c.filter((id) => canSee(byId[id])), sys: false }; mine.push(c); H.dash = c.n; return c; }

  A.pages.home = () => {
    const list = dashList(), d = curDash(), ids = d.c.filter((id) => canSee(byId[id])), isHome = d.home.includes(S.role) || H.homePick[S.role] === d.n;
    const allowed = CAT.filter(canSee), q = H.q.trim().toLowerCase(), shown = allowed.filter((c) => !q || (c.id + ' ' + c.element + ' ' + c.page + ' ' + c.question).toLowerCase().includes(q));
    const picker = H.picker ? `<div class="sheet pad"><div class="row" style="margin-bottom:6px"><b>Add a chart to ${esc(d.n)}</b><input type="search" id="pq" data-ch="pq" value="${esc(H.q)}" placeholder="Search the catalog" aria-label="Search the catalog"><span class="mute">${shown.length} of ${allowed.length} charts your role can add${CAT.length - allowed.length ? `; ${CAT.length - allowed.length} are not open to it` : ''}.</span><span class="spacer"></span><button class="btn small" data-act="pickclose">Done</button></div>
      <ul class="pick">${shown.map((c) => `<li><span class="chip">${c.id}</span><b>${esc(c.element)}</b><span class="mute">${esc(c.page)} · ${esc(c.question)}</span>${rolesOf(c).length === 2 && rolesOf(c)[0] === 'Manager' && /^(yes|team and)/i.test(c.perPerson || '') ? '<span class="chip">Per person</span>' : ''}<span class="spacer"></span>${d.c.includes(c.id) ? '<span class="chip green">On this dashboard</span>' : `<button class="btn small" data-act="addchart" data-id="${c.id}">Add</button>`}</li>`).join('')}</ul></div>` : '';
    return `<div class="ph"><h1>${S.role === 'Staff' ? 'My day' : 'Home'}</h1><span class="mute">${esc(d.q)}</span></div>
      <div class="sheet row" style="padding:0 12px;gap:8px"><div class="tabs" style="flex:1 1 320px;border-bottom:0">${list.map((x) => `<button data-act="dash" data-n="${esc(x.n)}" aria-pressed="${x.n === d.n}">${esc(x.n)}${x.home.includes(S.role) || H.homePick[S.role] === x.n ? ' <span class="chip">Home</span>' : ''}</button>`).join('')}<button data-act="newdash" aria-pressed="false">+ New</button></div>
        <label class="nw">Dates <select id="dadate"><option>Last 90 days</option><option>This quarter</option><option>Last quarter</option><option>This year</option></select></label><label class="nw">WO type <select id="datype"><option>All</option>${D.types.map((t) => `<option>${t}</option>`).join('')}</select></label>
        <button class="btn small" data-act="daedit" aria-pressed="${H.edit}">${H.edit ? 'Done' : 'Customize'}</button></div>
      ${H.edit ? `<p class="banner">${d.sys ? (can.admin() ? 'You are the super user, so changes here change the shared dashboard for everyone who can open it.' : 'This is a shared dashboard. The first change you make saves your own copy, so the shared one stays as it is.') : 'This dashboard is yours. Only you see it.'} <button class="btn small primary" data-act="pickopen">Add a chart</button>${isHome ? '' : ` <button class="btn small" data-act="sethome">Make this my home dashboard</button>`}</p>` : ''}${picker}
      <div class="dgrid">${ids.map((id, pos) => { const c = byId[id]; return `<section class="dcard"><header><h2>${esc(c.element)}</h2><span>${c.id} · ${esc(c.page)}</span></header><p class="q">${esc(c.question)}</p><div class="body" data-chart="${c.id}"></div>${H.edit ? `<div class="row"><button class="btn small" data-act="chmv" data-id="${id}" data-n="-1" aria-label="Move earlier">‹</button><button class="btn small" data-act="chmv" data-id="${id}" data-n="1" aria-label="Move later">›</button><button class="btn small" data-act="chrm" data-id="${id}">Remove</button></div>` : ''}</section>`; }).join('') || '<p class="sheet pad mute">Nothing on this dashboard yet. Choose Customize, then Add a chart.</p>'}</div>
      <p class="mute">Dashboards count approved hours only (Decision 123). The mock charts still include submitted hours, and their date ranges are fixed, so the two filters above are for layout. Which charts are built for the first release is decided later (Decision 124); ${d.all.length > ids.length ? `this dashboard starts with ${ids.length} of the ${d.all.length} in its group, and ` : ''}the rest of the catalog is behind Customize.</p>`;
  };
  A.after.home = () => { document.querySelectorAll('[data-chart]').forEach((el) => { DASH.render(el.dataset.chart, el); if (el.dataset.wide === '1') el.parentNode.classList.add('wide'); }); };
  on('dash', (el) => { H.dash = el.dataset.n; H.picker = false; });
  on('newdash', () => { const mine = (H.mine[S.role] = H.mine[S.role] || []), n = 'My dashboard' + (mine.some((x) => /^My dashboard/.test(x.n)) ? ' ' + (mine.length + 1) : ''); mine.push({ n, kind: 'Personal', q: 'Whatever you want to watch', roles: [S.role], home: [], all: [], c: [], sys: false }); H.dash = n; H.edit = true; H.picker = true; });
  on('daedit', () => { H.edit = !H.edit; if (!H.edit) H.picker = false; }); on('pickopen', () => { H.picker = true; }); on('pickclose', () => { H.picker = false; });
  onChange('pq', (el) => { H.q = el.value; });
  on('addchart', (el) => { ownCopy().c.push(el.dataset.id); });
  on('chrm', (el) => { const d = ownCopy(); d.c = d.c.filter((x) => x !== el.dataset.id); });
  on('chmv', (el) => { const d = ownCopy(), vis = d.c.filter((id) => canSee(byId[id])), i = vis.indexOf(el.dataset.id), o = vis[i + +el.dataset.n]; if (!o) return; const a = d.c.indexOf(el.dataset.id), b = d.c.indexOf(o); d.c[a] = o; d.c[b] = el.dataset.id; });
  on('sethome', () => { H.homePick[S.role] = curDash().n; S.toast = `${H.dash} is now your home dashboard.`; });

  /* ---------------------------------------------------------------- Admin (super user) */
  const AD = (S.admin = { tab: 'people', type: 'NMP' });
  const TABS = [['people', 'People'], ['statuses', 'WO types and statuses'], ['tasks', 'Tasks'], ['lists', 'Lists and fields'], ['access', 'Dashboards and views'], ['audit', 'Audit log']];
  const appRole = (p) => (p.role === 'QC' ? 'Engineer' : p.role === 'Staff' ? 'Engineer (time only)' : p.name === A.PERSONA.Leadership ? 'Leadership' : p.role);
  const FIELD_TYPES = { monitors: ['AMB', 'CM', 'CR'], planned: ['AMB', 'SIG', 'CM', 'CR'], studyLen: ['AMB', 'CR'], deploy: ['AMB', 'SIG', 'CM', 'CR'], pickup: ['AMB', 'SIG', 'CM', 'CR'], ambNeeded: ['NMP', 'NIA'], ambWO: ['NMP', 'NIA'], infoDate: ['NMP', 'NIA'] };
  const typeSeg = (extra) => `<div class="seg">${D.types.concat(extra || []).map((t) => `<button data-act="adtype" data-t="${t}" aria-pressed="${AD.type === t}">${t}</button>`).join('')}</div>`;
  const ADMIN = {
    people: () => `<div class="row"><span class="mute">Add people, set roles and who approves whose time. A person who leaves is made inactive; their history stays.</span><span class="spacer"></span><button class="btn primary" data-act="mock" data-m="In the app this opens a short form: name, company email, role, approver, team, start date and weekly hours.">Add a person</button></div>
      <div class="sheet scroll"><table class="t lt"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Approves their time</th><th>Team</th><th>Start date</th><th class="num">Weekly hours</th><th>Active</th></tr></thead><tbody>${D.people.map((p, i) => `<tr><td><b>${esc(p.name)}</b></td><td class="mute">${esc(p.name.toLowerCase().replace(' ', '.'))}@example.com</td><td><select class="cell" id="pr-${i}" aria-label="Role for ${esc(p.name)}">${['Engineer', 'Engineer (time only)', 'Manager', 'Billing', 'Leadership', 'Super user'].map((r) => `<option${appRole(p) === r ? ' selected' : ''}>${r}</option>`).join('')}</select></td><td>${esc(D.approverOf(p.name))}</td><td>${esc(p.team)}</td><td>${fmt(p.start)}</td><td class="num">${p.weeklyHours}</td><td><input type="checkbox" id="pa-${i}" checked aria-label="Active"></td></tr>`).join('')}</tbody></table></div>`,
    statuses: () => { const flow = D.WF[AD.type], rules = A.RULES[AD.type];
      return `<div class="row">${typeSeg()}<span class="mute">Statuses are data: rename, reorder, add or retire them here with no code change. Every change is dated and logged.</span></div>
      <div class="sheet scroll"><table class="t dense"><thead><tr><th class="num">#</th><th>Status</th><th>Kind</th><th>Who has it</th><th>Milestone it stamps</th><th>Usual next status</th><th class="num">Flag after</th></tr></thead><tbody>${flow.map((s, i) => `<tr><td class="num">${i + 1}</td><td><b>${esc(s.name)}</b></td><td>${s.kind}</td><td>${s.holder === 'None' ? '' : `<span class="pill" data-h="${s.holder}">${s.holder}</span>`}</td><td class="mute">${esc(s.milestone || '')}</td><td class="mute">${s.kind === 'Done' ? '(end; can be reopened)' : esc((flow[i + 1] || {}).name || '')}</td><td class="num">${s.kind === 'Done' ? '' : s.kind === 'Customer' ? '14 d' : '14 d'}</td></tr>`).join('')}</tbody></table></div>
      <div class="sheet pad card"><h2>Fields needed by a status<span>what the status change box asks for on ${AD.type}</span></h2><div class="scroll"><table class="t dense"><thead><tr><th>Field</th><th>Must be filled by the time the job reaches</th><th>How strict</th></tr></thead><tbody>${rules.map((r) => `<tr><td>${esc(A.F[r.f].l)}</td><td><span class="pill" data-h="${flow[r.bi].holder}">${esc(r.by)}</span></td><td>${r.lvl === 'req' ? '<span class="chip red">Required</span> the move cannot be saved without it' : '<span class="chip">Asked</span> can be skipped, then shows as Missing'}${r.stamp ? '. Typed by hand, no default; asked only when the job enters this status' : ''}</td></tr>`).join('')}</tbody></table></div></div>`; },
    tasks: () => { const gen = AD.type === 'General', Tk = gen ? D.GENERAL : D.TASKS[AD.type] || D.TASKS.NMP;
      return `<div class="row">${typeSeg(['General'])}<span class="mute">A task is retired, never deleted, so old entries keep the name they were logged under.</span></div>
      <div class="sheet scroll"><table class="t dense"><thead><tr><th>Task</th><th>Sub-tasks</th><th>${gen ? 'Comment' : 'Sub-task'}</th></tr></thead><tbody>${Object.keys(Tk).map((t) => `<tr><td><b>${esc(t)}</b></td><td>${Tk[t].map((x) => `<span class="chip">${esc(x)}</span>`).join(' ') || '<span class="mute">None</span>'}</td><td class="mute">Required</td></tr>`).join('')}</tbody></table></div>`; },
    lists: () => { const lists = [['Industries', D.INDUSTRIES], ['Phase of operation', D.PHASES], ['Hold reasons', D.HOLD_REASONS], ['General classes', D.GEN_CLASSES], ['Training categories', D.TRAINING_CATS], ['Time off types', D.TIME_OFF_TYPES]], fs = ['eng', 'qc', 'due', 'industry', 'phase', 'scope', 'contact', 'monitors', 'planned', 'studyLen', 'deploy', 'pickup', 'ambNeeded', 'ambWO', 'infoDate', 'billingComment'];
      return `<div class="dgrid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${lists.map(([n, l]) => `<section class="sheet pad card"><h2>${n}<span>${l.length} values</span></h2><p>${l.map((x) => `<span class="chip">${esc(x)}</span>`).join(' ')}</p><p style="margin-top:8px"><button class="link" data-act="mock" data-m="In the app you add a value or retire one here. One list drives every form, filter and chart.">Add or retire a value</button></p></section>`).join('')}</div>
      <div class="sheet pad card"><h2>Which fields show on which WO type<span>tick to show; the super user can also add a field</span></h2><div class="scroll"><table class="t dense"><thead><tr><th>Field</th>${D.types.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${fs.map((f) => `<tr><td>${esc(A.F[f].l)}</td>${D.types.map((t) => `<td><input type="checkbox" id="ft-${f}-${t}"${!FIELD_TYPES[f] || FIELD_TYPES[f].includes(t) ? ' checked' : ''} aria-label="${esc(A.F[f].l)} on ${t}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p style="margin-top:8px"><button class="link" data-act="mock" data-m="In the app you can merge two spellings of a customer or site here, and all history follows.">Merge two customers or sites</button></p></div>`; },
    access: () => `<div class="sheet pad card"><h2>Dashboards<span>who can open each, and whose home page it is</span></h2><div class="scroll"><table class="t dense"><thead><tr><th>Dashboard</th><th>Kind</th>${ROLES.map((r) => `<th>${r}</th>`).join('')}<th class="num">Charts in its group</th></tr></thead><tbody>${SETS.map((d) => `<tr><td><b>${esc(d.n)}</b></td><td>${d.kind}</td>${ROLES.map((r) => `<td>${d.home.includes(r) ? '<span class="chip green">Home</span>' : d.roles.includes(r) ? 'Can open' : '<span class="mute">No</span>'}</td>`).join('')}<td class="num">${d.all.length}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="sheet pad card"><h2>Charts<span>each chart carries the roles that can view and add it; a chart never shows to a role outside its list</span></h2><div class="scroll"><table class="t dense"><thead><tr><th>Role</th><th class="num">Charts it can view and add</th></tr></thead><tbody>${ROLES.map((r) => `<tr><td>${r}</td><td class="num">${CAT.filter((c) => c.tier !== 'Cut' && rolesOf(c).includes(r)).length} of ${CAT.length}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="sheet pad card"><h2>Shared list views<span>a manager or the super user shares a view and sets a role's default</span></h2><div class="scroll"><table class="t dense"><thead><tr><th>List</th><th>View</th><th>Shared with</th></tr></thead><tbody>${['schedule', 'wos'].flatMap((l) => Object.keys(A.VIEWS[l]).map((v) => `<tr><td>${l === 'schedule' ? 'Schedule' : 'WOs'}</td><td><b>${esc(v)}</b></td><td>${esc(A.VIEWS[l][v].who.replace('Shared with ', ''))}</td></tr>`)).join('')}</tbody></table></div></div>`,
    audit: () => `<p class="mute">Config changes, moved time entries, reopened work orders and field edits: who, when and what. Changes you make in this mock-up appear at the top.</p><div class="sheet scroll"><table class="t dense"><thead><tr><th>When</th><th>Who</th><th>What changed</th></tr></thead><tbody>${A.audit.map((x) => `<tr><td class="nw">${esc(x.when)}</td><td class="nw">${esc(x.who)}</td><td>${esc(x.what)}</td></tr>`).join('')}</tbody></table></div>`,
  };
  A.pages.admin = () => `<div class="ph"><h1>Admin</h1></div><div class="sheet"><div class="tabs">${TABS.map(([k, n]) => `<button data-act="adtab" data-t="${k}" aria-pressed="${AD.tab === k}">${n}</button>`).join('')}</div></div>${ADMIN[AD.tab]()}`;
  on('adtab', (el) => { AD.tab = el.dataset.t; if (AD.tab !== 'tasks' && AD.type === 'General') AD.type = 'NMP'; }); on('adtype', (el) => { AD.type = el.dataset.t; });
  on('mock', (el) => { S.toast = el.dataset.m; });

  /* ---------------------------------------------------------------- My settings, Sign in */
  A.pages.settings = () => { const l = dashList();
    return `<div class="ph"><h1>My settings</h1></div><div class="sheet pad stack" style="max-width:560px"><div class="fs">${field('Name', `<output>${esc(me())}</output>`)}${field('Role', `<output>${esc(A.ROLE_NOTE[S.role])}</output>`)}${field('Email', `<output>${esc(me().toLowerCase().replace(' ', '.'))}@example.com</output>`, 'wide')}</div>
      ${field('Home dashboard', `<select id="set-home" data-ch="sethome">${l.map((d) => `<option${(H.homePick[S.role] || (l.find((x) => x.home.includes(S.role)) || l[0]).n) === d.n ? ' selected' : ''}>${esc(d.n)}</option>`).join('')}</select>`)}
      <div class="fs">${field('Current password', '<input type="password" id="pw0" autocomplete="off">')}${field('New password', '<input type="password" id="pw1" autocomplete="off">')}</div>
      <div class="row"><button class="btn" data-act="mock" data-m="In the app this changes your password (at least 12 characters).">Change password</button><span class="spacer"></span><button class="btn" data-act="go" data-p="signin">Sign out</button></div></div>`; };
  onChange('sethome', (el) => { H.homePick[S.role] = el.value; S.toast = `${el.value} is now your home dashboard.`; });
  const SI = (S.signin = { mode: 'in' });
  A.pages.signin = () => `<div class="signin sheet pad"><h1>${SI.mode === 'in' ? 'Sign in' : SI.mode === 'reg' ? 'Create your account' : 'Reset your password'}</h1>
    ${SI.mode === 'reg' ? field('Name', '<input type="text" id="si-name">') : ''}${field('Company email', '<input type="email" id="si-email" value="sam.carter@example.com">')}${SI.mode === 'forgot' ? '' : field('Password', '<input type="password" id="si-pw" value="mock-password">')}
    <button class="btn primary" data-act="signin">${SI.mode === 'in' ? 'Sign in' : SI.mode === 'reg' ? 'Create account' : 'Send the reset link'}</button>
    <p class="mute">${SI.mode === 'reg' ? 'Only company email addresses are accepted. A new account can sign in but sees nothing until the super user gives it a role.' : SI.mode === 'forgot' ? 'The link is emailed to you. Five wrong passwords lock an account for 15 minutes.' : 'Signed out after 8 hours without activity.'}</p>
    <p class="row">${SI.mode === 'in' ? '<button class="link" data-act="simode" data-m="reg">Create an account</button><button class="link" data-act="simode" data-m="forgot">Forgot your password?</button>' : '<button class="link" data-act="simode" data-m="in">Back to sign in</button>'}</p><p class="mockflag">Mock-up: any details work. Everything here is made-up data and nothing saves.</p></div>`;
  on('simode', (el) => { SI.mode = el.dataset.m; });
  on('signin', () => { SI.mode = 'in'; S.signedIn = true; A.go('home'); return false; });

  /* ---------------------------------------------------------------- self-test: draw every screen for every role and report what failed */
  A.selftest = () => {
    const out = [], main = $('main'), tryIt = (name, fn) => { try { const h = fn(); out.push(`${name}: ok${typeof h === 'string' ? ' ' + h.length : ''}`); } catch (e) { out.push(`${name}: FAIL ${e && e.message}`); } };
    const draw = (page) => { main.innerHTML = A.pages[page](); if (A.after[page]) A.after[page](); return main.innerHTML; };
    Object.keys(A.PERSONA).forEach((role) => { S.role = role; H.dash = null;
      A.menu().map((m) => m[0]).concat('settings').forEach((p) => tryIt(`${role} ${p}`, () => draw(p)));
      tryIt(`${role} dashboards`, () => { let n = 0; dashList().forEach((d) => { H.dash = d.n; draw('home'); n++; }); H.edit = true; H.picker = true; draw('home'); H.edit = false; H.picker = false; return String(n); }); });
    S.role = 'Manager';
    ['schedule', 'wos'].forEach((l) => A.viewsFor(l).forEach((v) => tryIt(`view ${l} ${v}`, () => { S.list.view[l] = v; S.list.colsOpen = true; return draw(l); })));
    D.types.forEach((t) => { const ws = D.wos.filter((w) => w.type === t); [ws.find(D.active), ws.find((w) => D.done(w)), ws.find((w) => D.deliveredAt(w) && D.open(w)), ws.find((w) => w.rev)].filter(Boolean).forEach((w) => tryIt(`wo ${w.key}`, () => { S.wo = w.key; return draw('wo'); })); });
    tryIt('wo tabs', () => { const w = D.wos.find(D.active); S.wo = w.key; let n = 0; ['left', 'top', 'page'].forEach((l) => ['details', 'milestones', 'billing', 'changelog'].forEach((tb) => { S.wlay = l; S.wtab = tb; draw('wo'); n++; })); S.wlay = 'left'; S.wtab = 'details'; return String(n); });
    tryIt('skip answers', () => { const w = D.wos.find((x) => D.active(x) && x.si + 4 < D.WF[x.type].length - 3); A.requestMove(w, w.si + 4); if (!S.dlg) throw new Error('no box'); const h = S.dlg.body(); S.dlg = null; if (!/dl-ms-0/.test(h)) throw new Error('no milestone rows'); return h; });
    tryIt('milestone record', () => { const w = D.wos.filter(D.active).find((x) => A.msOf(x).some((y) => !y.date)); if (!w) throw new Error('no job with an undated milestone; first job has ' + A.msOf(D.wos.find(D.active)).length + ' milestones'); const m = A.msOf(w).find((x) => !x.date); A.setMs(w, m.name, { date: null, how: 'Date unknown' }); if (A.msOf(w).find((x) => x.name === m.name).how !== 'Date unknown') throw new Error('not stored'); delete w.ms[m.name]; S.wo = w.key; S.wtab = 'milestones'; const h = draw('wo'); S.wtab = 'details'; return h; });
    tryIt('status box', () => { let n = 0; D.wos.filter(D.active).slice(0, 25).forEach((w) => { A.requestMove(w, Math.min(w.si + 3, D.WF[w.type].length - 3)); if (S.dlg) { S.dlg.body(); n++; S.dlg = null; } }); return String(n); });
    tryIt('time month', () => { S.time.view = 'month'; const h = draw('time'); S.time.view = 'week'; return h; });
    tryIt('time past week', () => { S.time.week = D.addDays(S.time.week, -14); const h = draw('time'); S.time.week = D.weekStart(D.today); return h; });
    tryIt('time add rows', () => { S.role = 'Engineer'; const w = D.wos.find((x) => D.active(x)); S.time.groups[me() + '|' + A.iso(S.time.week)] = [w.key]; S.time.addTo = w.key; S.time.addGen = true; S.time.genTask = 'Company Administrative'; const h = draw('time'); S.time.addTo = null; S.time.addGen = false; return h; });
    ['Manager', 'Leadership'].forEach((r) => tryIt(`approvals ${r}`, () => { S.role = r; S.time.tab = 'approvals'; let n = 0; D.people.forEach((p) => { if (D.approverOf(p.name) === me()) { S.time.ap.person = p.name; draw('time'); n++; } }); S.time.tab = 'mine'; return String(n); }));
    S.role = 'Super user'; TABS.forEach(([k]) => tryIt(`admin ${k}`, () => { AD.tab = k; return draw('admin'); })); tryIt('admin tasks General', () => { AD.tab = 'tasks'; AD.type = 'General'; return draw('admin'); });
    tryIt('sign in', () => A.pages.signin());
    out.push(`chart errors: ${DASH.errors.length}${DASH.errors.length ? ' ' + DASH.errors.slice(0, 5).map((e) => e.id + ' ' + e.message).join(' | ') : ''}`);
    const failed = out.filter((x) => /FAIL/.test(x)).length + (DASH.errors.length ? 1 : 0);
    main.innerHTML = `<pre id="selftest">${esc(out.join('\n'))}\nSELFTEST ${failed ? 'FAILED ' + failed : 'PASSED'} (${out.length} checks)</pre>`;
  };
  const pickWo = () => D.wos.find((x) => x.type === 'NMP' && D.active(x) && x.si >= 3 && x.si + 5 < D.WF.NMP.length - 2) || D.wos.find(D.active);
  A.shots = { wo: () => { S.role = 'Manager'; S.page = 'wo'; S.wo = pickWo().key; S.wtab = 'details'; }, milestones: () => { S.role = 'Manager'; S.page = 'wo'; S.wo = pickWo().key; S.wtab = 'milestones'; },
    skip: () => { S.role = 'Manager'; const w = pickWo(); S.page = 'wo'; S.wo = w.key; S.wtab = 'milestones'; A.requestMove(w, w.si + 4); }, approvals: () => { S.role = 'Manager'; S.page = 'time'; S.time.tab = 'approvals'; }, callboard: () => { S.role = 'Manager'; S.page = 'schedule'; }, billing: () => { S.role = 'Billing'; S.page = 'wos'; },
    admin: () => { S.role = 'Super user'; S.page = 'admin'; AD.tab = 'statuses'; }, scorecard: () => { S.role = 'Leadership'; S.page = 'home'; } };
  A.route();
})();
