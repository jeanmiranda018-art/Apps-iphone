/* Slompo Nail Designer — ações, formulários, janelas e inicialização */
'use strict';
let AUTH_MODE = null; // null = app; 'login' | 'signup' | ...

/* ---------- render ---------- */
function render() {
  applyTheme();
  const app = $('#app');
  if (AUTH_MODE) { app.innerHTML = vAuth(AUTH_MODE); return; }
  const r = parseHash(); Object.assign(V, r);
  const views = { hoje: vHoje, agenda: vAgenda, clientes: vClientes, cliente: vCliente, caixa: vCaixa, mais: vMais, pedidos: vPedidos, link: vLink, lembretes: vLembretes, servicos: vServicos, pacotes: vPacotes, espera: vEspera, estoque: vEstoque, portfolio: vPortfolio, equipe: vEquipe, mensagens: vMensagens, relatorios: vRelatorios, config: vConfig, instalar: vInstalar };
  const keepScroll = app.dataset.path === location.hash; const sy = scrollY;
  const fn = views[V.path] || vHoje;
  try { app.innerHTML = fn(); } catch (e) { console.error(e); app.innerHTML = shell(`<div class="card"><b>Ops, algo deu errado nesta tela.</b><p class="small muted">${esc(e.message)}</p><a class="btn" href="#/hoje">Voltar ao início</a></div>`); }
  app.dataset.path = location.hash;
  if (keepScroll) scrollTo(0, sy); else scrollTo(0, 0);
  if (V.path === 'config' && V.q.s) setTimeout(() => { const el = document.getElementById(V.q.s); el && el.scrollIntoView({ behavior: 'smooth' }); }, 50);
}
const safeRender = debounce(() => { const ae = document.activeElement; if (ae && $('#app').contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return; render(); }, 60);
function applyTheme() { const t = S.cfg.theme || 'auto'; const r = document.documentElement; r.classList.toggle('dark', t === 'dark'); r.classList.toggle('light', t === 'light'); }

/* ---------- toast / modal ---------- */
function toast(msg, err) { const t = $('#toast'); t.innerHTML = `<div class="${err ? 'err' : ''}">${esc(msg)}</div>`; clearTimeout(toast.t); toast.t = setTimeout(() => t.innerHTML = '', 2600); }
const MODALS = [];
function openModal(title, html, opts = {}) {
  MODALS.push({ title, html, opts });
  drawModal();
}
function drawModal() {
  const m = MODALS[MODALS.length - 1]; const el = $('#modal');
  if (!m) { el.innerHTML = ''; document.body.style.overflow = ''; return; }
  el.innerHTML = `<div class="ov" data-act="ovClose"><div class="sheet ${m.opts.cls || ''}" role="dialog" aria-modal="true"><div class="grab"></div><div class="mh"><h2>${m.title}</h2><button class="x" data-act="close" aria-label="Fechar">✕</button></div><div class="mb">${m.html}</div></div></div>`;
  document.body.style.overflow = 'hidden';
  const f = el.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=file]),textarea'); if (f && m.opts.focus && matchMedia('(min-width:900px)').matches) f.focus();
  if (m.opts.after) m.opts.after(el);
}
function closeModal(all) { if (all) MODALS.length = 0; else MODALS.pop(); drawModal(); }
function confirmBox(text, onYes, yes = 'Confirmar', danger = true) {
  openModal('Confirmar', `<p>${text}</p><div class="formacts"><button class="btn" data-act="close">Cancelar</button><button class="btn ${danger ? 'danger' : 'pri'}" data-act="confirmYes">${yes}</button></div>`);
  CONFIRM_CB = onYes;
}
let CONFIRM_CB = null;
const fd = f => { const o = {}; new FormData(f).forEach((v, k) => { if (o[k] !== undefined) { o[k] = [].concat(o[k], v); } else o[k] = v; }); return o; };

/* ---------- cliente: seletor ---------- */
function clientPicker(selId, name, phone) {
  const c = selId ? byId('clients', selId) : null;
  return `<input type="hidden" name="clientId" value="${c ? c.id : ''}"><label class="field"><span>Cliente</span><input class="input" name="clientName" value="${esc(c ? c.name : (name || ''))}" placeholder="Digite o nome" autocomplete="off" data-live="cpick" required></label><div class="suggest hide" id="csug"></div>
    <label class="field ${c ? 'hide' : ''}" id="newphone"><span>WhatsApp da cliente (nova)</span><input class="input" name="phone" inputmode="tel" value="${esc(phone || '')}" placeholder="(63) 9…"></label>`;
}

