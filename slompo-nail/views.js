/* Slompo Nail Designer — telas */
'use strict';
const V = { path: 'hoje', parts: [], q: {}, clientSearch: '', clientFilter: 'todas', authMsg: '' };
let INSTALL_EVT = null;

function parseHash() {
  const h = (location.hash || '#/hoje').replace(/^#\/?/, '');
  const [p, qs] = h.split('?');
  const q = {}; new URLSearchParams(qs || '').forEach((v, k) => q[k] = v);
  const parts = (p || 'hoje').split('/').map(decodeURIComponent);
  return { path: parts[0] || 'hoje', parts, q };
}
function go(h) { if (location.hash === h) render(); else location.hash = h; }

const NAV = [
  ['hoje', 'Hoje', 'home'], ['agenda', 'Agenda', 'cal'], ['clientes', 'Clientes', 'users'], ['caixa', 'Caixa', 'wallet'], ['mais', 'Mais', 'more']
];
const SIDE_EXTRA = [
  ['pedidos', 'Pedidos online', 'inbox'], ['link', 'Link de agendamento', 'link'], ['lembretes', 'Lembretes', 'bell'], ['servicos', 'Serviços e preços', 'nail'],
  ['pacotes', 'Pacotes e fidelidade', 'gift'], ['espera', 'Lista de espera', 'hourglass'], ['estoque', 'Estoque', 'box'], ['portfolio', 'Portfólio', 'image'],
  ['mensagens', 'Mensagens', 'msg'], ['relatorios', 'Relatórios', 'chart'], ['config', 'Configurações', 'gear']
];
function shell(inner, opts = {}) {
  const cur = V.path; const nreq = SYNC.requests.length;
  const tabOn = k => cur === k || (k === 'clientes' && cur === 'cliente') || (k === 'mais' && !NAV.some(n => n[0] === cur) && cur !== 'cliente');
  const side = `<nav class="side"><div class="logo"><img src="icons/icon-192.png" alt=""><b>${esc(S.studio.name)}</b></div>
    ${NAV.slice(0, 4).map(([k, t, i]) => `<a href="#/${k}" class="${tabOn(k) && k !== 'mais' ? 'on' : ''}">${ic(i)}${t}</a>`).join('')}
    <div class="sep"></div>
    ${SIDE_EXTRA.map(([k, t, i]) => `<a href="#/${k}" class="${cur === k ? 'on' : ''}">${ic(i)}${t}${k === 'pedidos' && nreq ? `<span class="badge">${nreq}</span>` : ''}</a>`).join('')}
    <div style="margin-top:auto;padding:14px 10px 0">${syncDot()}</div></nav>`;
  const tabs = `<nav class="tabs">${NAV.map(([k, t, i]) => `<a href="#/${k}" class="${tabOn(k) ? 'on' : ''}">${ic(i)}<span>${t}</span>${k === 'mais' && nreq ? `<span class="badge">${nreq}</span>` : ''}</a>`).join('')}</nav>`;
  const fab = opts.fab === false ? '' : `<button class="fab" data-act="newAppt" aria-label="Novo agendamento">${ic('plus')}</button>`;
  return side + `<main class="main">${inner}</main>` + tabs + fab;
}
function topbar(title, opts = {}) {
  return `<div class="topbar">${opts.back ? `<button class="back" data-act="back" aria-label="Voltar">${ic('back')}</button>` : ''}<h1>${title}</h1>${opts.right || ''}</div>`;
}
function emptyBox(icon, text, btn) { return `<div class="empty">${ic(icon)}<div>${text}</div>${btn ? `<div style="margin-top:12px">${btn}</div>` : ''}</div>`; }

/* ---------- item de agendamento ---------- */
function apptLi(a, o = {}) {
  const c = byId('clients', a.clientId); const st = STATUS[a.status] || STATUS.agendado;
  if (a.kind === 'block') return `<button class="li" data-act="openAppt" data-id="${a.id}"><div class="timechip">${a.start}<small>${apptEnd(a)}</small></div><span class="dot" style="background:#999"></span><div class="grow"><div class="t">${esc(apptTitle(a))}</div><div class="sub">Horário bloqueado</div></div></button>`;
  return `<button class="li" data-act="openAppt" data-id="${a.id}">
    <div class="timechip">${o.showDate ? `<small>${fmtD(a.date)}</small>` : ''}${a.start}${o.showDate ? '' : `<small>${apptEnd(a)}</small>`}</div>
    <span class="dot" style="background:${apptColor(a)}"></span>
    <div class="grow"><div class="t">${esc((c && c.name) || a.clientName || 'Cliente')}</div><div class="sub">${esc(apptTitle(a))} · ${money(apptTotal(a))}${a.deposit ? (a.depositPaid ? ' · sinal pago' : ' · <span style="color:var(--warn)">sinal pendente</span>') : ''}</div></div>
    <span class="pill ${st[1]}">${st[0]}</span></button>`;
}

/* ---------- HOJE ---------- */
function vHoje() {
  const t = today(), tm = addDays(t, 1), hr = new Date().getHours();
  const greet = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  const ap = dayAppts(t).filter(a => a.kind !== 'block' && a.status !== 'cancelado');
  const doneToday = finance(t, t).tin;
  const prevToday = ap.filter(a => a.status !== 'faltou').reduce((s, a) => s + apptTotal(a), 0);
  const ym = t.slice(0, 7); const [mf, mt] = monthRange(ym); const fm = finance(mf, mt);
  const mCount = L('appts').filter(a => a.date >= mf && a.date <= mt && a.status === 'concluido').length;
  const goal = Number(S.cfg.goalRev || 0); const pct = goal ? Math.min(100, fm.tin / goal * 100) : 0;
  const nowM = toMin(nowHM());
  const next = ap.find(a => ['agendado', 'confirmado'].includes(a.status) && toMin(a.start) + Number(a.dur) > nowM);
  const tomorrow = dayAppts(tm).filter(a => a.kind !== 'block' && ['agendado', 'confirmado'].includes(a.status));
  const pendRemind = tomorrow.filter(a => !a.remindedAt);
  const alerts = homeAlerts();
  const hero = `<div class="card hero"><div class="row between"><div><div class="muted small cap">${fmtDL(t)}</div><div class="brand" style="font-size:30px;margin-top:2px">${greet}, ${esc(firstName(S.studio.pro) || 'linda')} ✨</div></div></div>
    <div class="grid g3" style="margin-top:12px"><div class="kpi" style="padding:0"><div class="l">Atendimentos</div><div class="v">${ap.length}</div></div><div class="kpi" style="padding:0"><div class="l">Recebido hoje</div><div class="v">${money(doneToday)}</div></div><div class="kpi" style="padding:0"><div class="l">Previsto hoje</div><div class="v">${money(prevToday)}</div></div></div>
    <div style="margin-top:14px"><div class="row between small"><span class="muted">Mês de ${MES[Number(ym.slice(5)) - 1]}: <b style="color:#fff">${money(fm.tin)}</b> · ${mCount} atend.</span>${goal ? `<span class="muted">meta ${money(goal)}</span>` : `<a href="#/caixa" style="color:#e9c2b2" class="small">definir meta</a>`}</div>${goal ? `<div class="bar" style="margin-top:6px"><i style="width:${pct}%"></i></div>` : ''}</div></div>`;
  const reqCard = SYNC.requests.length ? `<a class="card row" href="#/pedidos" style="text-decoration:none;color:inherit;border:1px solid var(--rose)"><span class="av">${ic('inbox')}</span><div class="grow"><b>${SYNC.requests.length} pedido(s) de horário pelo link</b><div class="small muted">Toque para aceitar ou recusar</div></div>${ic('chev')}</a>` : '';
  const nextCard = next ? `<div class="card"><h3>${ic('clock')} Próximo atendimento</h3>${(() => { const c = byId('clients', next.clientId); return `<div class="row"><div class="av lg">${initials((c && c.name) || next.clientName)}</div><div class="grow"><div style="font-weight:700;font-size:18px">${esc((c && c.name) || next.clientName)}</div><div class="muted">${next.start}–${apptEnd(next)} · ${esc(apptTitle(next))}</div>${c && c.anam && hasAnamAlert(c) ? `<div class="pill warn" style="margin-top:4px">${ic('alert')} ver anamnese</div>` : ''}</div></div>
      <div class="btnrow" style="margin-top:12px"><button class="btn sm wa" data-act="waAppt" data-id="${next.id}" data-tpl="confirm">${ic('wa')} Confirmar</button><button class="btn sm" data-act="concludeAppt" data-id="${next.id}">${ic('check')} Concluir e receber</button><button class="btn sm" data-act="openAppt" data-id="${next.id}">Detalhes</button></div>`; })()}</div>` : '';
  const list = `<div class="card" style="padding:0"><div style="padding:14px 16px 4px"><h3 style="margin:0">${ic('cal')} Agenda de hoje <a class="more" href="#/agenda">Ver agenda</a></h3></div>${ap.length ? `<div>${dayAppts(t).map(a => apptLi(a)).join('')}</div>` : emptyBox('sparkle', 'Nenhum atendimento hoje.', `<button class="btn sm rose" data-act="newAppt">${ic('plus')} Agendar</button>`)}</div>`;
  const quick = `<div class="grid g4"><button class="btn" data-act="newAppt">${ic('plus')} Agendar</button><button class="btn" data-act="newClient">${ic('userplus')} Cliente</button><button class="btn" data-act="newBlock">${ic('lock')} Bloquear</button><a class="btn" href="#/link">${ic('link')} Meu link</a></div>`;
  const remind = tomorrow.length ? `<a class="card row" href="#/lembretes" style="text-decoration:none;color:inherit"><span class="av">${ic('bell')}</span><div class="grow"><b>Lembretes de amanhã</b><div class="small muted">${pendRemind.length ? pendRemind.length + ' de ' + tomorrow.length + ' cliente(s) ainda sem lembrete' : 'Todos os ' + tomorrow.length + ' lembretes enviados ✓'}</div></div>${pendRemind.length ? `<span class="pill warn">${pendRemind.length}</span>` : `<span class="pill ok">ok</span>`}</a>` : '';
  const alertsCard = alerts.length ? `<div class="card" style="padding:0"><div style="padding:14px 16px 4px"><h3 style="margin:0">${ic('bell')} Atenção</h3></div>${alerts.join('')}</div>` : '';
  return shell(`<div class="row between" style="margin-bottom:10px;min-height:30px">${syncDot()}<a href="#/config" class="iconbtn" style="width:36px;height:36px" aria-label="Configurações">${ic('gear')}</a></div>
    <div class="cols"><div class="stack">${hero}${reqCard}${nextCard}${list}</div><div class="stack">${quick}${remind}${alertsCard}</div></div>`);
}
function hasAnamAlert(c) { const a = c.anam || {}; return ANAM_Q.some(([k]) => a[k] === 'sim'); }
function homeAlerts() {
  const out = []; const t = today(); const in7 = [...Array(8)].map((_, i) => addDays(t, i).slice(5));
  const bdays = L('clients').filter(c => in7.includes(birthdayMD(c)));
  if (bdays.length) out.push(`<a class="li" href="#/clientes?f=aniver">${ic('cake')}<div class="grow"><div class="t">${bdays.length} aniversariante(s) esta semana</div><div class="sub">${bdays.slice(0, 3).map(c => esc(firstName(c.name)) + ' ' + fmtD(t.slice(0, 5) + birthdayMD(c))).join(', ')}</div></div><span class="chev">›</span></a>`);
  const mt = maintenanceDue(); if (mt.length) out.push(`<a class="li" href="#/clientes?f=manut">${ic('repeat')}<div class="grow"><div class="t">${mt.length} cliente(s) com manutenção vencendo</div><div class="sub">Sem horário marcado — mande uma mensagem</div></div><span class="chev">›</span></a>`);
  const gone = missingClients(); if (gone.length) out.push(`<a class="li" href="#/clientes?f=sumidas">${ic('heart')}<div class="grow"><div class="t">${gone.length} cliente(s) sumida(s)</div><div class="sub">Sem voltar há mais de ${S.cfg.missedDays} dias</div></div><span class="chev">›</span></a>`);
  const low = L('products').filter(p => Number(p.qty) <= Number(p.min || 0)); if (low.length) out.push(`<a class="li" href="#/estoque">${ic('box')}<div class="grow"><div class="t">${low.length} produto(s) com estoque baixo</div><div class="sub">${low.slice(0, 3).map(p => esc(p.name)).join(', ')}</div></div><span class="chev">›</span></a>`);
  const dep = L('appts').filter(a => a.date >= t && a.deposit && !a.depositPaid && ['agendado', 'confirmado'].includes(a.status)); if (dep.length) out.push(`<a class="li" href="#/caixa?t=receber">${ic('pix')}<div class="grow"><div class="t">${dep.length} sinal(is) a receber</div><div class="sub">${money(dep.reduce((s, a) => s + Number(a.deposit), 0))}</div></div><span class="chev">›</span></a>`);
  const fees = L('appts').filter(a => a.fee && !a.feePaid); if (fees.length) out.push(`<a class="li" href="#/caixa?t=receber">${ic('alert')}<div class="grow"><div class="t">${fees.length} multa(s) por falta a receber</div><div class="sub">${money(fees.reduce((s, a) => s + Number(a.fee), 0))}</div></div><span class="chev">›</span></a>`);
  const iss = L('issues').filter(i => i.status !== 'resolvido'); if (iss.length) out.push(`<a class="li" href="#/clientes?f=ocorr">${ic('alert')}<div class="grow"><div class="t">${iss.length} ocorrência(s) pendente(s)</div><div class="sub">Unhas com problema aguardando reparo</div></div><span class="chev">›</span></a>`);
  if (L('wait').length) out.push(`<a class="li" href="#/espera">${ic('hourglass')}<div class="grow"><div class="t">${L('wait').length} na lista de espera</div><div class="sub">Avise quando abrir uma vaga</div></div><span class="chev">›</span></a>`);
  return out;
}
function maintenanceDue() {
  const t = today();
  return L('clients').filter(c => { if (nextAppt(c.id)) return false; const a = clientAppts(c.id).find(x => x.status === 'concluido'); if (!a) return false; const rd = Math.max(0, ...apptSvcs(a).map(s => Number(s.returnDays || 0))); if (!rd) return false; const due = addDays(a.date, rd); return diffDays(t, due) <= 3 && diffDays(due, t) <= 30; });
}
function missingClients() { const t = today(), lim = Number(S.cfg.missedDays || 60); return L('clients').filter(c => { const lv = lastVisit(c.id); return lv && diffDays(lv, t) > lim && !nextAppt(c.id); }); }

/* ---------- AGENDA ---------- */
function vAgenda() {
  const d = V.q.d || today(); const view = V.q.v || (matchMedia('(min-width:900px)').matches ? 'semana' : 'dia');
  const nav = (n) => view === 'mes' ? (() => { const x = parseD(d); x.setMonth(x.getMonth() + n, 1); return ymd(x); })() : addDays(d, view === 'semana' ? 7 * n : n);
  const title = view === 'mes' ? MES[parseD(d).getMonth()] + ' ' + parseD(d).getFullYear() : view === 'semana' ? (() => { const s = weekStart(d); return fmtD(s) + ' – ' + fmtD(addDays(s, 6)); })() : fmtDL(d);
  const bar = `<div class="agbar"><button class="iconbtn" data-go="#/agenda?v=${view}&d=${nav(-1)}" aria-label="Anterior">${ic('back')}</button><div class="ttl">${title}</div><button class="iconbtn" data-go="#/agenda?v=${view}&d=${nav(1)}" aria-label="Próximo">${ic('chev')}</button>
    <button class="btn sm" data-go="#/agenda?v=${view}&d=${today()}">Hoje</button><div class="seg">${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, t]) => `<button class="${view === k ? 'on' : ''}" data-go="#/agenda?v=${k}&d=${d}">${t}</button>`).join('')}</div>
    <button class="btn sm" data-act="newBlock" data-d="${d}">${ic('lock')} Bloquear</button></div>`;
  let body = '';
  if (view === 'dia') body = dayStrip(d) + dayTimeline(d);
  else if (view === 'semana') body = weekView(d);
  else body = monthView(d);
  return shell(topbar('Agenda') + bar + body);
}
function weekStart(d) { const x = parseD(d); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return ymd(x); }
function dayStrip(d) {
  const t = today(); let h = '<div class="daystrip">';
  for (let i = -3; i <= 14; i++) { const x = addDays(d, i); const has = L('appts').some(a => a.date === x && isActive(a) && a.kind !== 'block'); h += `<button class="${x === d ? 'on' : ''} ${x === t ? 'today' : ''}" data-go="#/agenda?v=dia&d=${x}"><small>${WD[parseD(x).getDay()]}</small><b>${parseD(x).getDate()}</b>${has ? '<i></i>' : ''}</button>`; }
  return h + '</div>';
}
function dayTimeline(d) {
  const PX = 1.3; const aps = dayAppts(d); const oh = openHours(d);
  let s = oh ? toMin(oh[0]) : 8 * 60, e = oh ? toMin(oh[1]) : 18 * 60;
  for (const a of aps) { s = Math.min(s, toMin(a.start)); e = Math.max(e, toMin(a.start) + Number(a.dur)); }
  s = Math.floor(s / 60) * 60; e = Math.ceil(e / 60) * 60; const H = (e - s) * PX + 20; const y = m => (m - s) * PX + 10;
  let h = `<div class="timeline" style="height:${H}px">`;
  if (!oh) h += `<div class="closed" style="top:0;height:${H}px"></div>`;
  else { if (toMin(oh[0]) > s) h += `<div class="closed" style="top:${y(s)}px;height:${(toMin(oh[0]) - s) * PX}px"></div>`; if (toMin(oh[1]) < e) h += `<div class="closed" style="top:${y(toMin(oh[1]))}px;height:${(e - toMin(oh[1])) * PX}px"></div>`; if (S.cfg.lunch && S.cfg.lunch[0]) h += `<div class="closed" style="top:${y(toMin(S.cfg.lunch[0]))}px;height:${(toMin(S.cfg.lunch[1]) - toMin(S.cfg.lunch[0])) * PX}px"></div>`; }
  for (let m = s; m <= e; m += 60) h += `<div class="hr" style="top:${y(m)}px"><span>${toHM(m)}</span></div>`;
  const step = Number(S.cfg.step || 30);
  for (let m = s; m < e; m += step) h += `<div class="slot" style="top:${y(m)}px;height:${step * PX - 2}px" data-act="newAppt" data-d="${d}" data-t="${toHM(m)}" title="Agendar ${toHM(m)}"></div>`;
  // colunas para sobreposição
  const cols = []; const placed = aps.map(a => { const st = toMin(a.start), en = st + Number(a.dur || 30); let c = 0; while (cols[c] && cols[c] > st) c++; cols[c] = en; return { a, st, en, c }; });
  const maxc = Math.max(1, cols.length);
  for (const { a, st, en, c } of placed) {
    const cl = byId('clients', a.clientId); const w = maxc > 1 ? `left:calc(58px + (100% - 66px) * ${c / maxc});right:auto;width:calc((100% - 66px) / ${maxc} - 4px);` : '';
    h += `<div class="ev ${a.kind === 'block' ? 'block' : ''} st-${a.status}" style="--c:${apptColor(a)};top:${y(st)}px;height:${Math.max(26, (en - st) * PX - 3)}px;${w}" data-act="openAppt" data-id="${a.id}"><b>${a.kind === 'block' ? '🔒 ' + esc(apptTitle(a)) : esc((cl && cl.name) || a.clientName || 'Cliente')}</b><span class="tm">${a.start}–${apptEnd(a)}${a.kind === 'block' ? '' : ' · ' + esc(apptTitle(a))}</span></div>`;
  }
  if (d === today()) { const nm = toMin(nowHM()); if (nm >= s && nm <= e) h += `<div class="nowline" style="top:${y(nm)}px"></div>`; }
  h += '</div>';
  const act = aps.filter(a => a.kind !== 'block' && isActive(a));
  h += `<p class="small muted center" style="margin-top:10px">${act.length} atendimento(s) · previsto ${money(act.filter(a => a.status !== 'faltou').reduce((s, a) => s + apptTotal(a), 0))}${oh ? ` · horário ${oh[0]}–${oh[1]}` : ' · fechado neste dia'} · toque num horário vazio para agendar</p>`;
  return h;
}
function weekView(d) {
  const s = weekStart(d), t = today(); let h = '<div class="week">';
  for (let i = 0; i < 7; i++) {
    const x = addDays(s, i); const aps = dayAppts(x);
    h += `<div class="col ${x === t ? 'today' : ''}"><h4 data-go="#/agenda?v=dia&d=${x}">${WD[parseD(x).getDay()]} ${fmtD(x)} ${openHours(x) ? '' : '<span class="faint small">· fechado</span>'}</h4>${aps.map(a => { const c = byId('clients', a.clientId); return `<div class="mini" style="--c:${apptColor(a)}${a.status === 'cancelado' || a.status === 'faltou' ? ';opacity:.5' : ''}" data-act="openAppt" data-id="${a.id}"><b>${a.start} ${a.kind === 'block' ? '🔒 ' + esc(apptTitle(a)) : esc(firstName((c && c.name) || a.clientName))}</b>${a.kind === 'block' ? '' : esc(apptTitle(a))}</div>`; }).join('') || `<div class="faint small" style="cursor:pointer" data-act="newAppt" data-d="${x}">+ agendar</div>`}</div>`;
  }
  return h + '</div>';
}
function monthView(d) {
  const x = parseD(d); const first = new Date(x.getFullYear(), x.getMonth(), 1); const start = addDays(ymd(first), -((first.getDay() + 6) % 7)); const t = today();
  let h = '<div class="card" style="padding:10px"><div class="month">' + ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(w => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < 42; i++) { const dd = addDays(start, i); const aps = L('appts').filter(a => a.date === dd && isActive(a) && a.kind !== 'block'); const out = parseD(dd).getMonth() !== x.getMonth(); if (i >= 35 && out) break; h += `<button class="${out ? 'out' : ''} ${dd === t ? 'today' : ''} ${dd === d ? 'on' : ''}" data-go="#/agenda?v=dia&d=${dd}">${parseD(dd).getDate()}${aps.length ? `<span class="dots">${aps.slice(0, 4).map(a => `<i style="background:${apptColor(a)}"></i>`).join('')}</span><span class="cnt">${aps.length}</span>` : ''}</button>`; }
  h += '</div></div>';
  const [mf, mt] = monthRange(d.slice(0, 7)); const aps = L('appts').filter(a => a.date >= mf && a.date <= mt && isActive(a) && a.kind !== 'block');
  h += `<p class="small muted center" style="margin-top:10px">${aps.length} atendimento(s) no mês · previsto ${money(aps.filter(a => a.status !== 'faltou').reduce((s, a) => s + apptTotal(a), 0))}</p>`;
  return h;
}

/* ---------- CLIENTES ---------- */
const CFILTERS = [['todas', 'Todas'], ['vip', 'VIP ⭐'], ['aniver', 'Aniversário no mês'], ['manut', 'Manutenção'], ['sumidas', 'Sumidas'], ['debito', 'Com débito'], ['ocorr', 'Ocorrência pendente'], ['novas', 'Novas (30 dias)']];
function filteredClients() {
  const f = V.q.f || V.clientFilter, qs = norm(V.clientSearch); const t = today(); const mm = t.slice(5, 7);
  let cs = L('clients');
  if (f === 'vip') cs = cs.filter(c => c.vip);
  if (f === 'aniver') cs = cs.filter(c => (birthdayMD(c) || '').slice(0, 2) === mm).sort((a, b) => birthdayMD(a).localeCompare(birthdayMD(b)));
  if (f === 'manut') { const ids = new Set(maintenanceDue().map(c => c.id)); cs = cs.filter(c => ids.has(c.id)); }
  if (f === 'sumidas') { const ids = new Set(missingClients().map(c => c.id)); cs = cs.filter(c => ids.has(c.id)); }
  if (f === 'debito') cs = cs.filter(c => clientStats(c.id).debt > 0);
  if (f === 'ocorr') { const ids = new Set(L('issues').filter(i => i.status !== 'resolvido').map(i => i.clientId)); cs = cs.filter(c => ids.has(c.id)); }
  if (f === 'novas') cs = cs.filter(c => c.createdAt && diffDays(c.createdAt, t) <= 30);
  if (qs) cs = cs.filter(c => norm(c.name).includes(qs) || digits(c.phone).includes(digits(qs) || '@@') || norm(c.insta).includes(qs));
  if (f !== 'aniver') cs.sort((a, b) => norm(a.name).localeCompare(norm(b.name)));
  return cs;
}
function vClientes() {
  const f = V.q.f || V.clientFilter; const cs = filteredClients();
  const items = cs.map(c => { const st = clientStats(c.id); const nx = nextAppt(c.id); return `<a class="li" href="#/cliente/${c.id}"><div class="av">${initials(c.name)}</div><div class="grow"><div class="t">${esc(c.name)} ${c.vip ? '⭐' : ''}</div><div class="sub">${nx ? `Próximo: ${fmtD(nx.date)} ${nx.start}` : st.last ? `Última visita ${fmtD(st.last)}` : (c.phone ? fmtPhone(c.phone) : 'Sem atendimentos')}${f === 'aniver' && c.birth ? ' · 🎂 ' + birthdayMD(c).split('-').reverse().join('/') : ''}</div></div><div class="right"><div class="small" style="font-weight:650">${money(st.spent)}</div><div class="tiny faint">${st.visits} visita(s)</div></div></a>`; }).join('');
  const seg = ['aniver', 'manut', 'sumidas'].includes(f) && cs.length ? `<button class="btn sm wa" data-act="bulkMsg" data-seg="${f}">${ic('wa')} Mandar mensagem para ${cs.length}</button>` : '';
  return shell(topbar('Clientes', { right: `<button class="btn sm rose" data-act="newClient">${ic('userplus')} Nova</button>` }) +
    `<div class="search">${ic('search')}<input class="input" type="search" placeholder="Buscar por nome, telefone ou @" value="${esc(V.clientSearch)}" data-live="csearch" autocomplete="off"></div>
    <div class="chips">${CFILTERS.map(([k, t]) => `<button class="chip ${f === k ? 'on' : ''}" data-go="#/clientes?f=${k}">${t}</button>`).join('')}</div>
    <div class="row between" style="margin:6px 4px 10px"><span class="small muted">${cs.length} cliente(s)</span>${seg}</div>
    <div class="list" id="clist">${items || emptyBox('users', L('clients').length ? 'Nenhuma cliente neste filtro.' : 'Cadastre sua primeira cliente.', `<button class="btn sm rose" data-act="newClient">${ic('userplus')} Nova cliente</button>`)}</div>`, { fab: true });
}
function vCliente() {
  const c = byId('clients', V.parts[1]); if (!c) return shell(topbar('Cliente', { back: true }) + emptyBox('users', 'Cliente não encontrada.'));
  const st = clientStats(c.id); const tab = V.q.t || 'historico'; const nx = nextAppt(c.id); const lo = loyaltyCount(c.id);
  const head = `<div class="card"><div class="row"><div class="av lg">${initials(c.name)}</div><div class="grow"><div style="font-size:21px;font-weight:750">${esc(c.name)} ${c.vip ? '⭐' : ''}</div><div class="muted small">${c.phone ? fmtPhone(c.phone) : 'sem telefone'}${c.insta ? ' · @' + esc(c.insta.replace('@', '')) : ''}${c.birth ? ' · 🎂 ' + birthdayMD(c).split('-').reverse().join('/') : ''}</div>${(c.tags || []).length ? `<div class="row wrap" style="gap:5px;margin-top:5px">${c.tags.map(t => `<span class="pill rose">${esc(t)}</span>`).join('')}</div>` : ''}</div></div>
    <div class="btnrow" style="margin-top:12px">${c.phone ? `<button class="btn sm wa" data-act="waClient" data-id="${c.id}">${ic('wa')} WhatsApp</button><a class="btn sm" href="tel:${digits(c.phone)}">${ic('phone')} Ligar</a>` : ''}${c.insta ? `<a class="btn sm" target="_blank" href="https://instagram.com/${esc(c.insta.replace('@', ''))}">${ic('insta')}</a>` : ''}<button class="btn sm rose" data-act="newAppt" data-client="${c.id}">${ic('plus')} Agendar</button>${lastDone(c.id) ? `<button class="btn sm" data-act="repeatLast" data-client="${c.id}">${ic('repeat')} Repetir último</button>` : ''}<button class="btn sm" data-act="editClient" data-id="${c.id}">${ic('edit')} Editar</button></div>
    <div class="row wrap" style="gap:6px;margin-top:10px">${anamStatus(c)}${avgRating(c.id) ? `<span class="pill">★ ${avgRating(c.id).toFixed(1)}</span>` : ''}${L('issues').filter(i => i.clientId === c.id).length ? `<span class="pill">${L('issues').filter(i => i.clientId === c.id).length} ocorrência(s)</span>` : ''}${(() => { const n = clientAppts(c.id).filter(a => a.tech && a.tech.late >= 10).length; return n ? `<span class="pill">${n} atraso(s)</span>` : ''; })()}</div>
    ${c.talk ? `<div class="small" style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--roseSoft)">💬 <b>Para lembrar na conversa:</b> ${esc(c.talk)}</div>` : ''}
    ${(() => { const l = lastDone(c.id); return l && l.tech && techLine(l.tech) ? `<div class="small muted" style="margin-top:8px">🎨 Última: ${esc(techLine(l.tech))} (${fmtD(l.date)})</div>` : ''; })()}</div>`;
  const stats = `<div class="grid g4"><div class="card kpi"><div class="l">Visitas</div><div class="v">${st.visits}</div><div class="s">desde ${st.first ? fmtDY(st.first) : '—'}</div></div><div class="card kpi"><div class="l">Total gasto</div><div class="v">${money(st.spent)}</div></div><div class="card kpi"><div class="l">Ticket médio</div><div class="v">${money(st.avg)}</div></div><div class="card kpi"><div class="l">Faltas</div><div class="v" style="${st.noshow ? 'color:var(--bad)' : ''}">${st.noshow}</div>${st.debt ? `<div class="s" style="color:var(--bad)">deve ${money(st.debt)}</div>` : ''}</div></div>`;
  const loy = lo ? `<div class="card"><h3>${ic('gift')} Cartão fidelidade <span class="small muted" style="margin-left:auto;font-weight:500">a cada ${lo.every}: ${esc(S.cfg.loyalty.reward)}</span></h3><div class="loyal">${[...Array(lo.every)].map((_, i) => `<i class="${i < Math.min(lo.done, lo.every) ? 'f' : ''}">${i + 1}</i>`).join('')}</div>${lo.done >= lo.every ? `<div class="okbox" style="margin:10px 0 0">🎉 Ganhou ${esc(S.cfg.loyalty.reward)}! Use ao concluir o próximo atendimento.</div>` : `<div class="small muted" style="margin-top:8px">Faltam ${lo.every - lo.done} atendimento(s) para o prêmio.</div>`}</div>` : '';
  const nxc = nx ? `<div class="card row"><span class="av">${ic('cal')}</span><div class="grow"><b>Próximo: ${fmtDL(nx.date)} às ${nx.start}</b><div class="small muted">${esc(apptTitle(nx))}</div></div><button class="btn sm" data-act="openAppt" data-id="${nx.id}">Abrir</button></div>` : '';
  const nPh = L('photos').filter(p => p.clientId === c.id && !p.issueId).length; const nIs = L('issues').filter(i => i.clientId === c.id).length; const nIsP = L('issues').filter(i => i.clientId === c.id && i.status !== 'resolvido').length;
  const tabs = [['historico', 'Histórico'], ['fotos', 'Unhas feitas' + (nPh ? ' · ' + nPh : '')], ['ocorrencias', (nIsP ? '⚠️ ' : '') + 'Ocorrências' + (nIs ? ' · ' + nIs : '')], ['anamnese', 'Anamnese'], ['pacotes', 'Pacotes'], ['notas', 'Preferências']];
  let body = '';
  if (tab === 'historico') { const as = clientAppts(c.id); body = as.length ? `<div class="list">${as.map(histItem).join('')}</div>` : emptyBox('cal', 'Nenhum atendimento ainda.'); }
  if (tab === 'fotos') body = nailPhotosView(c);
  if (tab === 'ocorrencias') body = issuesView(c);
  if (tab === 'anamnese') body = anamView(c);
  if (tab === 'pacotes') { const ps = L('cpkgs').filter(p => p.clientId === c.id); body = `<div class="btnrow" style="margin-bottom:10px"><button class="btn sm rose" data-act="sellPkg" data-client="${c.id}">${ic('gift')} Vender pacote</button></div>` + (ps.length ? `<div class="list">${ps.map(p => `<div class="li"><div class="grow"><div class="t">${esc(p.name)}</div><div class="sub">${p.used}/${p.total} sessões usadas · comprado ${fmtD(p.boughtAt)}${p.expires ? ' · vence ' + fmtD(p.expires) : ''}</div></div><span class="pill ${p.used >= p.total ? '' : 'ok'}">${p.total - p.used} restante(s)</span></div>`).join('')}</div>` : emptyBox('gift', 'Nenhum pacote.')); }
  if (tab === 'notas') body = `<div class="card"><dl class="kv"><dt>Como conheceu</dt><dd>${esc(c.origin || '—')}</dd><dt>E-mail</dt><dd>${esc(c.email || '—')}</dd><dt>Cadastrada em</dt><dd>${c.createdAt ? fmtDY(c.createdAt) : '—'}</dd></dl>${c.prefs ? `<div class="section-t" style="margin-top:14px">Preferências</div><div style="white-space:pre-wrap">${esc(c.prefs)}</div>` : ''}${c.notes ? `<div class="section-t">Observações</div><div style="white-space:pre-wrap">${esc(c.notes)}</div>` : ''}${!c.prefs && !c.notes ? '<p class="muted small">Sem preferências anotadas. Toque em Editar para anotar formato, comprimento, cores favoritas…</p>' : ''}</div>
    ${st.debt ? `<div class="card" style="margin-top:12px"><h3>${ic('alert')} Débitos</h3>${clientAppts(c.id).filter(a => a.fee && !a.feePaid).map(a => `<div class="row between" style="padding:6px 0"><span>Multa de ${fmtD(a.date)} — ${money(a.fee)}</span><button class="btn sm" data-act="payFee" data-id="${a.id}">Recebi</button></div>`).join('')}</div>` : ''}`;
  return shell(topbar('', { back: true }) + `<div class="cols"><div class="stack">${head}${nxc}${stats}</div><div class="stack">${loy}<div class="tabbar2">${tabs.map(([k, t]) => `<button class="chip ${tab === k ? 'on' : ''}" data-go="#/cliente/${c.id}?t=${k}">${t}</button>`).join('')}</div>${body}</div></div>`);
}
function histItem(a) {
  if (a.status !== 'concluido') return apptLi(a, { showDate: true });
  const ph = L('photos').filter(p => p.apptId === a.id && !p.issueId).slice(0, 4); const iss = L('issues').filter(i => i.apptId === a.id);
  return `<div style="border-bottom:1px solid var(--line)">${apptLi(a, { showDate: true })}<div style="padding:0 14px 12px 84px;margin-top:-6px">
    ${a.tech && techLine(a.tech) ? `<div class="small">🎨 ${esc(techLine(a.tech))}</div>` : ''}
    ${a.rating ? `<div class="small" style="color:var(--warn)">${'★'.repeat(a.rating)}</div>` : ''}${a.tech && a.tech.late ? `<div class="small faint">chegou ${a.tech.late} min atrasada</div>` : ''}
    ${ph.length ? `<div class="row" style="gap:6px;margin-top:6px">${ph.map(p => `<button class="ph" data-act="viewPhoto" data-id="${p.id}" style="width:56px;height:56px;border-radius:10px;overflow:hidden;border:0;padding:0"><img data-ph="${p.id}" src="${photoSrc(p)}" alt="" style="width:100%;height:100%;object-fit:cover"></button>`).join('')}</div>` : ''}
    ${iss.length ? `<div class="pill warn" style="margin-top:6px">${ic('alert')} ${iss.map(i => esc(i.type) + (issueDays(i) != null ? ' em ' + issueDays(i) + 'd' : '')).join(', ')}</div>` : ''}</div></div>`;
}
function anamStatus(c) { if (!c.anam || !c.anam.date) return '<span class="pill warn">sem anamnese</span>'; if (diffDays(c.anam.date, today()) > 180) return '<span class="pill warn">atualizar anamnese</span>'; return hasAnamAlert(c) ? `<span class="pill warn">${ic('alert')} anamnese com alerta</span>` : ''; }
function photoGrid(ph) { return `<div class="photos">${ph.map(p => `<button class="ph" data-act="viewPhoto" data-id="${p.id}"><img data-ph="${p.id}" src="${photoSrc(p)}" alt="" loading="lazy">${p.stage === 'antes' ? '<span class="st">antes</span>' : p.portfolio ? '<span class="st">★</span>' : ''}</button>`).join('')}</div>`; }
function nailPhotosView(c) {
  const ph = L('photos').filter(p => p.clientId === c.id && !p.issueId);
  const groups = {}; ph.forEach(p => { const k = p.date + '|' + (p.apptId || ''); (groups[k] = groups[k] || []).push(p); });
  const keys = Object.keys(groups).sort((a, b) => b.localeCompare(a));
  return `<button class="btn rose block" data-act="addNailPhotos" data-client="${c.id}" style="margin-bottom:12px">${ic('image')} Adicionar foto da unha feita</button>` +
    (keys.length ? `<div class="stack">${keys.map(k => { const [d, aid] = k.split('|'); const a = aid ? byId('appts', aid) : null; const cap = groups[k].map(p => p.caption).filter(Boolean)[0];
      return `<div class="card"><div class="row between" style="margin-bottom:8px"><div><b class="cap" style="display:block">${fmtDL(d)}</b><span class="small muted">${a ? esc(apptTitle(a)) : 'Sem atendimento vinculado'}${cap ? ' · ' + esc(cap) : ''}</span></div><span class="pill">${groups[k].length} foto(s)</span></div>${photoGrid(groups[k])}</div>`; }).join('')}</div>`
    : emptyBox('image', 'Nenhuma foto ainda. Guarde aqui como ficou cada unha — ajuda a repetir o trabalho na manutenção e comparar se algo acontecer.'));
}
function issuesView(c) {
  const is = L('issues').filter(i => i.clientId === c.id).sort((a, b) => b.date.localeCompare(a.date));
  return `<button class="btn rose block" data-act="editIssue" data-client="${c.id}" style="margin-bottom:6px">${ic('alert')} Registrar ocorrência</button><p class="small muted" style="margin:0 2px 12px">Unha descolou, quebrou ou deu reação depois do atendimento? Registre com foto: o app calcula quantos dias se passaram e se está na garantia de ${S.cfg.warrantyDays} dia(s).</p>` +
    (is.length ? `<div class="stack">${is.map(i => { const a = i.apptId ? byId('appts', i.apptId) : null; const d = issueDays(i); const st = ISSUE_ST[i.status] || ISSUE_ST.pendente; const ph = L('photos').filter(p => p.issueId === i.id);
      return `<div class="card" style="${i.status !== 'resolvido' ? 'border-color:var(--warn)' : ''}"><div class="row wrap" style="gap:6px;margin-bottom:8px"><b style="font-size:16.5px;margin-right:auto">${esc(i.type)}</b><span class="pill ${st[1]}">${st[0]}</span></div>
        <div class="row wrap" style="gap:6px;margin-bottom:8px">${d != null ? `<span class="pill rose">${ic('clock')} ${d} dia(s) após o atendimento</span>` : ''}${d != null ? (issueWarranty(i) ? '<span class="pill ok">dentro da garantia</span>' : '<span class="pill">fora da garantia</span>') : ''}</div>
        <dl class="kv"><dt>Percebido em</dt><dd>${fmtDY(i.date)}</dd>${a ? `<dt>Atendimento</dt><dd>${fmtDY(a.date)} · ${esc(apptTitle(a))}</dd>` : ''}${i.nail ? `<dt>Unha(s)</dt><dd>${esc(i.nail)}</dd>` : ''}</dl>
        ${i.desc ? `<div class="small" style="margin-top:8px;white-space:pre-wrap">${esc(i.desc)}</div>` : ''}
        ${ph.length ? `<div style="margin-top:10px">${photoGrid(ph)}</div>` : ''}
        ${i.resolution ? `<div class="okbox small" style="margin:10px 0 0;font-weight:500">✔ ${esc(i.resolution)}</div>` : ''}
        <div class="btnrow" style="margin-top:12px"><button class="btn sm" data-act="editIssue" data-id="${i.id}">${ic('edit')} Editar / fotos</button>${i.status !== 'resolvido' ? `<button class="btn sm" data-act="issueRepair" data-id="${i.id}">${ic('cal')} Agendar reparo</button><button class="btn sm" data-act="issueResolve" data-id="${i.id}">${ic('check')} Resolvido</button>` : ''}${c.phone ? `<button class="btn sm wa" data-act="waRaw" data-phone="${esc(c.phone)}" data-text="${esc('Oi, ' + firstName(c.name) + '! 💅 Vi a foto da sua unha (' + i.type.toLowerCase() + '). ' + (issueWarranty(i) ? 'Está dentro da garantia, então o reparo é por minha conta. ' : '') + 'Qual dia fica bom para você passar aqui?')}">${ic('wa')}</button>` : ''}</div></div>`; }).join('')}</div>`
    : emptyBox('check', 'Nenhuma ocorrência registrada. 💅'));
}
function anamView(c) {
  const a = c.anam; if (!a || !a.date) return `<div class="card center"><p>${ic('clip')}</p><p class="muted">Ficha de anamnese ainda não preenchida.</p><button class="btn rose" data-act="anamnese" data-id="${c.id}">${ic('clip')} Preencher ficha</button></div>`;
  return `<div class="card printable"><h3>${ic('clip')} Ficha de anamnese <span class="small muted" style="margin-left:auto;font-weight:500">${fmtDY(a.date)}</span></h3>
    ${ANAM_Q.map(([k, q]) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid var(--line);gap:14px"><span class="small">${q}</span><span class="pill ${a[k] === 'sim' ? 'warn' : 'ok'}">${a[k] === 'sim' ? 'Sim' : 'Não'}</span></div>`).join('')}
    ${a.details ? `<div class="section-t">Detalhes</div><div style="white-space:pre-wrap">${esc(a.details)}</div>` : ''}
    ${a.sig ? `<div class="section-t">Assinatura</div><img src="${a.sig}" alt="assinatura" style="max-width:100%;height:90px;background:#fff;border-radius:8px">` : ''}
    <div class="btnrow" style="margin-top:12px"><button class="btn sm" data-act="anamnese" data-id="${c.id}">${ic('edit')} Atualizar</button><button class="btn sm" data-act="print">${ic('receipt')} Imprimir / PDF</button></div></div>`;
}

/* ---------- CAIXA ---------- */
function vCaixa() {
  const ym = V.q.m || today().slice(0, 7); const tab = V.q.t || 'resumo'; const [from, to] = monthRange(ym); const f = finance(from, to);
  const [y, m] = ym.split('-').map(Number); const prev = ymd(new Date(y, m - 2, 1)).slice(0, 7), next = ymd(new Date(y, m, 1)).slice(0, 7);
  const done = L('appts').filter(a => a.date >= from && a.date <= to && a.status === 'concluido');
  const goal = Number(S.cfg.goalRev || 0), goalC = Number(S.cfg.goalCount || 0);
  const bar = `<div class="agbar"><button class="iconbtn" data-go="#/caixa?m=${prev}&t=${tab}">${ic('back')}</button><div class="ttl">${MES[m - 1]} ${y}</div><button class="iconbtn" data-go="#/caixa?m=${next}&t=${tab}">${ic('chev')}</button>
    <button class="btn sm" data-act="newTx" data-type="in">${ic('plus')} Entrada</button><button class="btn sm" data-act="newTx" data-type="out">${ic('plus')} Despesa</button></div>
    <div class="chips">${[['resumo', 'Resumo'], ['entradas', 'Entradas'], ['saidas', 'Despesas'], ['receber', 'A receber']].map(([k, t]) => `<button class="chip ${tab === k ? 'on' : ''}" data-go="#/caixa?m=${ym}&t=${k}">${t}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'resumo') {
    const months = [...Array(6)].map((_, i) => { const d = ymd(new Date(y, m - 6 + i, 1)).slice(0, 7); const [a, b] = monthRange(d); const ff = finance(a, b); return { label: MES[Number(d.slice(5)) - 1].slice(0, 3), a: ff.tin, b: ff.tout }; });
    const byMethod = {}; f.ins.forEach(x => byMethod[x.method || 'outro'] = (byMethod[x.method || 'outro'] || 0) + x.amount);
    const byCat = {}; f.outs.forEach(x => byCat[x.cat || 'Outros'] = (byCat[x.cat || 'Outros'] || 0) + x.amount);
    body = `<div class="grid g4"><div class="card kpi"><div class="l">Entradas</div><div class="v" style="color:var(--ok)">${money(f.tin)}</div></div><div class="card kpi"><div class="l">Despesas</div><div class="v" style="color:var(--bad)">${money(f.tout)}</div></div><div class="card kpi"><div class="l">Lucro</div><div class="v">${money(f.tin - f.tout)}</div><div class="s">${f.tin ? Math.round((f.tin - f.tout) / f.tin * 100) + '% de margem' : ''}</div></div><div class="card kpi"><div class="l">Atendimentos</div><div class="v">${done.length}</div><div class="s">ticket médio ${money(done.length ? done.reduce((s, a) => s + paidAmount(a), 0) / done.length : 0)}</div></div></div>
      <div class="card" style="margin-top:12px"><h3>${ic('star')} Metas do mês <button class="more" data-act="editGoals">Editar</button></h3>${goal || goalC ? `${goal ? `<div class="row between small"><span>Faturamento: <b>${money(f.tin)}</b> de ${money(goal)}</span><b>${Math.round(f.tin / goal * 100)}%</b></div><div class="bar" style="margin:6px 0 12px"><i style="width:${Math.min(100, f.tin / goal * 100)}%"></i></div>` : ''}${goalC ? `<div class="row between small"><span>Atendimentos: <b>${done.length}</b> de ${goalC}</span><b>${Math.round(done.length / goalC * 100)}%</b></div><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, done.length / goalC * 100)}%"></i></div>` : ''}${goal && f.tin < goal && ym === today().slice(0, 7) ? `<p class="small muted" style="margin:10px 0 0">Faltam ${money(goal - f.tin)} — cerca de ${Math.ceil((goal - f.tin) / Math.max(1, avgTicket()))} atendimento(s) no seu ticket médio.</p>` : ''}` : `<p class="muted small" style="margin:0">Defina uma meta de faturamento e de atendimentos para acompanhar o progresso.</p>`}</div>
      <div class="cols" style="margin-top:12px"><div class="card"><h3>${ic('chart')} Últimos 6 meses</h3>${barChart(months)}<div class="row small" style="gap:14px;margin-top:6px"><span class="row" style="gap:5px"><i class="dot" style="background:#c98f80"></i>Entradas</span><span class="row" style="gap:5px"><i class="dot" style="background:var(--ink3)"></i>Despesas</span></div></div>
      <div class="stack"><div class="card"><h3>${ic('wallet')} Por forma de pagamento</h3>${hbars(Object.entries(byMethod).map(([k, v]) => [PAY[k] || k, v]))}</div><div class="card"><h3>${ic('receipt')} Despesas por categoria</h3>${hbars(Object.entries(byCat))}</div></div></div>`;
  }
  if (tab === 'entradas') body = f.ins.length ? `<div class="list">${f.ins.map(x => txLi(x, 'in')).join('')}</div>` : emptyBox('wallet', 'Nenhuma entrada neste mês. As entradas aparecem quando você conclui um atendimento.');
  if (tab === 'saidas') body = f.outs.length ? `<div class="list">${f.outs.map(x => txLi(x, 'out')).join('')}</div>` : emptyBox('receipt', 'Nenhuma despesa neste mês.', `<button class="btn sm" data-act="newTx" data-type="out">${ic('plus')} Lançar despesa</button>`);
  if (tab === 'receber') {
    const dep = L('appts').filter(a => a.deposit && !a.depositPaid && ['agendado', 'confirmado'].includes(a.status)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const fees = L('appts').filter(a => a.fee && !a.feePaid);
    const pk = L('cpkgs').filter(p => !p.paid);
    body = `<div class="section-t">Sinais pendentes</div>${dep.length ? `<div class="list">${dep.map(a => { const c = byId('clients', a.clientId); return `<div class="li"><div class="grow"><div class="t">${esc((c && c.name) || a.clientName)}</div><div class="sub">${fmtD(a.date)} ${a.start} · ${esc(apptTitle(a))}</div></div><b>${money(a.deposit)}</b><button class="btn sm wa" data-act="waAppt" data-id="${a.id}" data-tpl="deposit">${ic('pix')}</button><button class="btn sm" data-act="payDeposit" data-id="${a.id}">Recebi</button></div>`; }).join('')}</div>` : '<p class="small muted">Nenhum.</p>'}
      <div class="section-t">Multas por falta</div>${fees.length ? `<div class="list">${fees.map(a => { const c = byId('clients', a.clientId); return `<div class="li"><div class="grow"><div class="t">${esc((c && c.name) || a.clientName)}</div><div class="sub">Falta em ${fmtD(a.date)}</div></div><b>${money(a.fee)}</b><button class="btn sm" data-act="payFee" data-id="${a.id}">Recebi</button></div>`; }).join('')}</div>` : '<p class="small muted">Nenhuma.</p>'}
      <div class="section-t">Pacotes não pagos</div>${pk.length ? `<div class="list">${pk.map(p => { const c = byId('clients', p.clientId); return `<div class="li"><div class="grow"><div class="t">${esc((c && c.name) || '')}</div><div class="sub">${esc(p.name)}</div></div><b>${money(p.price)}</b><button class="btn sm" data-act="payPkg" data-id="${p.id}">Recebi</button></div>`; }).join('')}</div>` : '<p class="small muted">Nenhum.</p>'}`;
  }
  return shell(topbar('Caixa') + bar + body);
}
function avgTicket() { const d = L('appts').filter(a => a.status === 'concluido'); return d.length ? d.reduce((s, a) => s + paidAmount(a), 0) / d.length : 100; }
function txLi(x, type) {
  const act = x.src === 'tx' ? `data-act="editTx" data-id="${x.ref}"` : x.src === 'appt' ? `data-act="openAppt" data-id="${x.ref}"` : x.src === 'rec' ? `data-act="editTx" data-id="${x.ref}"` : '';
  return `<button class="li" ${act}><div class="timechip"><small>${fmtD(x.date)}</small></div><div class="grow"><div class="t" style="font-weight:600">${esc(x.desc)}</div><div class="sub">${type === 'out' ? esc(x.cat || '') + (x.fixed ? ' · fixa' : ' · variável') : (PAY[x.method] || '')}</div></div><b style="color:${type === 'in' ? 'var(--ok)' : 'var(--bad)'}">${type === 'in' ? '+' : '−'}${money(x.amount)}</b></button>`;
}
function barChart(data) {
  const W = 320, H = 150, max = Math.max(1, ...data.map(d => Math.max(d.a, d.b))); const bw = W / data.length;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H + 20}">`;
  data.forEach((d, i) => { const x = i * bw; const ha = d.a / max * H, hb = d.b / max * H; s += `<rect x="${x + bw * .18}" y="${H - ha}" width="${bw * .3}" height="${ha}" rx="3" fill="#c98f80"><title>${money(d.a)}</title></rect><rect x="${x + bw * .52}" y="${H - hb}" width="${bw * .3}" height="${hb}" rx="3" fill="currentColor" opacity=".3"><title>${money(d.b)}</title></rect><text x="${x + bw / 2}" y="${H + 15}" text-anchor="middle">${d.label}</text>`; });
  return s + '</svg>';
}
function hbars(entries, fmt = money) { entries = entries.filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]); if (!entries.length) return '<p class="small muted" style="margin:0">Sem dados.</p>'; const max = entries[0][1]; return entries.map(([n, v]) => `<div class="hbar"><span class="n">${esc(n)}</span><span class="b"><i style="width:${v / max * 100}%"></i></span><span class="val">${fmt(v)}</span></div>`).join(''); }

/* ---------- MAIS ---------- */
function vMais() {
  const n = SYNC.requests.length;
  const it = (href, icon, t, sub, badge) => `<a class="li" href="${href}"><span class="ic">${ic(icon)}</span><div class="grow"><div class="t">${t}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${badge ? `<span class="pill bad">${badge}</span>` : ''}<span class="chev">›</span></a>`;
  return shell(topbar('Mais') + `<div class="menu">
    <div class="section-t">Agendamento online</div><div class="list">${it('#/pedidos', 'inbox', 'Pedidos online', 'Horários pedidos pelas clientes no seu link', n || '')}${it('#/link', 'link', 'Meu link de agendamento', 'Para a bio do Instagram e WhatsApp')}${it('#/lembretes', 'bell', 'Lembretes e confirmações', 'Envie pelo WhatsApp em 1 toque')}${it('#/espera', 'hourglass', 'Lista de espera', L('wait').length + ' pessoa(s)')}</div>
    <div class="section-t">Estúdio</div><div class="list">${it('#/servicos', 'nail', 'Serviços e preços', L('services').filter(s => !s.hidden).length + ' serviço(s) · calculadora de preço')}${it('#/pacotes', 'gift', 'Pacotes e fidelidade', 'Cartão fidelidade e pacotes pré-pagos')}${it('#/estoque', 'box', 'Estoque de materiais', L('products').length + ' produto(s)')}${it('#/portfolio', 'image', 'Portfólio', L('photos').filter(p => p.portfolio).length + ' foto(s)')}${it('#/equipe', 'team', 'Equipe e comissões', L('staff').length ? L('staff').length + ' profissional(is)' : 'Opcional — para quando tiver ajudantes')}</div>
    <div class="section-t">Gestão</div><div class="list">${it('#/mensagens', 'msg', 'Mensagens prontas e campanhas', 'Modelos de WhatsApp editáveis')}${it('#/relatorios', 'chart', 'Relatórios', 'Serviços, clientes, horários, faltas')}${it('#/caixa', 'wallet', 'Caixa e metas', '')}</div>
    <div class="section-t">App</div><div class="list">${it('#/config', 'gear', 'Configurações', 'Estúdio, Pix, horários, conta, backup')}${it('#/instalar', 'monitor', 'Instalar no celular e no computador', '')}</div></div>
    <p class="center tiny faint" style="margin-top:20px">${esc(S.studio.name)} · app v1.0</p>`);
}

/* ---------- PEDIDOS ONLINE ---------- */
function vPedidos() {
  let body = '';
  if (!SYNC.enabled) body = `<div class="card"><h3>${ic('cloud')} Conecte à conta da família para receber pedidos</h3><p class="muted">Os pedidos feitos no seu link chegam aqui na hora quando o app está conectado à conta da família (mesma do Finanças). Sem conta, o link funciona pelo WhatsApp (a cliente escolhe o horário e te manda a mensagem pronta).</p><a class="btn rose" href="#/config">Conectar</a></div>`;
  else if (SYNC.bookingDb === false) body = sqlNeededCard();
  else if (!SYNC.requests.length) body = emptyBox('inbox', 'Nenhum pedido novo. Quando uma cliente pedir um horário pelo seu link, ele aparece aqui.', `<a class="btn sm" href="#/link">${ic('link')} Ver meu link</a>`);
  else body = `<div class="stack">${SYNC.requests.map(r => { const d = new Date(r.start_at); const date = ymd(d), start = pad(d.getHours()) + ':' + pad(d.getMinutes()); const cf = conflicts({ id: '_', date, start, dur: r.duration_min }); const known = findClientByPhone(r.phone);
    return `<div class="card"><div class="row"><div class="av">${initials(r.name)}</div><div class="grow"><b>${esc(r.name)}</b> ${known ? '<span class="pill ok">cliente</span>' : '<span class="pill rose">nova</span>'}<div class="small muted">${fmtPhone(r.phone)} · pedido ${new Date(r.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div></div></div>
      <div style="margin:10px 0;font-size:17px"><b>${fmtDL(date)} às ${start}</b><div class="muted small">${esc(r.service_names || '')} · ${r.duration_min} min</div>${r.note ? `<div class="small" style="margin-top:6px">💬 ${esc(r.note)}</div>` : ''}</div>
      ${cf.length ? `<div class="warnbox">${ic('alert')} Conflita com ${cf.map(x => x.start + ' ' + esc(apptTitle(x))).join(', ')}</div>` : ''}
      <div class="btnrow"><button class="btn rose" data-act="acceptReq" data-id="${r.id}">${ic('check')} Aceitar</button><button class="btn" data-act="declineReq" data-id="${r.id}">${ic('x')} Recusar</button><button class="btn wa" data-act="waRaw" data-phone="${esc(r.phone)}">${ic('wa')}</button></div></div>`; }).join('')}</div>`;
  return shell(topbar('Pedidos online', { back: true }) + body);
}
function sqlNeededCard() { return `<div class="card"><h3>${ic('alert')} Falta ativar o agendamento online no banco</h3><p class="muted small">Uma única vez: abra o painel do Supabase → <b>SQL Editor</b>, cole o conteúdo do arquivo <code>slompo-nail/supabase.sql</code> e clique em <b>Run</b>. Depois disso o link mostra os horários livres em tempo real e os pedidos caem aqui.</p><div class="btnrow"><a class="btn sm" target="_blank" href="${APP_URL}supabase.sql">${ic('download')} Abrir o script</a><button class="btn sm" data-act="copySql">${ic('copy')} Copiar script</button><button class="btn sm" data-act="retryBooking">Já rodei, verificar</button></div><p class="small muted" style="margin-bottom:0">Enquanto isso, o link funciona pelo WhatsApp.</p></div>`; }
function findClientByPhone(ph) { const d = digits(ph).slice(-9); return d.length >= 8 ? L('clients').find(c => digits(c.phone).slice(-9) === d) : null; }

/* ---------- LINK DE AGENDAMENTO ---------- */
function vLink() {
  const slug = S.cfg.slug; const url = bookingUrl(); const live = bookingLive();
  const status = !slug ? `<div class="infobox">Escolha o endereço do seu link abaixo.</div>` : !SYNC.enabled ? `<div class="warnbox">Sem conta conectada: o link abre a página com seus serviços e horários de atendimento, e a cliente envia o pedido pelo WhatsApp. Para mostrar os horários livres em tempo real e receber os pedidos aqui, entre na sua conta em Configurações.</div>` : SYNC.bookingDb === false ? sqlNeededCard() : `<div class="okbox">${ic('check')} Link ativo: horários livres atualizados automaticamente e pedidos chegando no app.</div>`;
  const bio = `💅 Agende seu horário: ${url}`;
  return shell(topbar('Meu link', { back: true }) + `<div class="cols"><div class="stack">${status}
    <div class="card"><h3>${ic('link')} Endereço do link</h3><form data-form="slug"><label class="field"><span>Nome no link (só letras minúsculas, números e hífen)</span><input class="input" name="slug" value="${esc(slug || slugify(S.studio.name))}" pattern="[a-z0-9-]{3,40}" required></label>
      <label class="check"><input type="checkbox" name="on" ${S.cfg.bookingOn !== false ? 'checked' : ''}> Aceitar agendamentos pelo link</label>
      <button class="btn pri block">Salvar link</button></form></div>
    <div class="card"><h3>${ic('gear')} Regras do agendamento online</h3><dl class="kv"><dt>Antecedência mínima</dt><dd>${S.cfg.minAdvH} h</dd><dt>Agenda aberta até</dt><dd>${S.cfg.maxDays} dias</dd><dt>Intervalo entre clientes</dt><dd>${S.cfg.buffer} min</dd><dt>Sinal</dt><dd>${S.cfg.depositPct ? S.cfg.depositPct + '%' : 'não cobra'}</dd></dl><a class="btn sm" style="margin-top:10px" href="#/config?s=horarios">Alterar horários e regras</a></div></div>
    <div class="stack">${slug ? `<div class="card center"><div class="qr">${qrSvg(url)}</div><div class="code" style="margin-top:12px;text-align:left">${esc(url.length > 140 ? url.slice(0, 140) + '…' : url)}</div>
      <div class="btnrow" style="justify-content:center;margin-top:12px"><button class="btn rose" data-act="copy" data-text="${esc(url)}">${ic('copy')} Copiar link</button><button class="btn" data-act="shareText" data-text="${esc(bio)}">${ic('share')} Compartilhar</button><a class="btn" target="_blank" href="${esc(url)}">Ver como cliente</a></div></div>
      <div class="card"><h3>${ic('insta')} Para a bio do Instagram</h3><p class="small muted">No Instagram: Editar perfil → Links → Adicionar link → cole o endereço acima. ${live ? '' : 'Sem a conta conectada, o link da bio mostra seus horários de funcionamento (sem saber quais já estão ocupados) — você confirma pelo WhatsApp.'}</p><button class="btn sm" data-act="copy" data-text="${esc(bio)}">${ic('copy')} Copiar texto para o WhatsApp</button></div>` : ''}</div></div>`);
}

/* ---------- LEMBRETES ---------- */
function vLembretes() {
  const d = V.q.d || addDays(today(), 1); const aps = dayAppts(d).filter(a => a.kind !== 'block' && ['agendado', 'confirmado'].includes(a.status));
  const week = L('appts').filter(a => a.date >= today() && a.date <= addDays(today(), 7) && a.status === 'agendado' && a.kind !== 'block' && !a.confirmSentAt).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  return shell(topbar('Lembretes', { back: true }) + `<p class="muted small">O WhatsApp não permite envio automático por apps pessoais. Aqui você envia cada lembrete em 1 toque: o WhatsApp abre com a mensagem pronta, é só apertar enviar. Dica: crie uma automação no app Atalhos para abrir esta tela todo dia às ${S.cfg.remindHour} (veja em Instalar).</p>
    <div class="agbar"><button class="iconbtn" data-go="#/lembretes?d=${addDays(d, -1)}">${ic('back')}</button><div class="ttl">${fmtDL(d)}</div><button class="iconbtn" data-go="#/lembretes?d=${addDays(d, 1)}">${ic('chev')}</button></div>
    ${aps.length ? `<div class="list">${aps.map(a => { const c = byId('clients', a.clientId); return `<div class="li"><div class="timechip">${a.start}</div><div class="grow"><div class="t">${esc((c && c.name) || a.clientName)}</div><div class="sub">${esc(apptTitle(a))}${a.remindedAt ? ' · <span style="color:var(--ok)">lembrete enviado ✓</span>' : ''}</div></div><button class="btn sm ${a.remindedAt ? '' : 'wa'}" data-act="waAppt" data-id="${a.id}" data-tpl="remind" data-mark="remindedAt">${ic('wa')} ${a.remindedAt ? 'Reenviar' : 'Enviar'}</button></div>`; }).join('')}</div>` : emptyBox('bell', 'Nenhum atendimento neste dia.')}
    ${(() => { const fd0 = Number(S.cfg.followDays || 3); const fu = L('appts').filter(a => a.status === 'concluido' && a.kind !== 'block' && !a.followSentAt && diffDays(a.date, today()) >= fd0 && diffDays(a.date, today()) <= fd0 + 4).sort((a, b) => a.date.localeCompare(b.date));
      return `<div class="section-t">Acompanhamento pós-atendimento (${fd0} dias depois)</div><p class="small muted" style="margin:-4px 4px 8px">Pergunte como estão as unhas. Se algo aconteceu, registre a ocorrência com a foto.</p>${fu.length ? `<div class="list">${fu.map(a => { const c = byId('clients', a.clientId); return `<div class="li"><div class="timechip"><small>${fmtD(a.date)}</small>${diffDays(a.date, today())}d</div><div class="grow"><div class="t">${esc((c && c.name) || a.clientName)}</div><div class="sub">${esc(apptTitle(a))}</div></div><button class="btn sm" data-act="editIssue" data-client="${a.clientId}" data-appt="${a.id}" aria-label="Registrar ocorrência">${ic('alert')}</button><button class="btn sm wa" data-act="waAppt" data-id="${a.id}" data-tpl="followup" data-mark="followSentAt">${ic('wa')} Perguntar</button></div>`; }).join('')}</div>` : '<p class="small muted">Nenhum acompanhamento pendente ✓</p>'}`; })()}
    <div class="section-t">Confirmar agendamentos dos próximos 7 dias</div>
    ${week.length ? `<div class="list">${week.map(a => { const c = byId('clients', a.clientId); return `<div class="li"><div class="timechip"><small>${fmtD(a.date)}</small>${a.start}</div><div class="grow"><div class="t">${esc((c && c.name) || a.clientName)}</div><div class="sub">${esc(apptTitle(a))}</div></div><button class="btn sm wa" data-act="waAppt" data-id="${a.id}" data-tpl="confirm" data-mark="confirmSentAt">${ic('wa')} Confirmar</button></div>`; }).join('')}</div>` : '<p class="small muted">Tudo confirmado ✓</p>'}`);
}

/* ---------- SERVIÇOS ---------- */
function vServicos() {
  const cats = {}; L('services').filter(s => !s.hidden).forEach(s => (cats[s.cat || 'Outros'] = cats[s.cat || 'Outros'] || []).push(s));
  return shell(topbar('Serviços', { back: true, right: `<button class="btn sm" data-act="priceCalc">${ic('calc')} Calcular preço</button><button class="btn sm rose" data-act="editService">${ic('plus')} Novo</button>` }) +
    Object.entries(cats).map(([cat, ss]) => `<div class="section-t">${esc(cat)}</div><div class="list">${ss.map(s => `<button class="li" data-act="editService" data-id="${s.id}"><span class="dot" style="background:${s.color}"></span><div class="grow"><div class="t">${esc(s.name)} ${s.active === false ? '<span class="pill">inativo</span>' : ''}</div><div class="sub">${s.dur} min${s.returnDays ? ' · retorno em ' + s.returnDays + ' dias' : ''}${s.online === false ? ' · fora do link' : ''}${s.depositPct ? ' · sinal ' + s.depositPct + '%' : ''}</div></div><b>${money(s.price)}</b></button>`).join('')}</div>`).join('') + (L('services').length ? '' : emptyBox('nail', 'Cadastre seus serviços.')));
}

/* ---------- PACOTES E FIDELIDADE ---------- */
function vPacotes() {
  const lo = S.cfg.loyalty; const sold = L('cpkgs').filter(p => p.used < p.total).sort((a, b) => b.boughtAt.localeCompare(a.boughtAt));
  return shell(topbar('Pacotes e fidelidade', { back: true }) + `<div class="cols"><div class="stack">
    <div class="card"><h3>${ic('gift')} Cartão fidelidade</h3><form data-form="loyalty"><label class="check"><input type="checkbox" name="on" ${lo.on ? 'checked' : ''}> Ativar cartão fidelidade</label><div class="f2"><label class="field"><span>A cada quantos atendimentos</span><input class="input" type="number" name="every" min="2" max="50" value="${lo.every}"></label><label class="field"><span>Prêmio</span><input class="input" name="reward" value="${esc(lo.reward)}"></label></div><button class="btn pri block">Salvar</button></form></div>
    <div class="card" style="padding:0"><div style="padding:14px 16px 4px"><h3 style="margin:0">${ic('box')} Modelos de pacote <button class="more" data-act="editPkg">+ Novo</button></h3></div>${L('pkgs').length ? L('pkgs').map(p => { const s = byId('services', p.serviceId); return `<button class="li" data-act="editPkg" data-id="${p.id}"><div class="grow"><div class="t">${esc(p.name)}</div><div class="sub">${p.sessions}× ${esc(s ? s.name : '')}${p.validDays ? ' · validade ' + p.validDays + ' dias' : ''}</div></div><b>${money(p.price)}</b></button>`; }).join('') : `<p class="small muted" style="padding:0 16px 14px">Ex.: "4 manutenções" com desconto, pagas antecipado.</p>`}</div></div>
    <div class="card" style="padding:0"><div style="padding:14px 16px 4px"><h3 style="margin:0">${ic('users')} Pacotes ativos <button class="more" data-act="sellPkg">Vender</button></h3></div>${sold.length ? sold.map(p => { const c = byId('clients', p.clientId); return `<a class="li" href="#/cliente/${p.clientId}?t=pacotes"><div class="grow"><div class="t">${esc((c && c.name) || '')}</div><div class="sub">${esc(p.name)} · ${p.used}/${p.total} usadas${p.paid ? '' : ' · <span style="color:var(--warn)">não pago</span>'}</div></div><span class="pill ok">${p.total - p.used}</span></a>`; }).join('') : '<p class="small muted" style="padding:0 16px 14px">Nenhum pacote ativo.</p>'}</div></div>`);
}

/* ---------- LISTA DE ESPERA ---------- */
function vEspera() {
  const w = L('wait').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  return shell(topbar('Lista de espera', { back: true, right: `<button class="btn sm rose" data-act="editWait">${ic('plus')} Adicionar</button>` }) + `<p class="small muted">Quando um horário vagar (cancelamento ou falta), avise quem está aqui com 1 toque.</p>` +
    (w.length ? `<div class="list">${w.map(x => { const s = byId('services', x.serviceId); return `<div class="li"><div class="av">${initials(x.name)}</div><div class="grow" data-act="editWait" data-id="${x.id}" style="cursor:pointer"><div class="t">${esc(x.name)}</div><div class="sub">${esc(s ? s.name : 'Qualquer serviço')}${x.pref ? ' · ' + esc(x.pref) : ''} · desde ${fmtD(x.date)}</div></div><button class="btn sm wa" data-act="waWait" data-id="${x.id}">${ic('wa')} Avisar</button><button class="btn sm" data-act="waitToAppt" data-id="${x.id}">Agendar</button></div>`; }).join('')}</div>` : emptyBox('hourglass', 'Ninguém na lista de espera.')));
}

/* ---------- ESTOQUE ---------- */
function vEstoque() {
  const ps = L('products').sort((a, b) => (Number(a.qty) <= Number(a.min || 0) ? 0 : 1) - (Number(b.qty) <= Number(b.min || 0) ? 0 : 1) || norm(a.name).localeCompare(norm(b.name)));
  const total = ps.reduce((s, p) => s + Number(p.qty || 0) * Number(p.cost || 0), 0); const low = ps.filter(p => Number(p.qty) <= Number(p.min || 0));
  return shell(topbar('Estoque', { back: true, right: `<button class="btn sm rose" data-act="editProduct">${ic('plus')} Produto</button>` }) +
    `<div class="grid g3" style="margin-bottom:12px"><div class="card kpi"><div class="l">Produtos</div><div class="v">${ps.length}</div></div><div class="card kpi"><div class="l">Estoque baixo</div><div class="v" style="${low.length ? 'color:var(--bad)' : ''}">${low.length}</div></div><div class="card kpi"><div class="l">Valor em estoque</div><div class="v">${money(total)}</div></div></div>
    ${low.length ? `<button class="btn sm" style="margin-bottom:12px" data-act="shoppingList">${ic('share')} Lista de compras</button>` : ''}
    ${ps.length ? `<div class="list">${ps.map(p => { const lw = Number(p.qty) <= Number(p.min || 0); return `<div class="li"><div class="grow" data-act="editProduct" data-id="${p.id}" style="cursor:pointer"><div class="t">${esc(p.name)} ${lw ? '<span class="pill bad">baixo</span>' : ''}</div><div class="sub">${esc(p.cat || '')}${p.cost ? ' · ' + money(p.cost) + '/' + (p.unit || 'un') : ''} · mínimo ${p.min || 0}</div></div><button class="iconbtn" data-act="qty" data-id="${p.id}" data-n="-1" aria-label="menos">−</button><b style="min-width:36px;text-align:center">${p.qty} <span class="tiny faint">${esc(p.unit || 'un')}</span></b><button class="iconbtn" data-act="qty" data-id="${p.id}" data-n="1" aria-label="mais">+</button></div>`; }).join('')}</div>` : emptyBox('box', 'Cadastre seus materiais (gel, tips, primer, top coat, lixas…) para saber quando repor.')}`);
}

/* ---------- PORTFÓLIO ---------- */
function vPortfolio() {
  const all = V.q.all === '1'; const ph = L('photos').filter(p => !p.issueId && (all || p.portfolio)).sort((a, b) => b.date.localeCompare(a.date));
  return shell(topbar('Portfólio', { back: true }) + `<div class="row between" style="margin-bottom:10px"><div class="seg"><button class="${all ? '' : 'on'}" data-go="#/portfolio">Portfólio</button><button class="${all ? 'on' : ''}" data-go="#/portfolio?all=1">Todas as fotos</button></div><label class="btn sm rose">${ic('plus')} Fotos<input type="file" accept="image/*" multiple hidden data-upload="portfolio"></label></div>
    ${ph.length ? `<div class="photos">${ph.map(p => `<button class="ph" data-act="viewPhoto" data-id="${p.id}"><img data-ph="${p.id}" src="${photoSrc(p)}" alt="" loading="lazy">${all && p.portfolio ? '<span class="st">★</span>' : ''}</button>`).join('')}</div>` : emptyBox('image', 'Adicione fotos dos seus trabalhos. Fotos tiradas ao concluir um atendimento também ficam aqui.')}`);
}

/* ---------- EQUIPE ---------- */
function vEquipe() {
  return shell(topbar('Equipe', { back: true, right: `<button class="btn sm rose" data-act="editStaff">${ic('plus')} Profissional</button>` }) + `<p class="small muted">Opcional. Se um dia tiver ajudante ou alugar a mesa para outra nail, cadastre aqui para separar a agenda e calcular comissões (em Relatórios).</p>` +
    (L('staff').length ? `<div class="list">${L('staff').map(s => `<button class="li" data-act="editStaff" data-id="${s.id}"><span class="dot" style="background:${s.color || '#c98f80'}"></span><div class="grow"><div class="t">${esc(s.name)}</div><div class="sub">Comissão ${s.commission || 0}%</div></div><span class="chev">›</span></button>`).join('')}</div>` : emptyBox('team', 'Só você por enquanto. 💅')));
}

/* ---------- MENSAGENS ---------- */
function vMensagens() {
  return shell(topbar('Mensagens', { back: true }) + `<div class="cols"><div class="stack"><div class="card"><h3>${ic('wa')} Campanha pelo WhatsApp</h3><p class="small muted">Escolha um grupo de clientes e envie uma por uma (o WhatsApp abre com a mensagem pronta).</p><div class="btnrow">${[['aniver', 'Aniversariantes do mês'], ['manut', 'Manutenção vencendo'], ['sumidas', 'Sumidas'], ['vip', 'VIP'], ['todas', 'Todas']].map(([k, t]) => `<button class="btn sm" data-act="bulkMsg" data-seg="${k}">${t}</button>`).join('')}</div></div>
    <div class="card"><h3>${ic('sparkle')} Variáveis que você pode usar</h3><p class="small muted" style="margin:0">{primeiro_nome} {nome} {data} {dia_semana} {hora} {servico} {valor} {sinal} {pix_copia_cola} {endereco} {estudio} {profissional} {instagram} {avaliacao} {politica} {link} {ultima_visita}</p></div></div>
    <div class="list">${Object.keys(DEFAULT_TPL).map(k => `<button class="li" data-act="editTpl" data-k="${k}"><span class="ic" style="width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--roseSoft);color:var(--roseInk)">${ic('msg')}</span><div class="grow"><div class="t">${TPL_NAMES[k]}</div><div class="sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc((S.tpl[k] || '').split('\n')[0])}</div></div><span class="chev">›</span></button>`).join('')}</div></div>`);
}

/* ---------- RELATÓRIOS ---------- */
function vRelatorios() {
  const per = V.q.p || 'mes'; const t = today(); let from, to = t;
  if (per === 'mes') [from, to] = monthRange(t.slice(0, 7)); else if (per === '3m') from = addDays(t, -90); else if (per === 'ano') from = t.slice(0, 4) + '-01-01'; else from = '2000-01-01';
  const aps = L('appts').filter(a => a.date >= from && a.date <= to && a.kind !== 'block');
  const done = aps.filter(a => a.status === 'concluido'); const miss = aps.filter(a => a.status === 'faltou'); const canc = aps.filter(a => a.status === 'cancelado');
  const rev = done.reduce((s, a) => s + paidAmount(a), 0);
  const svcQ = {}, svcR = {}; done.forEach(a => { const ss = apptSvcs(a); ss.forEach(s => { svcQ[s.name] = (svcQ[s.name] || 0) + 1; svcR[s.name] = (svcR[s.name] || 0) + paidAmount(a) / ss.length; }); });
  const cliR = {}; done.forEach(a => { const c = byId('clients', a.clientId); const n = (c && c.name) || a.clientName || '—'; cliR[n] = (cliR[n] || 0) + paidAmount(a); });
  const wd = {}; done.forEach(a => { const k = WDL[parseD(a.date).getDay()]; wd[k] = (wd[k] || 0) + 1; });
  const hr = {}; aps.filter(a => a.status !== 'cancelado').forEach(a => { const k = a.start.slice(0, 2) + 'h'; hr[k] = (hr[k] || 0) + 1; });
  const newC = L('clients').filter(c => c.createdAt && c.createdAt >= from && c.createdAt <= to);
  const orig = {}; L('clients').forEach(c => { if (c.origin) orig[c.origin] = (orig[c.origin] || 0) + 1; });
  const src = { app: 0, online: 0 }; aps.forEach(a => src[a.source === 'online' ? 'online' : 'app']++);
  const retClients = new Set(done.map(a => a.clientId)); const returning = [...retClients].filter(id => clientAppts(id).filter(a => a.status === 'concluido').length > 1).length;
  const staffRows = L('staff').map(s => { const r = done.filter(a => a.staffId === s.id).reduce((x, a) => x + paidAmount(a), 0); return [s.name + ' (' + (s.commission || 0) + '%)', r * (Number(s.commission || 0) / 100)]; });
  const issP = L('issues').filter(i => i.date >= from && i.date <= to); const issT = {}; issP.forEach(i => issT[i.type] = (issT[i.type] || 0) + 1); const issD = issP.map(issueDays).filter(x => x != null);
  const cnt = v => v + 'x';
  return shell(topbar('Relatórios', { back: true, right: `<button class="btn sm" data-act="exportCsv" data-from="${from}" data-to="${to}">${ic('download')} CSV</button>` }) +
    `<div class="chips">${[['mes', 'Este mês'], ['3m', '90 dias'], ['ano', 'Este ano'], ['tudo', 'Tudo']].map(([k, l]) => `<button class="chip ${per === k ? 'on' : ''}" data-go="#/relatorios?p=${k}">${l}</button>`).join('')}</div>
    <div class="grid g4" style="margin:8px 0 12px"><div class="card kpi"><div class="l">Faturamento</div><div class="v">${money(rev)}</div></div><div class="card kpi"><div class="l">Atendimentos</div><div class="v">${done.length}</div><div class="s">ticket ${money(done.length ? rev / done.length : 0)}</div></div><div class="card kpi"><div class="l">Novas clientes</div><div class="v">${newC.length}</div><div class="s">${retClients.size ? Math.round(returning / retClients.size * 100) : 0}% voltaram</div></div><div class="card kpi"><div class="l">Faltas</div><div class="v" style="${miss.length ? 'color:var(--bad)' : ''}">${aps.length ? Math.round(miss.length / aps.length * 100) : 0}%</div><div class="s">${miss.length} falta(s) · ${canc.length} cancel.</div></div></div>
    <div class="cols"><div class="stack"><div class="card"><h3>${ic('nail')} Serviços mais vendidos</h3>${hbars(Object.entries(svcQ), cnt)}</div><div class="card"><h3>${ic('wallet')} Faturamento por serviço</h3>${hbars(Object.entries(svcR))}</div><div class="card"><h3>${ic('star')} Melhores clientes</h3>${hbars(Object.entries(cliR).sort((a, b) => b[1] - a[1]).slice(0, 10))}</div></div>
    <div class="stack"><div class="card"><h3>${ic('cal')} Dias mais movimentados</h3>${hbars(Object.entries(wd), cnt)}</div><div class="card"><h3>${ic('clock')} Horários mais procurados</h3>${hbars(Object.entries(hr).sort(), cnt)}</div><div class="card"><h3>${ic('insta')} Como as clientes conheceram</h3>${hbars(Object.entries(orig), cnt)}</div><div class="card"><h3>${ic('link')} Origem dos agendamentos</h3>${hbars([['Feitos por você', src.app], ['Pelo link online', src.online]], cnt)}</div><div class="card"><h3>${ic('alert')} Ocorrências pós-atendimento</h3>${issP.length ? `<dl class="kv" style="margin-bottom:10px"><dt>Ocorrências</dt><dd>${issP.length} (${done.length ? Math.round(issP.length / done.length * 100) : 0}% dos atendimentos)</dd><dt>Média de dias até o problema</dt><dd>${issD.length ? Math.round(issD.reduce((a, b) => a + b, 0) / issD.length) : '—'}</dd><dt>Na garantia</dt><dd>${issP.filter(issueWarranty).length}</dd></dl>${hbars(Object.entries(issT), cnt)}` : '<p class="small muted" style="margin:0">Nenhuma ocorrência no período. 💅</p>'}</div>${staffRows.length ? `<div class="card"><h3>${ic('team')} Comissões</h3>${hbars(staffRows)}</div>` : ''}</div></div>`);
}

/* ---------- CONFIGURAÇÕES ---------- */
function vConfig() {
  const st = S.studio, cfg = S.cfg; const days = [1, 2, 3, 4, 5, 6, 0];
  const acct = SYNC.enabled ? `<div class="okbox">${ic('cloud')} Conectada à conta da família${SYNC.hh && SYNC.hh.name ? ' “' + esc(SYNC.hh.name) + '”' : ''} · ${syncDot()}</div><p class="small muted">Mesma conta do app Finanças. Para conectar outro aparelho, use o código da família: <b style="letter-spacing:.1em">${esc((SYNC.hh && SYNC.hh.invite_code) || '')}</b></p><div class="btnrow"><button class="btn sm" data-act="syncNow">${ic('repeat')} Sincronizar agora</button><button class="btn sm danger" data-act="logout">Sair desta conta</button></div>`
    : `<p class="small muted">Hoje os dados estão salvos só neste aparelho. Conecte com o código da família do app Finanças para ter tudo igual no celular e no computador, cópia de segurança na nuvem e o link de agendamento em tempo real.</p><button class="btn rose" data-act="showAuth">${ic('cloud')} Conectar com a conta da família</button>`;
  return shell(topbar('Configurações', { back: true }) + `<div class="cols"><div class="stack">
    <div class="card"><h3>${ic('sparkle')} Estúdio</h3><form data-form="studio">
      <label class="field"><span>Nome do estúdio</span><input class="input" name="name" value="${esc(st.name)}" required></label>
      <div class="f2"><label class="field"><span>Seu nome</span><input class="input" name="pro" value="${esc(st.pro)}"></label><label class="field"><span>WhatsApp do estúdio</span><input class="input" name="whats" inputmode="tel" value="${esc(st.whats)}" placeholder="(63) 9…"></label></div>
      <div class="f2"><label class="field"><span>Instagram (sem @)</span><input class="input" name="insta" value="${esc(st.insta)}"></label><label class="field"><span>Link de avaliação (Google)</span><input class="input" name="review" value="${esc(st.review)}" placeholder="opcional"></label></div>
      <label class="field"><span>Endereço</span><input class="input" name="address" value="${esc(st.address)}"></label>
      <label class="field"><span>Política de cancelamento</span><textarea class="input" name="policy">${esc(st.policy)}</textarea></label>
      <div class="section-t">Pix (para sinal e recibos)</div>
      <div class="f2"><label class="field"><span>Tipo de chave</span><select class="input" name="pixType">${[['phone', 'Celular'], ['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['email', 'E-mail'], ['random', 'Aleatória']].map(([k, t]) => `<option value="${k}" ${st.pixType === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="field"><span>Chave Pix</span><input class="input" name="pixKey" value="${esc(st.pixKey)}"></label></div>
      <div class="f2"><label class="field"><span>Nome do recebedor</span><input class="input" name="pixName" value="${esc(st.pixName)}" maxlength="25"></label><label class="field"><span>Cidade</span><input class="input" name="pixCity" value="${esc(st.pixCity)}" maxlength="15"></label></div>
      <button class="btn pri block">Salvar estúdio</button>${st.pixKey ? `<button type="button" class="btn sm block" style="margin-top:8px" data-act="testPix">${ic('pix')} Testar QR Code do Pix</button>` : ''}</form></div>
    <div class="card" id="horarios"><h3>${ic('clock')} Horários e regras</h3><form data-form="hours">
      ${days.map(d => { const h = cfg.hours[d]; return `<div class="row" style="gap:8px;margin-bottom:8px"><label class="check" style="width:118px;padding:0"><input type="checkbox" name="on${d}" ${h ? 'checked' : ''}> ${WDL[d]}</label><input class="input" type="time" name="s${d}" value="${h ? h[0] : '08:00'}" style="flex:1"><span class="faint">às</span><input class="input" type="time" name="e${d}" value="${h ? h[1] : '18:00'}" style="flex:1"></div>`; }).join('')}
      <div class="row" style="gap:8px;margin:6px 0 12px"><label class="check" style="width:118px;padding:0"><input type="checkbox" name="lunchOn" ${cfg.lunch ? 'checked' : ''}> Almoço</label><input class="input" type="time" name="ls" value="${cfg.lunch ? cfg.lunch[0] : '12:00'}" style="flex:1"><span class="faint">às</span><input class="input" type="time" name="le" value="${cfg.lunch ? cfg.lunch[1] : '13:00'}" style="flex:1"></div>
      <div class="f2"><label class="field"><span>Intervalo entre clientes (min)</span><input class="input" type="number" name="buffer" min="0" max="120" value="${cfg.buffer}"></label><label class="field"><span>Grade da agenda (min)</span><select class="input" name="step">${[15, 30, 60].map(v => `<option ${Number(cfg.step) === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      <div class="f3"><label class="field"><span>Antecedência mín. (h)</span><input class="input" type="number" name="minAdvH" min="0" max="168" value="${cfg.minAdvH}"></label><label class="field"><span>Agenda aberta (dias)</span><input class="input" type="number" name="maxDays" min="1" max="180" value="${cfg.maxDays}"></label><label class="field"><span>Sinal padrão (%)</span><input class="input" type="number" name="depositPct" min="0" max="100" value="${cfg.depositPct}"></label></div>
      <div class="f2"><label class="field"><span>Sumida após (dias)</span><input class="input" type="number" name="missedDays" min="15" max="365" value="${cfg.missedDays}"></label><label class="field"><span>Garantia (dias)</span><input class="input" type="number" name="warrantyDays" min="0" max="60" value="${cfg.warrantyDays || 0}"></label><label class="field"><span>Acompanhar após (dias)</span><input class="input" type="number" name="followDays" min="1" max="30" value="${cfg.followDays || 3}"></label><label class="field"><span>Hora lembretes</span><input class="input" type="time" name="remindHour" value="${cfg.remindHour}"></label></div>
      <button class="btn pri block">Salvar horários</button></form></div></div>
    <div class="stack"><div class="card"><h3>${ic('cloud')} Conta e sincronização</h3>${acct}</div>
    <div class="card"><h3>${ic('sun')} Aparência</h3><div class="seg">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, t]) => `<button class="${cfg.theme === k ? 'on' : ''}" data-act="theme" data-v="${k}">${t}</button>`).join('')}</div></div>
    <div class="card"><h3>${ic('down')} Cópia de segurança</h3><p class="small muted">Baixe um arquivo com todos os dados (clientes, agenda, caixa…). Guarde no iCloud Drive ou Google Drive.</p><div class="btnrow"><button class="btn sm" data-act="exportJson">${ic('download')} Exportar</button><button class="btn sm" data-act="exportJson" data-photos="1">${ic('image')} Exportar com fotos</button><label class="btn sm">${ic('up')} Importar<input type="file" accept=".json,application/json" hidden data-upload="backup"></label></div></div>
    <div class="card"><h3>${ic('monitor')} Instalar e Atalhos</h3><a class="btn sm" href="#/instalar">Ver instruções</a></div>
    <div class="card"><h3>${ic('trash')} Zona de cuidado</h3><button class="btn sm danger" data-act="resetLocal">Apagar dados deste aparelho</button></div></div></div>`);
}

/* ---------- INSTALAR ---------- */
function vInstalar() {
  const base = APP_URL;
  const routes = [['Novo agendamento', '#/novo?cliente=Maria&tel=63999999999&servico=Esmaltação&data=' + addDays(today(), 1) + '&hora=14:00'], ['Agenda de hoje', '#/hoje'], ['Lembretes de amanhã', '#/lembretes'], ['Nova cliente', '#/cliente-novo?nome=Maria&tel=63999999999'], ['Lançar despesa', '#/caixa?nova=despesa&valor=50&desc=Gel'], ['Pedidos online', '#/pedidos'], ['Conectar à conta da família (troque pelo seu código)', '#/conectar?codigo=SEUCODIGO']];
  return shell(topbar('Instalar', { back: true }) + `<div class="cols"><div class="stack">
    ${INSTALL_EVT ? `<div class="card"><button class="btn rose block" data-act="install">${ic('download')} Instalar o app neste aparelho</button></div>` : ''}
    <div class="card"><h3>📱 iPhone (Safari)</h3><ol class="small" style="padding-left:18px;margin:0;line-height:1.7"><li>Abra <b>${esc(base)}</b> no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (quadrado com seta).</li><li>Role e toque em <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.</li><li>Abra sempre pelo ícone <b>Slompo Nail</b> (tela cheia, funciona sem internet).</li></ol></div>
    <div class="card"><h3>🤖 Android (Chrome)</h3><ol class="small" style="padding-left:18px;margin:0;line-height:1.7"><li>Abra o endereço no Chrome.</li><li>Menu ⋮ → <b>Instalar app</b> (ou "Adicionar à tela inicial").</li></ol></div>
    <div class="card"><h3>💻 Computador</h3><ol class="small" style="padding-left:18px;margin:0;line-height:1.7"><li><b>Windows / Mac com Chrome ou Edge:</b> abra o endereço e clique no ícone de instalar (⊕ / monitor com seta) no fim da barra de endereço → <b>Instalar</b>. O app ganha ícone na área de trabalho / Dock e abre em janela própria.</li><li><b>Mac com Safari:</b> menu <b>Arquivo → Adicionar ao Dock</b>.</li><li>Para ter os mesmos dados do celular: se o Finanças já estiver conectado neste navegador, o Slompo conecta sozinho; senão, use o código da família em Configurações.</li></ol></div></div>
    <div class="stack"><div class="card"><h3>⚡ Atalhos da Siri (iPhone)</h3><p class="small muted">No app <b>Atalhos</b>: <b>+</b> → <b>Adicionar Ação</b> → <b>Abrir URLs</b> → cole o endereço abaixo → dê um nome (vira o comando de voz, ex.: "Agenda de hoje"). Para pedir dados na hora, adicione antes ações <b>Pedir Entrada</b> e monte a URL com <b>Texto</b>.</p>${routes.map(([n, r]) => `<div style="margin-bottom:10px"><b class="small">${n}</b><div class="code">${esc(base + r)}</div></div>`).join('')}</div>
    <div class="card"><h3>⏰ Automação dos lembretes</h3><ol class="small" style="padding-left:18px;margin:0;line-height:1.7"><li>Atalhos → <b>Automação</b> → <b>+</b> → <b>Hora do Dia</b> → ${S.cfg.remindHour}, diariamente → <b>Executar imediatamente</b>.</li><li>Ação: <b>Abrir URLs</b> → <span class="code" style="display:inline">${esc(base)}#/lembretes</span></li><li>Todo dia nesse horário o app abre direto na lista de lembretes de amanhã.</li></ol></div></div></div>`);
}

/* ---------- autenticação ---------- */
function vAuth(mode = 'login') {
  const m = V.authMsg ? `<div class="${V.authErr ? 'warnbox' : 'okbox'}">${esc(V.authMsg)}</div>` : '';
  const fam = SYNC.famCache() || {};
  const forms = {
    login: `<form data-form="authCode">${m}<p class="small muted" style="margin-top:0">Conecte com a <b>mesma conta da família do app Finanças</b>: os dados ficam iguais no celular e no computador, com cópia na nuvem.</p>
      <label class="field"><span>Código da família</span><input class="input" name="code" value="${esc(V.authCode || fam.invite_code || '')}" placeholder="Ex.: 3FA9C21B" autocapitalize="characters" autocomplete="off" required style="text-transform:uppercase;letter-spacing:.12em;font-weight:700"></label>
      <label class="field"><span>Seu nome</span><input class="input" name="display" value="${esc(fam.display || S.studio.pro || 'Geovana')}"></label>
      <button class="btn pri block">${ic('cloud')} Conectar</button>
      <p class="small muted">Onde achar o código: abra o app <b>Finanças</b> → <b>Configurações</b> → <b>Conta e família</b>. É preciso digitar só uma vez em cada aparelho.</p>
      <div class="center"><button type="button" class="btn ghost sm" data-act="authMode" data-m="email">Entrar com e-mail e senha</button></div></form>`,
    email: `<form data-form="authLogin">${m}<label class="field"><span>E-mail</span><input class="input" type="email" name="email" autocomplete="email" required></label><label class="field"><span>Senha</span><input class="input" type="password" name="pass" autocomplete="current-password" required></label><button class="btn pri block">Entrar</button><div class="btnrow" style="justify-content:center"><button type="button" class="btn ghost sm" data-act="authMode" data-m="login">Usar código da família</button><button type="button" class="btn ghost sm" data-act="authMode" data-m="reset">Esqueci a senha</button></div></form>`,
    reset: `<form data-form="authReset">${m}<label class="field"><span>E-mail</span><input class="input" type="email" name="email" required></label><button class="btn pri block">Enviar link</button><div class="center"><button type="button" class="btn ghost sm" data-act="authMode" data-m="login">Voltar</button></div></form>`,
    newpass: `<form data-form="authNewPass">${m}<label class="field"><span>Nova senha</span><input class="input" type="password" name="pass" minlength="6" required></label><button class="btn pri block">Salvar</button></form>`
  };
  return `<div class="authwrap"><div class="authbox"><img class="lg" src="icons/icon-192.png" alt=""><h1>${esc(S.studio.name)}</h1><p class="c">Agenda, clientes e caixa do seu estúdio</p>${forms[mode] || forms.login}
    ${mode === 'login' ? `<div style="margin-top:22px;border-top:1px solid var(--line);padding-top:16px"><button class="btn block" data-act="localMode">Usar só neste aparelho (sem conta)</button><p class="tiny faint center">Dá para conectar depois em Configurações e levar tudo para a nuvem.</p></div>` : ''}</div></div>`;
}