/* ---------- agendamento: formulário ---------- */
function apptForm(a, isNew) {
  const svcs = L('services').filter(s => s.active !== false && !s.hidden);
  const cps = a.clientId ? L('cpkgs').filter(p => p.clientId === a.clientId && p.used < p.total) : [];
  const staff = L('staff');
  return `<form data-form="appt" data-live="appt" data-id="${a.id}" data-new="${isNew ? 1 : ''}">
    ${clientPicker(a.clientId, a.clientName, a.phone)}
    <div class="field"><span>Serviços</span><div class="svcpick">${svcs.map(s => `<label><input type="checkbox" name="svc" value="${s.id}" ${(a.serviceIds || []).includes(s.id) ? 'checked' : ''}><span class="dot" style="background:${s.color}"></span>${esc(s.name)} <span class="faint small">${money(s.price)}</span></label>`).join('')}</div></div>
    <div class="f2"><label class="field"><span>Data</span><input class="input" type="date" name="date" value="${a.date}" required></label><label class="field"><span>Horário</span><input class="input" type="time" name="start" value="${a.start}" step="300" required></label></div>
    <div id="slots" class="chips" style="margin:-4px 0 10px"></div>
    <div id="cf"></div>
    <div class="f3"><label class="field"><span>Duração (min)</span><input class="input" type="number" name="dur" min="5" step="5" value="${a.dur}"></label><label class="field"><span>Valor (R$)</span><input class="input" name="price" inputmode="decimal" value="${a.price || ''}"></label><label class="field"><span>Desconto</span><input class="input" name="discount" inputmode="decimal" value="${a.discount || ''}"></label></div>
    <div class="f2"><label class="field"><span>Sinal (R$)</span><input class="input" name="deposit" inputmode="decimal" value="${a.deposit || ''}"></label><label class="check" style="margin-top:22px"><input type="checkbox" name="depositPaid" ${a.depositPaid ? 'checked' : ''}> Sinal já pago</label></div>
    <div class="f2"><label class="field"><span>Status</span><select class="input" name="status">${Object.entries(STATUS).map(([k, [t]]) => `<option value="${k}" ${a.status === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${staff.length ? `<label class="field"><span>Profissional</span><select class="input" name="staffId"><option value="">${esc(S.studio.pro)}</option>${staff.map(s => `<option value="${s.id}" ${a.staffId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : `<label class="field"><span>Repetir</span><select class="input" name="repeat" ${isNew ? '' : 'disabled'}><option value="0">Não repetir</option>${[1, 2, 3, 4].map(w => `<option value="${w}">A cada ${w} semana(s)</option>`).join('')}</select></label>`}</div>
    ${staff.length && isNew ? `<label class="field"><span>Repetir</span><select class="input" name="repeat"><option value="0">Não repetir</option>${[1, 2, 3, 4].map(w => `<option value="${w}">A cada ${w} semana(s)</option>`).join('')}</select></label>` : ''}
    ${isNew ? `<label class="field hide" id="reptimes"><span>Quantas vezes no total</span><input class="input" type="number" name="times" min="2" max="26" value="4"></label>` : ''}
    <div id="pkgbox">${cps.length ? `<label class="field"><span>Usar pacote</span><select class="input" name="pkgUse"><option value="">Não usar</option>${cps.map(p => `<option value="${p.id}" ${a.pkgUse === p.id ? 'selected' : ''}>${esc(p.name)} (${p.total - p.used} restante)</option>`).join('')}</select></label>` : ''}</div>
    <label class="field"><span>Observações</span><textarea class="input" name="notes" placeholder="Formato, cor, ideia de nail art…">${esc(a.notes || '')}</textarea></label>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delAppt" data-id="${a.id}">${ic('trash')}</button>`}<button class="btn pri">${isNew ? 'Agendar' : 'Salvar'}</button></div></form>`;
}
function liveAppt(f, ev) {
  const ids = $$('input[name=svc]:checked', f).map(i => i.value); const ss = ids.map(id => byId('services', id)).filter(Boolean);
  if (ev && ev.target && ev.target.name === 'svc') {
    f.elements.dur.value = ss.reduce((s, x) => s + Number(x.dur || 0), 0) || 60;
    f.elements.price.value = ss.reduce((s, x) => s + Number(x.price || 0), 0) || '';
    const pct = Math.max(Number(S.cfg.depositPct || 0), ...ss.map(x => Number(x.depositPct || 0)));
    if (pct && !f.elements.depositPaid.checked) f.elements.deposit.value = Math.round(num(f.elements.price.value) * pct / 100);
  }
  if (ev && ev.target && ev.target.name === 'repeat') { const r = $('#reptimes', f); r && r.classList.toggle('hide', ev.target.value === '0'); }
  const a = { id: f.dataset.id, date: f.elements.date.value, start: f.elements.start.value, dur: Number(f.elements.dur.value || 0), staffId: f.elements.staffId ? f.elements.staffId.value : '' };
  const cf = a.date && a.start ? conflicts(a) : [];
  const oh = a.date ? openHours(a.date) : null;
  let w = '';
  if (cf.length) w += `<div class="warnbox">${ic('alert')} Choca com: ${cf.map(x => `${x.start} ${esc(x.kind === 'block' ? apptTitle(x) : ((byId('clients', x.clientId) || {}).name || x.clientName || ''))}`).join(', ')}${S.cfg.buffer ? ` (considerando ${S.cfg.buffer} min de intervalo)` : ''}</div>`;
  if (a.date && !oh) w += `<div class="warnbox">Você não atende neste dia (${WDL[parseD(a.date).getDay()]}).</div>`;
  else if (oh && a.start && (toMin(a.start) < toMin(oh[0]) || toMin(a.start) + a.dur > toMin(oh[1]))) w += `<div class="warnbox">Fora do horário de atendimento (${oh[0]}–${oh[1]}).</div>`;
  $('#cf', f).innerHTML = w;
  if (a.date) { const fs = freeSlots(a.date, a.dur || 60, L('appts').filter(x => x.id !== a.id && x.date === a.date && isActive(x) && x.status !== 'faltou').map(x => [toMin(x.start), toMin(x.start) + Number(x.dur || 0) + (x.kind === 'block' ? 0 : Number(S.cfg.buffer || 0))])); $('#slots', f).innerHTML = fs.length ? fs.slice(0, 24).map(t => `<button type="button" class="chip ${t === a.start ? 'on' : ''}" data-act="pickSlot" data-t="${t}">${t}</button>`).join('') : `<span class="small faint" style="padding:6px 2px">Sem horários livres para essa duração neste dia.</span>`; }
}
function newApptDefaults(o = {}) {
  let d = o.d || V.q.d || today(); let fs = freeSlots(d, 60);
  if (!o.d && !o.t && !fs.length) { for (let i = 1; i < 30; i++) { const x = addDays(d, i); const f2 = freeSlots(x, 60); if (f2.length) { d = x; fs = f2; break; } } }
  return { id: uid(), kind: 'appt', clientId: o.client || '', clientName: o.name || '', phone: o.phone || '', serviceIds: o.svcs || [], date: d, start: o.t || fs[0] || '09:00', dur: o.dur || 60, price: o.price || '', discount: '', deposit: '', depositPaid: false, status: 'agendado', notes: o.notes || '', source: 'app' };
}
function openNewAppt(o = {}) {
  const a = newApptDefaults(o);
  if (o.svcs && o.svcs.length) { const ss = o.svcs.map(id => byId('services', id)).filter(Boolean); a.dur = ss.reduce((s, x) => s + Number(x.dur), 0) || 60; a.price = ss.reduce((s, x) => s + Number(x.price), 0) || ''; }
  openModal('Novo agendamento', apptForm(a, true), { focus: !a.clientId, after: el => liveAppt($('form', el)) });
}
function saveAppt(f) {
  const v = fd(f); const isNew = !!f.dataset.new; const old = byId('appts', f.dataset.id) || {};
  let clientId = v.clientId; const nm = (v.clientName || '').trim();
  if (!clientId && nm) { const ex = L('clients').find(c => norm(c.name) === norm(nm)); if (ex) clientId = ex.id; else { const c = upsert('clients', { id: uid(), name: nm, phone: v.phone || '', createdAt: today(), origin: '', tags: [] }); clientId = c.id; } }
  const ids = [].concat(v.svc || []);
  const base = Object.assign({}, old, { id: f.dataset.id, kind: 'appt', clientId, clientName: nm, serviceIds: ids, date: v.date, start: v.start, dur: Number(v.dur || 60), price: num(v.price), discount: num(v.discount), deposit: num(v.deposit), depositPaid: !!v.depositPaid, status: v.status, notes: v.notes || '', staffId: v.staffId || '', pkgUse: v.pkgUse || '', source: old.source || 'app' });
  if (base.depositPaid && !old.depositPaid) base.depositAt = today();
  if (isNew) base.createdAt = today();
  upsert('appts', base);
  const rep = Number(v.repeat || 0), times = Number(v.times || 1);
  if (isNew && rep && times > 1) { const g = uid(); base.repeatGroup = g; upsert('appts', base); for (let i = 1; i < times; i++) upsert('appts', Object.assign({}, base, { id: uid(), date: addDays(base.date, 7 * rep * i), depositPaid: false, deposit: 0, repeatGroup: g })); }
  closeModal(true); commit(isNew ? (rep && times > 1 ? `${times} horários agendados` : 'Agendado ✓') : 'Salvo');
  if (isNew) { const c = byId('clients', clientId); if (c && c.phone) setTimeout(() => openModal('Enviar confirmação?', `<p>Mandar a confirmação do horário para <b>${esc(c.name)}</b> pelo WhatsApp?</p>${base.deposit && !base.depositPaid ? '<p class="small muted">Inclui a cobrança do sinal por Pix.</p>' : ''}<div class="formacts"><button class="btn" data-act="close">Agora não</button><button class="btn wa" data-act="waAppt" data-id="${base.id}" data-tpl="${base.deposit && !base.depositPaid && S.studio.pixKey ? 'deposit' : 'confirm'}" data-mark="confirmSentAt" data-closeafter="1">${ic('wa')} Enviar</button></div>`), 250); }
}

/* ---------- agendamento: detalhes ---------- */
function openAppt(id) {
  const a = byId('appts', id); if (!a) return;
  if (a.kind === 'block') return openModal('Horário bloqueado', `<p><b>${esc(apptTitle(a))}</b><br>${fmtDL(a.date)} · ${a.start}–${apptEnd(a)}</p><div class="formacts"><button class="btn danger" data-act="delAppt" data-id="${a.id}">${ic('trash')} Desbloquear</button><button class="btn" data-act="editBlock" data-id="${a.id}">${ic('edit')} Editar</button></div>`);
  const c = byId('clients', a.clientId); const st = STATUS[a.status] || STATUS.agendado; const active = ['agendado', 'confirmado'].includes(a.status);
  const cp = a.pkgUse ? byId('cpkgs', a.pkgUse) : null;
  const prev = c ? lastDone(c.id, a.id) : null; const prevPh = prev ? L('photos').filter(p => p.apptId === prev.id && !p.issueId)[0] : null; const openIss = c ? L('issues').filter(i => i.clientId === c.id && i.status !== 'resolvido') : [];
  const brief = c && a.status !== 'concluido' ? `<div class="card flat" style="margin-bottom:12px;background:var(--roseSoft)"><b class="small" style="display:block;margin-bottom:6px">💡 Antes de atender</b>${prev ? `<div class="row" style="align-items:flex-start">${prevPh ? `<button class="ph" data-act="viewPhoto" data-id="${prevPh.id}" style="width:64px;height:64px;border-radius:12px;overflow:hidden;border:0;padding:0;flex-shrink:0"><img data-ph="${prevPh.id}" src="${photoSrc(prevPh)}" alt="" style="width:100%;height:100%;object-fit:cover"></button>` : ''}<div class="small"><b>Última vez (${fmtD(prev.date)}, há ${diffDays(prev.date, a.date)} dias):</b> ${esc(apptTitle(prev))}${prev.tech && techLine(prev.tech) ? '<br>🎨 ' + esc(techLine(prev.tech)) : ''}${prev.rating ? '<br>' + '★'.repeat(prev.rating) : ''}</div></div>` : '<div class="small">Primeira vez com você 🎉 — capriche nas boas-vindas e preencha a anamnese.</div>'}
    ${openIss.length ? `<div class="small" style="margin-top:6px;color:var(--warn)">⚠️ Ocorrência pendente: ${openIss.map(i => esc(i.type)).join(', ')}</div>` : ''}${c.talk ? `<div class="small" style="margin-top:6px">💬 ${esc(c.talk)}</div>` : ''}<div class="row wrap" style="gap:6px;margin-top:6px">${anamStatus(c)}</div></div>` : '';
  openModal(esc((c && c.name) || a.clientName || 'Atendimento'), `
    <div class="row" style="margin-bottom:12px"><span class="pill ${st[1]}">${st[0]}</span>${a.source === 'online' ? '<span class="pill info">pelo link</span>' : ''}${c && hasAnamAlert(c) ? `<span class="pill warn">${ic('alert')} anamnese com alerta</span>` : ''}</div>
    ${brief}<div class="card flat" style="margin-bottom:12px"><dl class="kv"><dt>Quando</dt><dd class="cap">${fmtDL(a.date)}</dd><dt>Horário</dt><dd>${a.start}–${apptEnd(a)} (${a.dur} min)</dd><dt>Serviço</dt><dd>${esc(apptTitle(a))}</dd><dt>Valor</dt><dd>${money(apptTotal(a))}${a.discount ? ` <span class="faint small">(−${money(a.discount)})</span>` : ''}</dd>${a.deposit ? `<dt>Sinal</dt><dd>${money(a.deposit)} ${a.depositPaid ? '<span class="pill ok">pago</span>' : '<span class="pill warn">pendente</span>'}</dd>` : ''}${cp ? `<dt>Pacote</dt><dd>${esc(cp.name)}</dd>` : ''}${a.pay ? `<dt>Recebido</dt><dd>${money(a.pay.amount)} · ${PAY[a.pay.method] || ''}</dd>` : ''}${a.fee ? `<dt>Multa</dt><dd>${money(a.fee)} ${a.feePaid ? '<span class="pill ok">paga</span>' : '<span class="pill bad">pendente</span>'}</dd>` : ''}${a.rating ? `<dt>Avaliação</dt><dd>${'★'.repeat(a.rating)}</dd>` : ''}${a.tech && techLine(a.tech) ? `<dt>Ficha técnica</dt><dd>${esc(techLine(a.tech))}</dd>` : ''}${c && c.phone ? `<dt>WhatsApp</dt><dd>${fmtPhone(c.phone)}</dd>` : ''}</dl>${a.notes ? `<div class="small" style="margin-top:10px;white-space:pre-wrap">📝 ${esc(a.notes)}</div>` : ''}${c && c.prefs ? `<div class="small muted" style="margin-top:6px;white-space:pre-wrap">💖 ${esc(c.prefs)}</div>` : ''}</div>
    ${active ? `<button class="btn rose block" data-act="concludeAppt" data-id="${a.id}">${ic('check')} Concluir e receber</button>` : ''}
    <div class="grid g2" style="margin-top:10px">
      ${c && c.phone ? `<button class="btn wa" data-act="waAppt" data-id="${a.id}" data-tpl="confirm" data-mark="confirmSentAt">${ic('wa')} Confirmação</button><button class="btn wa" data-act="waAppt" data-id="${a.id}" data-tpl="remind" data-mark="remindedAt">${ic('bell')} Lembrete</button>` : ''}
      ${a.deposit && !a.depositPaid && active ? `<button class="btn" data-act="waAppt" data-id="${a.id}" data-tpl="deposit">${ic('pix')} Cobrar sinal</button><button class="btn" data-act="payDeposit" data-id="${a.id}">${ic('check')} Sinal recebido</button>` : ''}
      ${active && a.status !== 'confirmado' ? `<button class="btn" data-act="setStatus" data-id="${a.id}" data-s="confirmado">${ic('check')} Marcar confirmado</button>` : ''}
      <button class="btn" data-act="editAppt" data-id="${a.id}">${ic('edit')} Editar / remarcar</button>
      ${active ? `<button class="btn" data-act="noShow" data-id="${a.id}">${ic('x')} Faltou</button><button class="btn" data-act="cancelAppt" data-id="${a.id}">${ic('x')} Cancelar</button>` : ''}
      ${a.status === 'concluido' ? `<button class="btn" data-act="receipt" data-id="${a.id}">${ic('receipt')} Recibo</button>${c && c.phone ? `<button class="btn wa" data-act="waAppt" data-id="${a.id}" data-tpl="thanks">${ic('heart')} Agradecer / avaliação</button>` : ''}` : ''}
      ${a.status !== 'agendado' && a.status !== 'confirmado' ? `<button class="btn" data-act="setStatus" data-id="${a.id}" data-s="agendado">${ic('repeat')} Reabrir</button>` : ''}
      <button class="btn" data-act="ics" data-id="${a.id}">${ic('cal')} Calendário</button>
      ${c ? `<a class="btn" href="#/cliente/${c.id}" data-act="closeAll">${ic('users')} Ficha da cliente</a>` : ''}
      ${a.status === 'concluido' ? `<label class="btn">${ic('image')} Fotos<input type="file" accept="image/*" multiple hidden data-upload="appt" data-appt="${a.id}" data-client="${a.clientId}"></label>` : ''}
    </div>
    ${(() => { const ph = L('photos').filter(p => p.apptId === a.id && !p.issueId); const ni = L('issues').filter(i => i.apptId === a.id).length; return (ni ? `<div class="warnbox" style="margin-top:12px">${ic('alert')} ${ni} ocorrência(s) registrada(s) depois deste atendimento</div>` : '') + (ph.length ? `<div class="photos" style="margin-top:12px">${ph.map(p => `<button class="ph" data-act="viewPhoto" data-id="${p.id}"><img data-ph="${p.id}" src="${photoSrc(p)}" alt=""></button>`).join('')}</div>` : ''); })()}`);
}

/* ---------- concluir ---------- */
function openConclude(id) {
  const a = byId('appts', id); if (!a) return; const c = byId('clients', a.clientId);
  const lo = c ? loyaltyCount(c.id) : null; const cps = c ? L('cpkgs').filter(p => p.clientId === c.id && p.used < p.total) : [];
  const total = apptTotal(a);
  openModal('Concluir atendimento', `<form data-form="conclude" data-id="${a.id}">
    <p class="muted" style="margin-top:0">${esc((c && c.name) || a.clientName)} · ${esc(apptTitle(a))}</p>
    ${lo && lo.done >= lo.every ? `<label class="check okbox" style="padding:10px 12px"><input type="checkbox" name="loyalty"> 🎉 Usar prêmio fidelidade: ${esc(S.cfg.loyalty.reward)}</label>` : ''}
    ${cps.length ? `<label class="field"><span>Usar sessão de pacote</span><select class="input" name="pkgUse" data-live="concPkg"><option value="">Não</option>${cps.map(p => `<option value="${p.id}" ${a.pkgUse === p.id ? 'selected' : ''}>${esc(p.name)} (${p.total - p.used} restante)</option>`).join('')}</select></label>` : ''}
    <div class="f2"><label class="field"><span>Valor total recebido (R$)</span><input class="input" name="amount" inputmode="decimal" value="${a.pkgUse ? 0 : total}" required></label><label class="field"><span>Forma de pagamento</span><select class="input" name="method">${Object.entries(PAY).map(([k, t]) => `<option value="${k}" ${(a.pkgUse ? 'pacote' : 'pix') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    ${a.deposit && a.depositPaid ? `<div class="infobox">O valor total inclui o sinal de ${money(a.deposit)} já pago. Falta receber ${money(Math.max(0, total - a.deposit))}.</div>` : ''}
    <label class="field"><span>Avaliação da cliente (opcional)</span><div class="seg" id="stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-act="star" data-n="${n}">${'★'.repeat(n)}</button>`).join('')}</div><input type="hidden" name="rating" value=""></label>
    ${(() => { const t = a.tech || (c && (lastDone(c.id, a.id) || {}).tech) || {}; const sel = (n, opts, v) => `<select class="input" name="${n}"><option value=""></option>${opts.map(o => `<option ${v === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
      return `<div class="section-t" style="margin-top:6px">Ficha técnica ${a.tech ? '' : (t.shape || t.color ? '<span class="tiny" style="text-transform:none;letter-spacing:0">(preenchida com a última vez)</span>' : '')}</div>
      <div class="f2"><label class="field"><span>Técnica</span>${sel('t_technique', TECHS, t.technique)}</label><label class="field"><span>Formato</span>${sel('t_shape', SHAPES, t.shape)}</label></div>
      <div class="f2"><label class="field"><span>Comprimento</span>${sel('t_length', LENGTHS, t.length)}</label><label class="field"><span>Cor / código</span><input class="input" name="t_color" value="${esc(t.color || '')}" placeholder="Ex.: nude 23"></label></div>
      <div class="f2"><label class="field"><span>Marca / produto</span><input class="input" name="t_brand" value="${esc(t.brand || '')}"></label><label class="field"><span>Nail art feita</span><input class="input" name="t_art" value="${esc(a.tech ? (t.art || '') : '')}" placeholder="Ex.: francesinha, 2 pedrarias"></label></div>
      <div class="f2"><label class="field"><span>Tempo real (min)</span><input class="input" type="number" name="t_real" value="${a.tech && a.tech.realMin || a.dur}"></label><label class="field"><span>Atraso da cliente (min)</span><input class="input" type="number" name="t_late" min="0" value="${a.tech && a.tech.late || ''}" placeholder="0"></label></div>`; })()}
    <label class="field"><span>Anotações do atendimento</span><textarea class="input" name="notes" placeholder="Observações, produtos, o que conversaram…">${esc(a.notes || '')}</textarea></label>
    <label class="field"><span>Fotos do trabalho</span><input class="input" type="file" name="photos" accept="image/*" multiple></label>
    <label class="check"><input type="checkbox" name="portfolio" checked> Colocar as fotos no portfólio</label>
    ${c && c.phone ? `<label class="field"><span>Ao concluir, abrir WhatsApp com</span><select class="input" name="msg"><option value="aftercare">Cuidados pós-atendimento</option><option value="thanks">Agradecimento + pedido de avaliação</option><option value="">Nada</option></select></label>` : ''}
    <div class="formacts"><button type="button" class="btn" data-act="close">Voltar</button><button class="btn rose">${ic('check')} Concluir</button></div></form>`);
}
async function saveConclude(f) {
  const a = byId('appts', f.dataset.id); const v = fd(f); const c = byId('clients', a.clientId);
  const pk = v.pkgUse ? byId('cpkgs', v.pkgUse) : null;
  if (pk && !(a.pkgCounted && a.pkgUse === pk.id)) { pk.used = Math.min(pk.total, pk.used + 1); upsert('cpkgs', pk); a.pkgCounted = true; }
  Object.assign(a, { status: 'concluido', pay: { amount: num(v.amount), method: pk ? 'pacote' : v.method, at: today() }, rating: Number(v.rating || 0) || a.rating || 0, notes: v.notes || '', pkgUse: pk ? pk.id : a.pkgUse, loyaltyUsed: !!v.loyalty || a.loyaltyUsed, tech: { technique: v.t_technique || '', shape: v.t_shape || '', length: v.t_length || '', color: v.t_color || '', brand: v.t_brand || '', art: v.t_art || '', realMin: Number(v.t_real || 0), late: Number(v.t_late || 0) } });
  if (a.deposit && !a.depositPaid) { a.depositPaid = true; a.depositAt = today(); }
  upsert('appts', a);
  const files = f.elements.photos.files;
  if (files && files.length) { toast('Salvando fotos…'); for (const file of files) { try { await addPhoto(file, { clientId: a.clientId, apptId: a.id, portfolio: !!v.portfolio, date: a.date }); } catch (e) { console.error(e); } } }
  closeModal(true); commit('Atendimento concluído 💅');
  if (v.msg && c) openWa(c.phone, fillTpl(v.msg, apptVars(a)));
}

/* ---------- bloqueio ---------- */
function blockForm(a, isNew) {
  return `<form data-form="block" data-id="${a.id}" data-new="${isNew ? 1 : ''}"><label class="field"><span>Motivo</span><input class="input" name="label" value="${esc(a.blockLabel || '')}" placeholder="Folga, curso, médico, almoço…"></label>
    <div class="f3"><label class="field"><span>Data</span><input class="input" type="date" name="date" value="${a.date}" required></label><label class="field"><span>De</span><input class="input" type="time" name="start" value="${a.start}" required></label><label class="field"><span>Até</span><input class="input" type="time" name="end" value="${apptEnd(a)}" required></label></div>
    ${isNew ? `<div class="f2"><label class="check"><input type="checkbox" name="allday"> Dia inteiro</label><label class="field"><span>Repetir por (dias seguidos)</span><input class="input" type="number" name="days" min="1" max="60" value="1"></label></div>` : ''}
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delAppt" data-id="${a.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar bloqueio</button></div></form>`;
}
function saveBlock(f) {
  const v = fd(f); const oh = openHours(v.date) || ['07:00', '20:00']; const s = v.allday ? oh[0] : v.start, e = v.allday ? oh[1] : v.end;
  const dur = Math.max(5, toMin(e) - toMin(s)); const n = Number(v.days || 1);
  for (let i = 0; i < n; i++) { const d = addDays(v.date, i); const oo = openHours(d) || oh; upsert('appts', { id: i ? uid() : f.dataset.id, kind: 'block', blockLabel: v.label || 'Bloqueado', date: d, start: v.allday ? oo[0] : s, dur: v.allday ? toMin(oo[1]) - toMin(oo[0]) : dur, status: 'agendado' }); }
  closeModal(true); commit('Horário bloqueado');
}

/* ---------- cliente: formulário ---------- */
function clientForm(c, isNew) {
  return `<form data-form="client" data-id="${c.id}" data-new="${isNew ? 1 : ''}">
    <label class="field"><span>Nome</span><input class="input" name="name" value="${esc(c.name || '')}" required autocomplete="off"></label>
    <div class="f2"><label class="field"><span>WhatsApp</span><input class="input" name="phone" inputmode="tel" value="${esc(c.phone || '')}" placeholder="(63) 9…"></label><label class="field"><span>Aniversário</span><input class="input" type="date" name="birth" value="${esc(c.birth && c.birth.length === 10 ? c.birth : '')}"></label></div>
    <div class="f2"><label class="field"><span>Instagram</span><input class="input" name="insta" value="${esc(c.insta || '')}" placeholder="@"></label><label class="field"><span>E-mail</span><input class="input" type="email" name="email" value="${esc(c.email || '')}"></label></div>
    <div class="f2"><label class="field"><span>Como conheceu</span><select class="input" name="origin"><option value=""></option>${ORIGINS.map(o => `<option ${c.origin === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label><label class="field"><span>Etiquetas (vírgula)</span><input class="input" name="tags" value="${esc((c.tags || []).join(', '))}" placeholder="noiva, alongamento…"></label></div>
    <label class="field"><span>Preferências (formato, comprimento, cores…)</span><textarea class="input" name="prefs">${esc(c.prefs || '')}</textarea></label>
    <label class="field"><span>Para lembrar na conversa (filhos, trabalho, viagem, gostos…)</span><textarea class="input" name="talk" placeholder="Ex.: casamento da irmã em março; tem um gato chamado Tom">${esc(c.talk || '')}</textarea></label>
    <label class="field"><span>Observações</span><textarea class="input" name="notes">${esc(c.notes || '')}</textarea></label>
    <label class="check"><input type="checkbox" name="vip" ${c.vip ? 'checked' : ''}> Cliente VIP ⭐</label>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delClient" data-id="${c.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar</button></div></form>`;
}
function saveClient(f) {
  const v = fd(f); const old = byId('clients', f.dataset.id) || { createdAt: today() };
  const phoneDup = v.phone && L('clients').find(c => c.id !== f.dataset.id && digits(c.phone).slice(-9) === digits(v.phone).slice(-9) && digits(v.phone).length >= 8);
  const c = upsert('clients', Object.assign({}, old, { id: f.dataset.id, name: v.name.trim(), phone: v.phone || '', birth: v.birth || '', insta: (v.insta || '').replace(/^@/, ''), email: v.email || '', origin: v.origin || '', tags: (v.tags || '').split(',').map(s => s.trim()).filter(Boolean), prefs: v.prefs || '', notes: v.notes || '', talk: v.talk || '', vip: !!v.vip }));
  closeModal(true); commit(phoneDup ? 'Salvo — atenção: ' + phoneDup.name + ' tem o mesmo telefone' : 'Cliente salva');
  if (f.dataset.new) go('#/cliente/' + c.id);
}

/* ---------- anamnese ---------- */
function openAnamnese(id) {
  const c = byId('clients', id); const a = c.anam || {};
  openModal('Ficha de anamnese', `<form data-form="anam" data-id="${c.id}"><p class="small muted" style="margin-top:0">${esc(c.name)} — responda junto com a cliente.</p>
    ${ANAM_Q.map(([k, q]) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="small" style="margin-bottom:6px">${q}</div><div class="seg"><label style="display:contents"><input type="radio" name="${k}" value="nao" ${a[k] !== 'sim' ? 'checked' : ''} hidden><button type="button" class="${a[k] !== 'sim' ? 'on' : ''}" data-act="radio" data-n="${k}" data-v="nao">Não</button></label><label style="display:contents"><input type="radio" name="${k}" value="sim" ${a[k] === 'sim' ? 'checked' : ''} hidden><button type="button" class="${a[k] === 'sim' ? 'on' : ''}" data-act="radio" data-n="${k}" data-v="sim">Sim</button></label></div></div>`).join('')}
    <label class="field" style="margin-top:12px"><span>Detalhes (alergias, medicamentos, observações)</span><textarea class="input" name="details">${esc(a.details || '')}</textarea></label>
    <p class="small muted">Declaro que as informações acima são verdadeiras e estou ciente dos cuidados pós-atendimento.</p>
    <div class="field"><span>Assinatura da cliente</span><canvas class="sig" id="sig" width="600" height="170"></canvas><button type="button" class="btn sm ghost" data-act="sigClear">Limpar assinatura</button></div>
    <div class="formacts"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri">Salvar ficha</button></div></form>`, { after: el => setupSig($('#sig', el), a.sig) });
}
function setupSig(cv, existing) {
  const ctx = cv.getContext('2d'); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.strokeStyle = '#1a1210'; cv.dataset.dirty = '';
  if (existing) { const i = new Image(); i.onload = () => ctx.drawImage(i, 0, 0, cv.width, cv.height); i.src = existing; cv.dataset.dirty = '1'; }
  let drawing = false; const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener('pointerdown', e => { drawing = true; cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drawing) return; ctx.lineTo(...pos(e)); ctx.stroke(); cv.dataset.dirty = '1'; e.preventDefault(); });
  cv.addEventListener('pointerup', () => drawing = false); cv.addEventListener('pointercancel', () => drawing = false);
}

/* ---------- fotos da unha feita ---------- */
function apptOptions(cid, sel) { return doneAppts(cid).map(a => `<option value="${a.id}" data-date="${a.date}" ${sel === a.id ? 'selected' : ''}>${fmtDY(a.date)} — ${esc(apptTitle(a))}</option>`).join(''); }
function openNailPhotos(cid) {
  const last = doneAppts(cid)[0];
  openModal('Foto da unha feita', `<form data-form="nailPhotos" data-client="${cid}">
    <label class="field"><span>Fotos (pode escolher várias ou tirar na hora)</span><input class="input" type="file" name="files" accept="image/*" multiple required></label>
    <label class="field"><span>Atendimento</span><select class="input" name="apptId" data-sync-date><option value="">Sem vincular</option>${apptOptions(cid, last && last.id)}</select></label>
    <div class="f2"><label class="field"><span>Data</span><input class="input" type="date" name="date" value="${last ? last.date : today()}" required></label><label class="field"><span>Momento</span><select class="input" name="stage"><option value="depois">Depois (resultado)</option><option value="antes">Antes</option></select></label></div>
    <label class="field"><span>Legenda (cor, formato…)</span><input class="input" name="caption" placeholder="Ex.: amendoado nude"></label>
    <label class="check"><input type="checkbox" name="portfolio"> Também colocar no portfólio</label>
    <div class="formacts"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri">${ic('image')} Salvar fotos</button></div></form>`);
}
/* ---------- ocorrências ---------- */
function openIssue(i, isNew) {
  const c = byId('clients', i.clientId); const ph = isNew ? [] : L('photos').filter(p => p.issueId === i.id);
  openModal(isNew ? 'Registrar ocorrência' : 'Ocorrência', `<form data-form="issue" data-id="${i.id}" data-client="${i.clientId}" data-new="${isNew ? 1 : ''}" data-live="issue">
    <p class="small muted" style="margin-top:0">${esc(c ? c.name : '')}</p>
    <label class="field"><span>Atendimento em que a unha foi feita</span><select class="input" name="apptId"><option value="">Não vincular</option>${apptOptions(i.clientId, i.apptId)}</select></label>
    <div class="f2"><label class="field"><span>Quando percebeu o problema</span><input class="input" type="date" name="date" value="${i.date}" required></label><label class="field"><span>O que aconteceu</span><select class="input" name="type">${ISSUE_TYPES.map(t => `<option ${i.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <div id="issinfo"></div>
    <label class="field"><span>Qual(is) unha(s)</span><input class="input" name="nail" value="${esc(i.nail || '')}" placeholder="Ex.: anelar da mão direita"></label>
    <label class="field"><span>Descrição</span><textarea class="input" name="desc" placeholder="Como aconteceu, o que a cliente contou…">${esc(i.desc || '')}</textarea></label>
    ${ph.length ? `<div class="field"><span>Fotos já salvas</span>${photoGrid(ph)}</div>` : ''}
    <label class="field"><span>${ph.length ? 'Adicionar mais fotos' : 'Fotos do problema'}</span><input class="input" type="file" name="files" accept="image/*" multiple></label>
    <div class="f2"><label class="field"><span>Situação</span><select class="input" name="status">${Object.entries(ISSUE_ST).map(([k, [t]]) => `<option value="${k}" ${i.status === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="field"><span>Como foi resolvido</span><input class="input" name="resolution" value="${esc(i.resolution || '')}" placeholder="Ex.: reparo grátis"></label></div>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delIssue" data-id="${i.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar ocorrência</button></div></form>`, { after: el => liveIssue($('form', el)) });
}
function liveIssue(f) {
  const a = f.elements.apptId.value ? byId('appts', f.elements.apptId.value) : null; const box = $('#issinfo', f);
  if (!a || !f.elements.date.value) { box.innerHTML = ''; return; }
  const d = diffDays(a.date, f.elements.date.value); const w = Number(S.cfg.warrantyDays || 0);
  box.innerHTML = d < 0 ? `<div class="warnbox">A data do problema é anterior ao atendimento.</div>` : `<div class="${d <= w ? 'okbox' : 'infobox'}">${ic('clock')} Aconteceu <b>${d} dia(s)</b> depois do atendimento de ${fmtD(a.date)} — ${d <= w ? `dentro da garantia de ${w} dia(s)` : `fora da garantia de ${w} dia(s)`}.</div>`;
}

/* ---------- serviços ---------- */
function serviceForm(s, isNew) {
  return `<form data-form="service" data-id="${s.id}" data-new="${isNew ? 1 : ''}">
    <label class="field"><span>Nome do serviço</span><input class="input" name="name" value="${esc(s.name || '')}" required></label>
    <div class="f2"><label class="field"><span>Categoria</span><input class="input" name="cat" value="${esc(s.cat || '')}" list="cats"><datalist id="cats">${[...new Set(L('services').map(x => x.cat))].map(c => `<option>${esc(c)}</option>`).join('')}</datalist></label><label class="field"><span>Cor na agenda</span><select class="input" name="color">${COLORS.map(c => `<option value="${c}" ${s.color === c ? 'selected' : ''} style="color:${c}">● ${c}</option>`).join('')}</select></label></div>
    <div class="f3"><label class="field"><span>Preço (R$)</span><input class="input" name="price" inputmode="decimal" value="${s.price || ''}" required></label><label class="field"><span>Duração (min)</span><input class="input" type="number" name="dur" min="5" step="5" value="${s.dur || 60}" required></label><label class="field"><span>Retorno (dias)</span><input class="input" type="number" name="returnDays" min="0" value="${s.returnDays || 0}"></label></div>
    <label class="field"><span>Sinal exigido (%)</span><input class="input" type="number" name="depositPct" min="0" max="100" value="${s.depositPct || 0}"></label>
    <label class="field"><span>Descrição (aparece no link)</span><textarea class="input" name="desc">${esc(s.desc || '')}</textarea></label>
    <label class="check"><input type="checkbox" name="online" ${s.online !== false ? 'checked' : ''}> Mostrar no link de agendamento</label>
    <label class="check"><input type="checkbox" name="active" ${s.active !== false ? 'checked' : ''}> Serviço ativo</label>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delService" data-id="${s.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar</button></div></form>`;
}
function priceCalc() {
  openModal('Calculadora de preço', `<form data-live="calc" onsubmit="return false"><p class="small muted" style="margin-top:0">Descubra quanto cobrar sem ter prejuízo.</p>
    <div class="f2"><label class="field"><span>Material gasto por atendimento (R$)</span><input class="input" name="mat" inputmode="decimal" value="18"></label><label class="field"><span>Tempo do serviço (min)</span><input class="input" type="number" name="min" value="150"></label></div>
    <div class="f2"><label class="field"><span>Custos fixos por mês (R$)</span><input class="input" name="fix" inputmode="decimal" value="600"></label><label class="field"><span>Horas atendendo por mês</span><input class="input" type="number" name="hrs" value="120"></label></div>
    <div class="f2"><label class="field"><span>Quanto quer ganhar por hora (R$)</span><input class="input" name="hour" inputmode="decimal" value="40"></label><label class="field"><span>Taxa da maquininha (%)</span><input class="input" name="fee" inputmode="decimal" value="3"></label></div>
    <div class="card hero" id="calcout"></div></form>`, { after: el => liveCalc($('form', el)) });
}
function liveCalc(f) {
  const v = k => num(f.elements[k].value); const h = v('min') / 60; const fixH = v('hrs') ? v('fix') / v('hrs') : 0;
  const cost = v('mat') + fixH * h; const labor = v('hour') * h; const price = (cost + labor) / (1 - v('fee') / 100);
  $('#calcout', f).innerHTML = `<div class="kpi" style="padding:0"><div class="l">Preço sugerido</div><div class="v goldtxt" style="font-size:32px">${money(Math.ceil(price / 5) * 5)}</div><div class="s muted">Custo real ${money(cost)} · seu ganho ${money(labor)} · taxa ${money(price - cost - labor)}</div><div class="s muted" style="margin-top:6px">Preço mínimo (só cobre custos): ${money(cost / (1 - v('fee') / 100))}</div></div>`;
}

/* ---------- pacotes ---------- */
function pkgForm(p, isNew) {
  return `<form data-form="pkg" data-id="${p.id}" data-new="${isNew ? 1 : ''}"><label class="field"><span>Nome</span><input class="input" name="name" value="${esc(p.name || '')}" placeholder="Ex.: 4 manutenções" required></label>
    <label class="field"><span>Serviço</span><select class="input" name="serviceId">${L('services').filter(s => !s.hidden).map(s => `<option value="${s.id}" ${p.serviceId === s.id ? 'selected' : ''}>${esc(s.name)} (${money(s.price)})</option>`).join('')}</select></label>
    <div class="f3"><label class="field"><span>Sessões</span><input class="input" type="number" name="sessions" min="2" value="${p.sessions || 4}"></label><label class="field"><span>Preço (R$)</span><input class="input" name="price" inputmode="decimal" value="${p.price || ''}" required></label><label class="field"><span>Validade (dias)</span><input class="input" type="number" name="validDays" min="0" value="${p.validDays || 120}"></label></div>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delPkg" data-id="${p.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar</button></div></form>`;
}
function sellPkgForm(clientId) {
  if (!L('pkgs').length) { toast('Crie primeiro um modelo de pacote'); go('#/pacotes'); return; }
  openModal('Vender pacote', `<form data-form="sellPkg">${clientPicker(clientId)}<label class="field"><span>Pacote</span><select class="input" name="pkgId">${L('pkgs').map(p => `<option value="${p.id}">${esc(p.name)} — ${money(p.price)}</option>`).join('')}</select></label>
    <div class="f2"><label class="field"><span>Forma de pagamento</span><select class="input" name="method">${Object.entries(PAY).filter(([k]) => k !== 'pacote').map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label><label class="check" style="margin-top:22px"><input type="checkbox" name="paid" checked> Já pago</label></div>
    <div class="formacts"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn pri">Vender</button></div></form>`);
}

/* ---------- despesas/entradas ---------- */
function txForm(t, isNew) {
  const out = t.type === 'out';
  return `<form data-form="tx" data-id="${t.id}" data-new="${isNew ? 1 : ''}" data-type="${t.type}">
    <div class="f2"><label class="field"><span>Valor (R$)</span><input class="input" name="amount" inputmode="decimal" value="${t.amount || ''}" required></label><label class="field"><span>Data</span><input class="input" type="date" name="date" value="${t.date}" required></label></div>
    <label class="field"><span>Descrição</span><input class="input" name="desc" value="${esc(t.desc || '')}" placeholder="${out ? 'Ex.: Kit gel, aluguel…' : 'Ex.: venda de produto'}"></label>
    <div class="f2">${out ? `<label class="field"><span>Categoria</span><select class="input" name="cat">${EXP_CATS.map(c => `<option ${t.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>` : `<label class="field"><span>Categoria</span><input class="input" name="cat" value="${esc(t.cat || 'Outras entradas')}"></label>`}<label class="field"><span>Forma</span><select class="input" name="method">${Object.entries(PAY).filter(([k]) => k !== 'pacote').map(([k, l]) => `<option value="${k}" ${t.method === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${out ? `<label class="check"><input type="checkbox" name="fixed" ${t.fixed ? 'checked' : ''}> Despesa fixa</label><label class="check"><input type="checkbox" name="recurring" ${t.recurring ? 'checked' : ''}> Repete todo mês (lança automaticamente)</label>` : ''}
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delTx" data-id="${t.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar</button></div></form>`;
}

/* ---------- produto / espera / equipe ---------- */
function productForm(p, isNew) {
  return `<form data-form="product" data-id="${p.id}" data-new="${isNew ? 1 : ''}"><label class="field"><span>Produto</span><input class="input" name="name" value="${esc(p.name || '')}" required></label>
    <div class="f2"><label class="field"><span>Categoria</span><input class="input" name="cat" value="${esc(p.cat || '')}" list="pcats" placeholder="Gel, tips, lixas…"><datalist id="pcats">${['Gel', 'Tips', 'Base/Top', 'Esmaltes', 'Lixas', 'Descartáveis', 'Decoração', 'Limpeza'].map(c => `<option>${c}</option>`).join('')}</datalist></label><label class="field"><span>Unidade</span><input class="input" name="unit" value="${esc(p.unit || 'un')}"></label></div>
    <div class="f3"><label class="field"><span>Quantidade</span><input class="input" type="number" name="qty" step="any" value="${p.qty || 0}"></label><label class="field"><span>Mínimo</span><input class="input" type="number" name="min" step="any" value="${p.min || 1}"></label><label class="field"><span>Custo/un (R$)</span><input class="input" name="cost" inputmode="decimal" value="${p.cost || ''}"></label></div>
    <label class="field"><span>Fornecedor / link de compra</span><input class="input" name="supplier" value="${esc(p.supplier || '')}"></label>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delProduct" data-id="${p.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar</button></div></form>`;
}
function waitForm(w, isNew) {
  return `<form data-form="wait" data-id="${w.id}" data-new="${isNew ? 1 : ''}">${clientPicker(w.clientId, w.name, w.phone)}<label class="field"><span>Serviço</span><select class="input" name="serviceId"><option value="">Qualquer</option>${L('services').filter(s => !s.hidden).map(s => `<option value="${s.id}" ${w.serviceId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Preferência de dia/horário</span><input class="input" name="pref" value="${esc(w.pref || '')}" placeholder="Ex.: sábado de manhã"></label>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delWait" data-id="${w.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar</button></div></form>`;
}
function staffForm(s, isNew) {
  return `<form data-form="staff" data-id="${s.id}" data-new="${isNew ? 1 : ''}"><label class="field"><span>Nome</span><input class="input" name="name" value="${esc(s.name || '')}" required></label><div class="f2"><label class="field"><span>Comissão (%)</span><input class="input" type="number" name="commission" min="0" max="100" value="${s.commission || 40}"></label><label class="field"><span>Cor</span><select class="input" name="color">${COLORS.map(c => `<option value="${c}" ${s.color === c ? 'selected' : ''}>● ${c}</option>`).join('')}</select></label></div>
    <div class="formacts">${isNew ? '' : `<button type="button" class="btn danger" data-act="delStaff" data-id="${s.id}">${ic('trash')}</button>`}<button class="btn pri">Salvar</button></div></form>`;
}

/* ---------- campanhas ---------- */
function bulkMsg(seg) {
  const t = today(); const mm = t.slice(5, 7);
  const sets = { aniver: [L('clients').filter(c => (birthdayMD(c) || '').slice(0, 2) === mm), 'birthday'], manut: [maintenanceDue(), 'maintenance'], sumidas: [missingClients(), 'comeback'], vip: [L('clients').filter(c => c.vip), null], todas: [L('clients'), null] };
  const [cs, tk] = sets[seg] || sets.todas; const list = cs.filter(c => c.phone);
  openModal('Enviar mensagens', `<label class="field"><span>Mensagem</span><select class="input" id="bulktpl">${Object.keys(DEFAULT_TPL).filter(k => !['confirm', 'remind', 'deposit', 'noshow', 'request_ok', 'request_no', 'waitlist'].includes(k)).map(k => `<option value="${k}" ${k === tk ? 'selected' : ''}>${TPL_NAMES[k]}</option>`).join('')}<option value="_custom" ${!tk ? 'selected' : ''}>Mensagem personalizada</option></select></label>
    <label class="field" id="bulkcustom"><span>Texto (use {primeiro_nome})</span><textarea class="input" id="bulktext">Oi, {primeiro_nome}! 💅 </textarea></label>
    <p class="small muted">${list.length} cliente(s) com WhatsApp. Toque em cada uma para abrir a conversa com o texto pronto.</p>
    <div class="list">${list.map(c => `<div class="li"><div class="av">${initials(c.name)}</div><div class="grow"><div class="t">${esc(c.name)}</div><div class="sub">${fmtPhone(c.phone)}</div></div><button class="btn sm wa" data-act="bulkSend" data-id="${c.id}">${ic('wa')} Enviar</button></div>`).join('') || '<div class="empty">Nenhuma cliente com WhatsApp neste grupo.</div>'}</div>`, { after: el => { const s = $('#bulktpl', el); const upd = () => $('#bulkcustom', el).classList.toggle('hide', s.value !== '_custom'); s.onchange = upd; upd(); } });
}

/* ---------- recibo ---------- */
function openReceipt(id) {
  const a = byId('appts', id); const c = byId('clients', a.clientId); const st = S.studio; const amt = a.pay ? a.pay.amount : apptTotal(a);
  const ss = apptSvcs(a);
  const txt = `*${st.name}*\nRecibo de atendimento\n\nCliente: ${(c && c.name) || a.clientName}\nData: ${fmtDY(a.date)}\n${ss.map(s => `• ${s.name} — ${money(s.price)}`).join('\n')}${a.discount ? `\nDesconto: −${money(a.discount)}` : ''}\n*Total pago: ${money(amt)}* (${PAY[(a.pay || {}).method] || ''})\n\nObrigada pela preferência! 💅`;
  openModal('Recibo', `<div class="receipt printable"><h2>${esc(st.name)}</h2><div class="center small" style="color:#7a6a64">${esc(st.address || '')}${st.insta ? ' · @' + esc(st.insta) : ''}</div><div class="center" style="margin-top:14px;font-weight:700;letter-spacing:.1em;font-size:12px">RECIBO</div>
    <p>Recebi de <b>${esc((c && c.name) || a.clientName)}</b> o valor de <b>${money(amt)}</b> referente aos serviços abaixo, realizados em ${fmtDY(a.date)}.</p>
    <table>${ss.map(s => `<tr><td>${esc(s.name)}</td><td style="text-align:right">${money(s.price)}</td></tr>`).join('')}${a.discount ? `<tr><td>Desconto</td><td style="text-align:right">−${money(a.discount)}</td></tr>` : ''}<tr><td><b>Total</b></td><td style="text-align:right"><b>${money(amt)}</b></td></tr><tr><td>Forma de pagamento</td><td style="text-align:right">${PAY[(a.pay || {}).method] || '—'}</td></tr></table>
    <p style="margin-top:28px;text-align:center">_______________________________<br>${esc(st.pixName || st.pro)}<br><span style="font-size:12px;color:#7a6a64">${esc(st.name)} · ${fmtDY(today())}</span></p></div>
    <div class="formacts"><button class="btn" data-act="print">${ic('receipt')} Imprimir / PDF</button>${c && c.phone ? `<button class="btn wa" data-act="waRaw" data-phone="${esc(c.phone)}" data-text="${esc(txt)}">${ic('wa')} Enviar</button>` : `<button class="btn" data-act="shareText" data-text="${esc(txt)}">${ic('share')} Compartilhar</button>`}</div>`);
}

/* ---------- foto ---------- */
function viewPhoto(id) {
  const p = byId('photos', id); if (!p) return; const c = byId('clients', p.clientId);
  openModal('Foto', `<div class="viewer"><img data-ph="${p.id}" src="${photoSrc(p)}" alt=""></div><p class="small muted">${fmtDY(p.date)}${c ? ' · ' + esc(c.name) : ''}</p>
    ${p.issueId ? '<span class="pill warn">foto de ocorrência</span>' : `<label class="check"><input type="checkbox" data-act="togglePortfolio" data-id="${p.id}" ${p.portfolio ? 'checked' : ''}> Mostrar no portfólio</label>`}
    <div class="formacts"><button class="btn danger" data-act="delPhoto" data-id="${p.id}">${ic('trash')}</button><button class="btn" data-act="sharePhoto" data-id="${p.id}">${ic('share')} Compartilhar / salvar</button></div>`);
}

/* ---------- ações (cliques) ---------- */
const ACT = {
  back: () => history.length > 1 ? history.back() : go('#/hoje'),
  close: () => closeModal(), closeAll: () => closeModal(true),
  ovClose: (d, el, e) => { if (e.target === el) closeModal(); },
  confirmYes: () => { const cb = CONFIRM_CB; CONFIRM_CB = null; closeModal(); cb && cb(); },
  newAppt: d => openNewAppt({ d: d.d, t: d.t, client: d.client }),
  newClient: () => openModal('Nova cliente', clientForm({ id: uid() }, true), { focus: true }),
  editClient: d => openModal('Editar cliente', clientForm(byId('clients', d.id), false)),
  delClient: d => confirmBox('Excluir esta cliente? Os atendimentos dela continuam no histórico do caixa.', () => { remove('clients', d.id); closeModal(true); commit('Cliente excluída'); go('#/clientes'); }, 'Excluir'),
  newBlock: d => { const day = d.d || V.q.d || today(); openModal('Bloquear horário', blockForm({ id: uid(), date: day, start: '12:00', dur: 60 }, true)); },
  editBlock: d => { closeModal(); openModal('Editar bloqueio', blockForm(byId('appts', d.id), false)); },
  openAppt: d => openAppt(d.id),
  editAppt: d => { const a = byId('appts', d.id); closeModal(true); openModal('Editar agendamento', apptForm(a, false), { after: el => liveAppt($('form', el)) }); },
  delAppt: d => confirmBox('Excluir este horário da agenda?', () => { remove('appts', d.id); closeModal(true); commit('Excluído'); }, 'Excluir'),
  pickSlot: (d, el) => { const f = el.closest('form'); f.elements.start.value = d.t; liveAppt(f); },
  concludeAppt: d => { closeModal(true); openConclude(d.id); },
  setStatus: d => { const a = byId('appts', d.id); a.status = d.s; if (d.s === 'agendado') { if (a.pkgCounted && a.pkgUse) { const p = byId('cpkgs', a.pkgUse); if (p) { p.used = Math.max(0, p.used - 1); upsert('cpkgs', p); } a.pkgCounted = false; } delete a.pay; } upsert('appts', a); closeModal(true); commit(STATUS[d.s][0]); },
  noShow: d => { const a = byId('appts', d.id); closeModal(true); openModal('Registrar falta', `<form data-form="noshow" data-id="${a.id}"><p class="muted" style="margin-top:0">A cliente não veio e não avisou.</p>${a.deposit && a.depositPaid ? `<label class="check"><input type="checkbox" name="keep" checked> Reter o sinal de ${money(a.deposit)} (entra no caixa)</label>` : ''}<label class="field"><span>Multa a cobrar (R$, opcional)</span><input class="input" name="fee" inputmode="decimal" value=""></label><label class="check"><input type="checkbox" name="msg" checked> Abrir WhatsApp com mensagem para remarcar</label><div class="formacts"><button type="button" class="btn" data-act="close">Voltar</button><button class="btn danger">Registrar falta</button></div></form>`); },
  cancelAppt: d => { const a = byId('appts', d.id); closeModal(true); openModal('Cancelar horário', `<form data-form="cancel" data-id="${a.id}">${a.deposit && a.depositPaid ? `<label class="check"><input type="checkbox" name="keep"> Reter o sinal de ${money(a.deposit)} (cancelou em cima da hora)</label>` : ''}<label class="field"><span>Motivo (opcional)</span><input class="input" name="reason"></label>${L('wait').length ? `<label class="check"><input type="checkbox" name="wait" checked> Avisar a lista de espera sobre a vaga</label>` : ''}<div class="formacts"><button type="button" class="btn" data-act="close">Voltar</button><button class="btn danger">Cancelar horário</button></div></form>`); },
  payDeposit: d => { const a = byId('appts', d.id); a.depositPaid = true; a.depositAt = today(); upsert('appts', a); closeModal(true); commit('Sinal recebido ✓'); },
  payFee: d => { const a = byId('appts', d.id); a.feePaid = true; a.feeAt = today(); upsert('appts', a); commit('Multa recebida ✓'); },
  payPkg: d => { const p = byId('cpkgs', d.id); p.paid = true; p.boughtAt = today(); upsert('cpkgs', p); commit('Pacote pago ✓'); },
  waAppt: d => { const a = byId('appts', d.id); const c = byId('clients', a.clientId); const ph = (c && c.phone) || a.phone; if (d.tpl === 'deposit' && !S.studio.pixKey) toast('Dica: cadastre sua chave Pix em Configurações'); openWa(ph, fillTpl(d.tpl, apptVars(a))); if (d.mark && waNumber(ph)) { a[d.mark] = new Date().toISOString(); upsert('appts', a); DIRTY = true; saveLocal(); SYNC.schedule(); setTimeout(safeRender, 400); } if (d.closeafter) closeModal(true); },
  waClient: d => { const c = byId('clients', d.id); openWa(c.phone, `Oi, ${firstName(c.name)}! 💅 `); },
  waRaw: d => openWa(d.phone, d.text || ''),
  bulkMsg: d => bulkMsg(d.seg),
  bulkSend: (d, el) => { const c = byId('clients', d.id); const k = $('#bulktpl').value; const lv = lastVisit(c.id); const vars = { nome: c.name, primeiro_nome: firstName(c.name), ultima_visita: lv ? fmtD(lv) : '' }; const txt = k === '_custom' ? $('#bulktext').value.replace(/\{(\w+)\}/g, (m, x) => vars[x] != null ? vars[x] : m) : fillTpl(k, vars); openWa(c.phone, txt); el.classList.remove('wa'); el.innerHTML = '✓ Enviado'; },
  receipt: d => { closeModal(true); openReceipt(d.id); },
  ics: d => { const a = byId('appts', d.id); downloadBlob(icsFor(a), 'atendimento-' + a.date + '.ics'); },
  print: () => window.print(),
  copy: d => copyText(d.text), shareText: d => shareOrCopy(d.text),
  star: (d, el) => { const f = el.closest('form'); f.elements.rating.value = d.n; $$('#stars button', f).forEach(b => b.classList.toggle('on', b.dataset.n === d.n)); },
  radio: (d, el) => { const f = el.closest('form'); $$(`input[name="${d.n}"]`, f).forEach(i => i.checked = i.value === d.v); el.parentElement.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
  sigClear: () => { const cv = $('#sig'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cv.dataset.dirty = ''; },
  anamnese: d => openAnamnese(d.id),
  viewPhoto: d => viewPhoto(d.id),
  addNailPhotos: d => openNailPhotos(d.client),
  repeatLast: d => { const l = lastDone(d.client); if (!l) return; openNewAppt({ client: d.client, svcs: (l.serviceIds || []).filter(id => { const s = byId('services', id); return s && !s.hidden; }), notes: l.tech && techLine(l.tech) ? 'Repetir: ' + techLine(l.tech) : (l.notes || '') }); },
  editIssue: d => { if (d.id) { const i = byId('issues', d.id); closeModal(true); openIssue(i, false); } else { const last = d.appt ? byId('appts', d.appt) : doneAppts(d.client)[0]; openIssue({ id: uid(), clientId: d.client, apptId: last ? last.id : '', date: today(), type: ISSUE_TYPES[0], status: 'pendente' }, true); } },
  delIssue: d => confirmBox('Excluir esta ocorrência e as fotos dela?', () => { L('photos').filter(p => p.issueId === d.id).forEach(p => { remove('photos', p.id); IDB.del(p.id, 'photos').catch(() => { }); }); remove('issues', d.id); closeModal(true); commit('Ocorrência excluída'); }, 'Excluir'),
  issueResolve: d => { const i = byId('issues', d.id); i.status = 'resolvido'; if (!i.resolution) i.resolution = (issueWarranty(i) ? 'Reparo na garantia' : 'Resolvido') + ' em ' + fmtD(today()); upsert('issues', i); commit('Ocorrência resolvida ✓'); },
  issueRepair: d => { const i = byId('issues', d.id); i.status = 'agendado'; upsert('issues', i); DIRTY = true; saveLocal(); SYNC.schedule(); const mn = L('services').find(s => !s.hidden && /manuten/i.test(s.name)); openNewAppt({ client: i.clientId, svcs: mn ? [mn.id] : [], notes: 'Reparo: ' + i.type + (i.nail ? ' (' + i.nail + ')' : '') + (issueWarranty(i) ? ' — garantia, sem custo' : '') }); },
  togglePortfolio: (d, el) => { const p = byId('photos', d.id); p.portfolio = el.checked; upsert('photos', p); DIRTY = true; saveLocal(); SYNC.schedule(); },
  delPhoto: d => confirmBox('Excluir esta foto?', async () => { const p = byId('photos', d.id); remove('photos', d.id); IDB.del(d.id, 'photos').catch(() => { }); if (SYNC.enabled && p && p.path) SYNC.sb.storage.from('comprovantes').remove([p.path]).catch(() => { }); closeModal(true); commit('Foto excluída'); }, 'Excluir'),
  sharePhoto: async d => { const p = byId('photos', d.id); const b = await photoBlob(p); if (!b) return toast('Foto indisponível', true); const file = new File([b], 'slompo-' + p.date + '.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: S.studio.name }); } catch (e) { } } else downloadBlob(b, file.name); },
  editService: d => openModal(d.id ? 'Editar serviço' : 'Novo serviço', serviceForm(d.id ? byId('services', d.id) : { id: uid(), color: COLORS[L('services').length % COLORS.length], online: true, active: true }, !d.id)),
  delService: d => confirmBox('Excluir este serviço? Os atendimentos antigos continuam mostrando o nome.', () => { const s = byId('services', d.id); Object.assign(s, { active: false, online: false, hidden: true }); upsert('services', s); closeModal(true); commit('Serviço excluído'); }, 'Excluir'),
  priceCalc: () => priceCalc(),
  editPkg: d => openModal(d.id ? 'Editar pacote' : 'Novo pacote', pkgForm(d.id ? byId('pkgs', d.id) : { id: uid() }, !d.id)),
  delPkg: d => confirmBox('Excluir este modelo de pacote?', () => { remove('pkgs', d.id); closeModal(true); commit('Excluído'); }, 'Excluir'),
  sellPkg: d => sellPkgForm(d.client),
  newTx: d => openModal(d.type === 'out' ? 'Nova despesa' : 'Nova entrada', txForm({ id: uid(), type: d.type, date: today(), method: 'pix', cat: d.type === 'out' ? 'Materiais' : 'Outras entradas' }, true), { focus: true }),
  editTx: d => { const t = byId('tx', d.id); if (t) openModal('Editar lançamento', txForm(t, false)); },
  delTx: d => confirmBox('Excluir este lançamento?', () => { remove('tx', d.id); closeModal(true); commit('Excluído'); }, 'Excluir'),
  editGoals: () => openModal('Metas do mês', `<form data-form="goals"><label class="field"><span>Meta de faturamento (R$)</span><input class="input" name="goalRev" inputmode="decimal" value="${S.cfg.goalRev || ''}"></label><label class="field"><span>Meta de atendimentos</span><input class="input" type="number" name="goalCount" value="${S.cfg.goalCount || ''}"></label><div class="formacts"><button class="btn pri">Salvar metas</button></div></form>`),
  editProduct: d => openModal(d.id ? 'Editar produto' : 'Novo produto', productForm(d.id ? byId('products', d.id) : { id: uid() }, !d.id)),
  delProduct: d => confirmBox('Excluir este produto?', () => { remove('products', d.id); closeModal(true); commit('Excluído'); }, 'Excluir'),
  qty: d => { const p = byId('products', d.id); p.qty = Math.max(0, Number(p.qty || 0) + Number(d.n)); upsert('products', p); commit(); },
  shoppingList: () => { const low = L('products').filter(p => Number(p.qty) <= Number(p.min || 0)); shareOrCopy('🛒 Lista de compras — ' + S.studio.name + '\n\n' + low.map(p => `• ${p.name} (tenho ${p.qty} ${p.unit || 'un'}, mínimo ${p.min})${p.supplier ? ' — ' + p.supplier : ''}`).join('\n'), 'Lista de compras'); },
  editWait: d => openModal(d.id ? 'Lista de espera' : 'Adicionar à lista de espera', waitForm(d.id ? byId('wait', d.id) : { id: uid() }, !d.id)),
  delWait: d => { remove('wait', d.id); closeModal(true); commit('Removida da lista'); },
  waWait: d => { const w = byId('wait', d.id); openModal('Avisar vaga', `<form data-form="waWait" data-id="${w.id}"><div class="f2"><label class="field"><span>Data da vaga</span><input class="input" type="date" name="date" value="${today()}"></label><label class="field"><span>Horário</span><input class="input" type="time" name="time" value="14:00"></label></div><div class="formacts"><button class="btn wa">${ic('wa')} Abrir WhatsApp</button></div></form>`); },
  waitToAppt: d => { const w = byId('wait', d.id); openNewAppt({ client: w.clientId, name: w.name, phone: w.phone, svcs: w.serviceId ? [w.serviceId] : [] }); },
  editStaff: d => openModal(d.id ? 'Editar profissional' : 'Nova profissional', staffForm(d.id ? byId('staff', d.id) : { id: uid() }, !d.id)),
  delStaff: d => confirmBox('Excluir esta profissional?', () => { remove('staff', d.id); closeModal(true); commit('Excluída'); }, 'Excluir'),
  editTpl: d => openModal(TPL_NAMES[d.k], `<form data-form="tpl" data-k="${d.k}"><label class="field"><span>Mensagem</span><textarea class="input" name="text" style="min-height:200px">${esc(S.tpl[d.k])}</textarea></label><p class="tiny faint">Variáveis: {primeiro_nome} {nome} {data} {dia_semana} {hora} {servico} {valor} {sinal} {pix_copia_cola} {endereco} {estudio} {profissional} {instagram} {avaliacao} {politica} {link} {ultima_visita}</p><div class="formacts"><button type="button" class="btn" data-act="resetTpl" data-k="${d.k}">Restaurar padrão</button><button class="btn pri">Salvar</button></div></form>`),
  resetTpl: d => { S.tpl[d.k] = DEFAULT_TPL[d.k]; touch('tpl'); closeModal(); commit('Mensagem restaurada'); },
  acceptReq: async d => {
    const r = SYNC.requests.find(x => x.id === d.id); if (!r) return; const dt = new Date(r.start_at);
    let c = findClientByPhone(r.phone); if (!c) c = upsert('clients', { id: uid(), name: r.name, phone: r.phone, createdAt: today(), origin: 'Link de agendamento', tags: [] });
    const ss = (r.service_ids || []).map(id => byId('services', id)).filter(Boolean);
    const a = upsert('appts', { id: uid(), kind: 'appt', clientId: c.id, clientName: c.name, serviceIds: ss.map(s => s.id), title: ss.length ? '' : r.service_names, date: ymd(dt), start: pad(dt.getHours()) + ':' + pad(dt.getMinutes()), dur: r.duration_min, price: ss.reduce((s, x) => s + Number(x.price), 0), discount: 0, deposit: 0, depositPaid: false, status: 'confirmado', notes: r.note || '', source: 'online', createdAt: today() });
    const pct = Math.max(Number(S.cfg.depositPct || 0), ...ss.map(x => Number(x.depositPct || 0))); if (pct) { a.deposit = Math.round(a.price * pct / 100); upsert('appts', a); }
    await SYNC.setRequest(r.id, 'aceito'); commit('Horário confirmado ✓');
    openWa(c.phone, fillTpl(a.deposit && S.studio.pixKey ? 'deposit' : 'request_ok', apptVars(a)));
  },
  declineReq: d => { const r = SYNC.requests.find(x => x.id === d.id); if (!r) return; confirmBox(`Recusar o pedido de ${esc(r.name)}? Vamos abrir o WhatsApp para sugerir outro horário.`, async () => { const dt = new Date(r.start_at); await SYNC.setRequest(r.id, 'recusado'); render(); openWa(r.phone, fillTpl('request_no', { nome: r.name, primeiro_nome: firstName(r.name), data: fmtD(ymd(dt)), hora: pad(dt.getHours()) + ':' + pad(dt.getMinutes()) })); }, 'Recusar'); },
  copySql: async () => { try { const t = await (await fetch('supabase.sql')).text(); copyText(t); } catch (e) { toast('Abra o arquivo e copie manualmente', true); } },
  retryBooking: () => { SYNC.bookingDb = null; SYNC.publishBooking(); setTimeout(() => SYNC.loadRequests().then(render), 3500); toast('Verificando…'); },
  testPix: () => { const p = pixPayload({ key: S.studio.pixKey, name: S.studio.pixName, city: S.studio.pixCity, amount: 1, txid: 'TESTE' }); openModal('Teste do Pix (R$ 1,00)', `<div class="center"><div class="qr">${qrSvg(p)}</div></div><p class="small muted">Abra o app do seu banco → Pix → Ler QR Code. Confira se aparece seu nome. (Não precisa pagar.)</p><div class="code">${esc(p)}</div><div class="formacts"><button class="btn" data-act="copy" data-text="${esc(p)}">${ic('copy')} Copiar código</button></div>`); },
  theme: d => { S.cfg.theme = d.v; touch('cfg'); commit(); },
  showAuth: () => { AUTH_MODE = 'login'; V.authMsg = ''; render(); },
  authMode: d => { AUTH_MODE = d.m; V.authMsg = ''; render(); },
  localMode: () => { try { localStorage.setItem('slompo_mode', 'local'); } catch (e) { } AUTH_MODE = null; go('#/hoje'); render(); },
  logout: () => confirmBox('Desconectar este aparelho da conta da família? Os dados continuam na nuvem e salvos aqui. Atenção: no computador (mesmo navegador), o app Finanças também será desconectado e vai pedir o código da família de novo.', async () => { try { await SYNC.sb.auth.signOut(); } catch (e) { } SYNC.user = null; SYNC.hh = null; SYNC.requests = []; try { localStorage.setItem('slompo_mode', 'local'); } catch (e) { } render(); }, 'Sair'),
  syncNow: () => { DIRTY = true; SYNC.push().then(() => { SYNC.loadRequests(); SYNC.uploadPending(); toast(SYNC.status === 'ok' ? 'Sincronizado ✓' : 'Não foi possível sincronizar agora', SYNC.status !== 'ok'); }); },
  exportJson: async d => {
    const out = { app: APPKEY, exportedAt: new Date().toISOString(), state: S, photos: {} };
    if (d.photos) { toast('Preparando fotos…'); for (const p of L('photos')) { const b = await photoBlob(p).catch(() => null); if (b) out.photos[p.id] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); } }
    downloadBlob(new Blob([JSON.stringify(out)], { type: 'application/json' }), 'slompo-nail-backup-' + today() + '.json'); toast('Backup baixado');
  },
  resetLocal: () => confirmBox('Apagar TODOS os dados deste aparelho? Se estiver conectada à nuvem, eles voltam ao entrar de novo. Sem conta, faça um backup antes.', async () => { try { await IDB.del('state'); await IDB.del('meta'); localStorage.removeItem('slompo_mode'); localStorage.removeItem('slompo_state'); if (SYNC.sb) await SYNC.sb.auth.signOut(); } catch (e) { } location.reload(); }, 'Apagar tudo'),
  install: async () => { if (!INSTALL_EVT) return; INSTALL_EVT.prompt(); await INSTALL_EVT.userChoice; INSTALL_EVT = null; render(); }
};

/* ---------- formulários ---------- */
const FORMS = {
  appt: f => saveAppt(f),
  conclude: f => saveConclude(f),
  block: f => saveBlock(f),
  client: f => saveClient(f),
  anam: f => { const c = byId('clients', f.dataset.id); const v = fd(f); const cv = $('#sig', f); const sig = cv.dataset.dirty ? cv.toDataURL('image/png') : ''; c.anam = Object.assign({}, v, { sig, date: today() }); upsert('clients', c); closeModal(true); commit('Ficha salva ✓'); },
  nailPhotos: async f => {
    const v = fd(f); const files = [...f.elements.files.files]; if (!files.length) return toast('Escolha pelo menos uma foto', true);
    const b = $('button.pri', f); b.disabled = true; b.textContent = 'Salvando…';
    for (const file of files) { try { await addPhoto(file, { clientId: f.dataset.client, apptId: v.apptId || '', date: v.date || today(), caption: v.caption || '', stage: v.stage || 'depois', portfolio: !!v.portfolio && v.stage !== 'antes' }); } catch (e) { console.error(e); toast('Não foi possível ler uma das fotos', true); } }
    closeModal(true); commit(files.length + ' foto(s) salva(s) na ficha ✓');
  },
  issue: async f => {
    const v = fd(f); const old = byId('issues', f.dataset.id) || {};
    const i = upsert('issues', Object.assign({}, old, { id: f.dataset.id, clientId: f.dataset.client, apptId: v.apptId || '', date: v.date, type: v.type, nail: v.nail || '', desc: v.desc || '', status: v.status, resolution: v.resolution || '', createdAt: old.createdAt || today() }));
    const files = [...f.elements.files.files];
    if (files.length) { const b = $('button.pri', f); b.disabled = true; b.textContent = 'Salvando fotos…'; for (const file of files) { try { await addPhoto(file, { clientId: i.clientId, apptId: i.apptId, issueId: i.id, date: i.date, portfolio: false }); } catch (e) { console.error(e); } } }
    closeModal(true); commit(f.dataset.new ? 'Ocorrência registrada' : 'Ocorrência salva');
  },
  noshow: f => { const a = byId('appts', f.dataset.id); const v = fd(f); a.status = 'faltou'; a.fee = num(v.fee); a.feePaid = false; if (a.depositPaid && !v.keep) a.depositRefunded = true; upsert('appts', a); closeModal(true); commit('Falta registrada'); const c = byId('clients', a.clientId); if (v.msg && c && c.phone) openWa(c.phone, fillTpl('noshow', apptVars(a))); },
  cancel: f => {
    const a = byId('appts', f.dataset.id); const v = fd(f); a.status = 'cancelado'; a.cancelReason = v.reason || ''; if (a.depositPaid && !v.keep) a.depositRefunded = true; if (a.depositPaid && !v.keep) a.depositPaid = false; upsert('appts', a); closeModal(true); commit('Horário cancelado');
    if (v.wait) { const vars = (w) => ({ nome: w.name, primeiro_nome: firstName(w.name), data: fmtD(a.date), dia_semana: WDL[parseD(a.date).getDay()], hora: a.start }); openModal('Avisar lista de espera', `<p class="small muted" style="margin-top:0">Vaga: ${fmtDL(a.date)} às ${a.start}</p><div class="list">${L('wait').map(w => `<div class="li"><div class="grow"><div class="t">${esc(w.name)}</div><div class="sub">${esc((byId('services', w.serviceId) || {}).name || 'Qualquer serviço')}${w.pref ? ' · ' + esc(w.pref) : ''}</div></div><button class="btn sm wa" data-act="waRaw" data-phone="${esc(w.phone || (byId('clients', w.clientId) || {}).phone || '')}" data-text="${esc(fillTpl('waitlist', vars(w)))}">${ic('wa')} Avisar</button></div>`).join('')}</div>`); }
  },
  service: f => { const v = fd(f); const old = byId('services', f.dataset.id) || {}; upsert('services', Object.assign({}, old, { id: f.dataset.id, name: v.name, cat: v.cat || 'Outros', color: v.color, price: num(v.price), dur: Number(v.dur), returnDays: Number(v.returnDays || 0), depositPct: Number(v.depositPct || 0), desc: v.desc || '', online: !!v.online, active: !!v.active })); closeModal(true); commit('Serviço salvo'); },
  pkg: f => { const v = fd(f); upsert('pkgs', { id: f.dataset.id, name: v.name, serviceId: v.serviceId, sessions: Number(v.sessions), price: num(v.price), validDays: Number(v.validDays || 0) }); closeModal(true); commit('Pacote salvo'); },
  sellPkg: f => {
    const v = fd(f); let cid = v.clientId; if (!cid && v.clientName) { const c = upsert('clients', { id: uid(), name: v.clientName.trim(), phone: v.phone || '', createdAt: today(), tags: [] }); cid = c.id; }
    if (!cid) return toast('Escolha a cliente', true); const p = byId('pkgs', v.pkgId);
    upsert('cpkgs', { id: uid(), clientId: cid, pkgId: p.id, name: p.name, serviceId: p.serviceId, total: p.sessions, used: 0, price: p.price, boughtAt: today(), expires: p.validDays ? addDays(today(), p.validDays) : '', paid: !!v.paid, method: v.method });
    closeModal(true); commit('Pacote vendido 🎁');
  },
  tx: f => { const v = fd(f); upsert('tx', { id: f.dataset.id, type: f.dataset.type, amount: num(v.amount), date: v.date, desc: v.desc || '', cat: v.cat || '', method: v.method, fixed: !!v.fixed, recurring: !!v.recurring }); closeModal(true); commit('Lançado ✓'); },
  goals: f => { const v = fd(f); S.cfg.goalRev = num(v.goalRev); S.cfg.goalCount = Number(v.goalCount || 0); touch('cfg'); closeModal(true); commit('Metas salvas'); },
  product: f => { const v = fd(f); upsert('products', { id: f.dataset.id, name: v.name, cat: v.cat || '', unit: v.unit || 'un', qty: Number(v.qty || 0), min: Number(v.min || 0), cost: num(v.cost), supplier: v.supplier || '' }); closeModal(true); commit('Produto salvo'); },
  wait: f => { const v = fd(f); const c = v.clientId ? byId('clients', v.clientId) : null; upsert('wait', { id: f.dataset.id, clientId: v.clientId || '', name: c ? c.name : v.clientName, phone: c ? c.phone : (v.phone || ''), serviceId: v.serviceId, pref: v.pref || '', date: (byId('wait', f.dataset.id) || {}).date || today() }); closeModal(true); commit('Lista de espera atualizada'); },
  waWait: f => { const w = byId('wait', f.dataset.id); const v = fd(f); const ph = w.phone || (byId('clients', w.clientId) || {}).phone; openWa(ph, fillTpl('waitlist', { nome: w.name, primeiro_nome: firstName(w.name), data: fmtD(v.date), dia_semana: WDL[parseD(v.date).getDay()], hora: v.time })); closeModal(); },
  staff: f => { const v = fd(f); upsert('staff', { id: f.dataset.id, name: v.name, commission: Number(v.commission || 0), color: v.color }); closeModal(true); commit('Salvo'); },
  tpl: f => { S.tpl[f.dataset.k] = fd(f).text; touch('tpl'); closeModal(); commit('Mensagem salva'); },
  loyalty: f => { const v = fd(f); S.cfg.loyalty = { on: !!v.on, every: Math.max(2, Number(v.every || 10)), reward: v.reward || '' }; touch('cfg'); commit('Fidelidade salva'); },
  studio: f => { const v = fd(f); Object.assign(S.studio, { name: v.name, pro: v.pro, whats: v.whats, insta: (v.insta || '').replace(/^@/, ''), review: v.review, address: v.address, policy: v.policy, pixType: v.pixType, pixKey: v.pixKey.trim(), pixName: v.pixName, pixCity: v.pixCity }); touch('studio'); commit('Estúdio salvo ✓'); },
  hours: f => { const v = fd(f); const h = {}; for (const d of [0, 1, 2, 3, 4, 5, 6]) h[d] = v['on' + d] ? [v['s' + d], v['e' + d]] : null; Object.assign(S.cfg, { hours: h, lunch: v.lunchOn ? [v.ls, v.le] : null, buffer: Number(v.buffer || 0), step: Number(v.step || 30), minAdvH: Number(v.minAdvH || 0), maxDays: Number(v.maxDays || 45), depositPct: Number(v.depositPct || 0), missedDays: Number(v.missedDays || 60), remindHour: v.remindHour || '18:00', warrantyDays: Number(v.warrantyDays || 0), followDays: Number(v.followDays || 3) }); touch('cfg'); commit('Horários salvos ✓'); },
  slug: f => { const v = fd(f); const s = slugify(v.slug); if (s.length < 3) return toast('Use pelo menos 3 letras', true); S.cfg.slug = s; S.cfg.bookingOn = !!v.on; touch('cfg'); SYNC.bookingDb = SYNC.bookingDb === false ? false : null; commit('Link salvo ✓'); },
  authCode: async f => {
    const v = fd(f); const b = $('button.pri', f); b.disabled = true; b.textContent = 'Conectando…'; V.authCode = v.code;
    try { await SYNC.joinFamily(v.code, v.display); try { localStorage.setItem('fin2028_hh', JSON.stringify({ id: SYNC.hh.id, name: SYNC.hh.name, invite_code: SYNC.hh.invite_code, display: v.display, user: SYNC.user.id })); } catch (e) { } await afterLogin(true); }
    catch (e) { console.error(e); V.authMsg = /invalid code/i.test(e.message || '') ? 'Código não encontrado. Confira no app Finanças → Configurações → Conta e família.' : /cheia/.test(e.message || '') ? 'A família já tem o máximo de aparelhos conectados.' : /anonymous|disabled/i.test(e.message || '') ? 'O acesso sem senha está desligado no Supabase. Use "Entrar com e-mail e senha".' : authErr(e); V.authErr = true; render(); }
  },
  authLogin: async f => { const v = fd(f); const b = $('button.pri', f); b.disabled = true; const { data, error } = await SYNC.sb.auth.signInWithPassword({ email: v.email.trim(), password: v.pass }); b.disabled = false; if (error) { V.authMsg = authErr(error); V.authErr = true; return render(); } SYNC.user = data.user; await afterLogin(); },
  authSignup: async f => { const v = fd(f); const { data, error } = await SYNC.sb.auth.signUp({ email: v.email.trim(), password: v.pass, options: { emailRedirectTo: APP_URL } }); if (error) { V.authMsg = authErr(error); V.authErr = true; return render(); } if (data.session) { SYNC.user = data.user; await afterLogin(); } else { AUTH_MODE = 'login'; V.authMsg = 'Conta criada! Abra o e-mail de confirmação, toque no link e volte aqui para entrar.'; V.authErr = false; render(); } },
  authReset: async f => { const { error } = await SYNC.sb.auth.resetPasswordForEmail(fd(f).email.trim(), { redirectTo: APP_URL }); AUTH_MODE = 'login'; V.authMsg = error ? authErr(error) : 'Se o e-mail tiver conta, chega um link para criar nova senha.'; V.authErr = !!error; render(); },
  authNewPass: async f => { const { error } = await SYNC.sb.auth.updateUser({ password: fd(f).pass }); if (error) { V.authMsg = authErr(error); V.authErr = true; return render(); } toast('Senha alterada'); await afterLogin(); }
};
function ensureSlug() { if (!S.cfg.slug) { S.cfg.slug = slugify(S.studio.name) || 'slompo-nail'; S.cfg.bookingOn = true; touch('cfg'); DIRTY = true; saveLocal(); } }
function authErr(e) { const m = (e && e.message) || ''; if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.'; if (/confirm/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'; if (/already registered/i.test(m)) return 'Esse e-mail já tem conta. Toque em "Já tenho conta".'; if (/fetch|network/i.test(m)) return 'Sem conexão com a internet.'; return m || 'Não foi possível concluir.'; }
async function afterLogin(hhReady) {
  try {
    if (!hhReady) { const h = await SYNC.findHousehold(!SYNC.user.is_anonymous); if (!h) { AUTH_MODE = 'login'; V.authMsg = 'Falta só o código da família para ligar este aparelho à conta.'; V.authErr = false; render(); return; } }
    try { localStorage.setItem('slompo_mode', 'cloud'); if (!localStorage.getItem('fin2028_hh') && SYNC.hh) localStorage.setItem('fin2028_hh', JSON.stringify({ id: SYNC.hh.id, name: SYNC.hh.name, invite_code: SYNC.hh.invite_code, display: S.studio.pro, user: SYNC.user.id })); } catch (e) { }
    AUTH_MODE = null; render(); await SYNC.pull(); ensureSlug(); DIRTY = true; await SYNC.push(); SYNC.subscribe(); SYNC.uploadPending(); SYNC.publishBooking(); SYNC.loadRequests(); toast('Conectada ✓ — dados sincronizados');
    if (location.hash.includes('access_token') || location.hash.includes('type=')) go('#/hoje');
  } catch (e) { console.error(e); V.authMsg = 'Entrou, mas não foi possível abrir os dados: ' + (e.message || e); V.authErr = true; AUTH_MODE = 'login'; render(); }
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  if (el.tagName === 'A' && el.dataset.act !== 'closeAll') e.preventDefault();
  if (el.dataset.act === 'closeAll') { closeModal(true); return; }
  if (el.tagName === 'INPUT' && el.type === 'checkbox') { fn(Object.assign({}, el.dataset), el, e); return; }
  fn(Object.assign({}, el.dataset), el, e);
});
document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); const fn = FORMS[f.dataset.form]; if (fn) Promise.resolve(fn(f)).catch(err => { console.error(err); toast('Erro: ' + (err.message || err), true); }); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.live === 'csearch') { V.clientSearch = t.value; const cs = filteredClients(); const box = $('#clist'); if (box) { const tmp = document.createElement('div'); tmp.innerHTML = vClientes(); const nl = tmp.querySelector('#clist'); box.innerHTML = nl ? nl.innerHTML : ''; } return; }
  if (t.dataset.live === 'cpick') {
    const f = t.closest('form'); f.elements.clientId.value = ''; const q = norm(t.value); const box = $('#csug', f); const np = $('#newphone', f);
    const m = q.length >= 1 ? L('clients').filter(c => norm(c.name).includes(q) || (digits(q) && digits(c.phone).includes(digits(q)))).slice(0, 6) : [];
    box.innerHTML = m.map(c => `<button type="button" data-pick="${c.id}"><b>${esc(c.name)}</b> <span class="small faint">${fmtPhone(c.phone)}</span></button>`).join('');
    box.classList.toggle('hide', !m.length); np.classList.toggle('hide', !t.value.trim()); return;
  }
  const lf = t.closest('[data-live]');
  if (lf && lf.dataset.live === 'appt') liveAppt(lf, e);
  if (lf && lf.dataset.live === 'calc') liveCalc(lf);
  if (lf && lf.dataset.live === 'issue') liveIssue(lf);
});
document.addEventListener('change', e => {
  const t = e.target; const lf = t.closest('[data-live]'); if (lf && lf.dataset.live === 'appt') liveAppt(lf, e);
  if (lf && lf.dataset.live === 'issue') liveIssue(lf);
  if (t.dataset.syncDate !== undefined) { const o = t.selectedOptions[0]; if (o && o.dataset.date) t.form.elements.date.value = o.dataset.date; }
  if (t.dataset.upload) handleUpload(t);
});
document.addEventListener('mousedown', e => { const p = e.target.closest('[data-pick]'); if (p) e.preventDefault(); });
document.addEventListener('click', e => {
  const p = e.target.closest('[data-pick]'); if (!p) return; const f = p.closest('form'); const c = byId('clients', p.dataset.pick);
  f.elements.clientId.value = c.id; f.elements.clientName.value = c.name; $('#csug', f).classList.add('hide'); $('#newphone', f).classList.add('hide');
  const pb = $('#pkgbox', f); if (pb) { const cps = L('cpkgs').filter(x => x.clientId === c.id && x.used < x.total); pb.innerHTML = cps.length ? `<label class="field"><span>Usar pacote</span><select class="input" name="pkgUse"><option value="">Não usar</option>${cps.map(x => `<option value="${x.id}">${esc(x.name)} (${x.total - x.used} restante)</option>`).join('')}</select></label>` : ''; }
});
async function handleUpload(inp) {
  const files = [...(inp.files || [])]; if (!files.length) return; const k = inp.dataset.upload;
  if (k === 'backup') {
    try { const j = JSON.parse(await files[0].text()); const st = j.state || j; if (!st.clients && !st.appts) throw new Error('Arquivo não parece um backup do Slompo Nail.'); confirmBox('Juntar os dados do backup com os dados atuais? (Nada é apagado; registros iguais ficam com a versão mais recente.)', async () => { S = normalizeState(mergeState(S, st)); for (const [id, du] of Object.entries(j.photos || {})) { try { const b = await (await fetch(du)).blob(); await IDB.set(id, b, 'photos'); } catch (e) { } } commit('Backup importado ✓'); SYNC.uploadPending(); }, 'Importar', false); } catch (e) { toast(e.message || 'Arquivo inválido', true); }
    inp.value = ''; return;
  }
  toast('Salvando ' + files.length + ' foto(s)…');
  for (const f of files) { try { await addPhoto(f, { clientId: inp.dataset.client || '', apptId: inp.dataset.appt || '', portfolio: k === 'portfolio' }); } catch (e) { console.error(e); toast('Não foi possível ler uma das fotos', true); } }
  inp.value = ''; if (k === 'appt') { closeModal(true); } commit('Foto(s) salva(s) ✓');
}

/* ---------- rotas especiais (Atalhos) ---------- */
function handleSpecialRoutes() {
  const r = parseHash();
  if (r.path === 'novo') { const q = r.q; const svc = q.servico ? L('services').find(s => norm(s.name).includes(norm(q.servico))) : null; let cl = q.cliente ? L('clients').find(c => norm(c.name) === norm(q.cliente)) : null; if (!cl && q.tel) cl = findClientByPhone(q.tel); history.replaceState(null, '', '#/agenda?v=dia&d=' + (q.data || today())); render(); openNewAppt({ d: q.data, t: q.hora, client: cl ? cl.id : '', name: q.cliente || '', phone: q.tel || '', svcs: svc ? [svc.id] : [] }); return true; }
  if (r.path === 'cliente-novo') { history.replaceState(null, '', '#/clientes'); render(); openModal('Nova cliente', clientForm({ id: uid(), name: r.q.nome || '', phone: r.q.tel || '' }, true)); return true; }
  if (r.path === 'caixa' && r.q.nova) { const type = r.q.nova === 'despesa' ? 'out' : 'in'; history.replaceState(null, '', '#/caixa'); render(); openModal(type === 'out' ? 'Nova despesa' : 'Nova entrada', txForm({ id: uid(), type, date: today(), amount: num(r.q.valor), desc: r.q.desc || '', method: 'pix', cat: type === 'out' ? 'Materiais' : 'Outras entradas' }, true)); return true; }
  return false;
}
window.addEventListener('hashchange', () => { if (location.hash.includes('access_token')) return; closeModal(true); if (!handleSpecialRoutes()) render(); });
window.addEventListener('online', () => { SYNC.setStatus(SYNC.status); SYNC.push(); SYNC.loadRequests(); SYNC.uploadPending(); });
window.addEventListener('offline', () => SYNC.setStatus(SYNC.status));
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; if (V.path === 'instalar') render(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (SYNC.enabled) { SYNC.pull().catch(() => { }); SYNC.loadRequests(); } safeRender(); } });
setInterval(() => { if (document.visibilityState !== 'visible') return; if (SYNC.enabled) SYNC.loadRequests(); if (V.path === 'hoje' || V.path === 'agenda') safeRender(); }, 60000);

/* ---------- service worker ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(reg => {
    const show = w => { if (!w || !navigator.serviceWorker.controller) return; if ($('.updbar')) return; const b = document.createElement('button'); b.className = 'updbar'; b.textContent = 'Nova versão disponível — tocar para atualizar'; b.onclick = () => w.postMessage('skip'); document.body.appendChild(b); };
    if (reg.waiting) show(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') show(w); }); });
    setInterval(() => reg.update().catch(() => { }), 30 * 60e3);
  }).catch(() => { });
  let reloading = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; reloading = true; location.reload(); });
}

/* ---------- início ---------- */
(async function boot() {
  await loadLocal();
  applyTheme();
  const mode = (() => { try { return localStorage.getItem('slompo_mode'); } catch (e) { return null; } })();
  const hasSb = SYNC.init();
  if (hasSb) {
    SYNC.sb.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY') { SYNC.user = session && session.user; AUTH_MODE = 'newpass'; render(); } if (ev === 'SIGNED_OUT') SYNC.user = null; });
    const u = await SYNC.session();
    const cm = location.hash.match(/conectar\?codigo=([A-Za-z0-9]+)/);
    if (cm && !u) { AUTH_MODE = 'login'; V.authCode = cm[1].toUpperCase(); history.replaceState(null, '', '#/hoje'); render(); return; }
    if (u) {
      let h = null; try { h = await SYNC.findHousehold(!u.is_anonymous); } catch (e) { console.error(e); }
      if (!h && !SYNC.hh) { if (mode === 'local') { render(); handleSpecialRoutes(); return; } AUTH_MODE = 'login'; render(); return; }
      try { localStorage.setItem('slompo_mode', 'cloud'); } catch (e) { }
      render(); handleSpecialRoutes(); try { await SYNC.pull(); ensureSlug(); SYNC.push(); SYNC.subscribe(); SYNC.uploadPending(); SYNC.publishBooking(); SYNC.loadRequests(); } catch (e) { console.error(e); SYNC.setStatus('err', e.message); } return; }
  }
  if (!mode && hasSb) { AUTH_MODE = 'login'; render(); return; }
  render(); handleSpecialRoutes();
})();
