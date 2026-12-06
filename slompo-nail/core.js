/* Slompo Nail Designer — núcleo: utilidades, dados, armazenamento, sincronização */
'use strict';
const APPKEY = 'slompo-nail';
const APP_URL = location.origin + location.pathname.replace(/[^/]*$/, '');
const CFG = window.SLOMPO_CONFIG || {};

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => Date.now();
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const toMin = t => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
const toHM = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WDL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const fmtD = s => { if (!s) return ''; const d = parseD(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
const fmtDL = s => { if (!s) return ''; const d = parseD(s); return WDL[d.getDay()] + ', ' + d.getDate() + ' de ' + MES[d.getMonth()]; };
const fmtDY = s => { if (!s) return ''; const d = parseD(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
const money = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => { if (typeof v === 'number') return v; const s = String(v || '').replace(/[^\d,.-]/g, ''); if (!s) return 0; return s.includes(',') ? Number(s.replace(/\./g, '').replace(',', '.')) || 0 : Number(s) || 0; };
const initials = n => (n || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const firstName = n => (n || '').trim().split(/\s+/)[0] || '';
const digits = s => String(s || '').replace(/\D/g, '');
const fmtPhone = s => { const d = digits(s).replace(/^55(?=\d{10,11}$)/, ''); if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return s || ''; };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const online = () => navigator.onLine !== false;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const slugify = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

/* ---------- ícones ---------- */
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
  wallet: '<rect x="2.5" y="6" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M16.5 15h1.5"/><path d="M6 6V5a2 2 0 0 1 2.6-1.9L17 6"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  wa: '<path d="M4 20l1.2-3.6A8 8 0 1 1 8 19.2z"/><path d="M9 8.8c.2 2.9 2.6 5.7 5.9 6.2l1-1.4-1.9-1-1 .7c-1-.4-2-1.4-2.5-2.5l.7-1-1-1.9z"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="M4.5 12.5l5 5L20 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 3.8 8.5 8 12 8zm0 0s1.5-5 4-4.2S15.5 8 12 8z"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 16l-5-5-9 9"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  msg: '<path d="M4 5h16v11H8l-4 4z"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  up: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
  nail: '<path d="M8 21V11a4 4 0 0 1 8 0v10"/><path d="M9.5 11.5c0-2 1.1-3.5 2.5-3.5s2.5 1.5 2.5 3.5"/>',
  heart: '<path d="M12 20s-7.5-4.6-9-9.3C2 7.4 4.3 4.5 7.4 4.5c1.9 0 3.5 1 4.6 2.6 1.1-1.6 2.7-2.6 4.6-2.6 3.1 0 5.4 2.9 4.4 6.2C19.5 15.4 12 20 12 20z"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.2v.3"/>',
  cake: '<path d="M4 21v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7M2 21h20M4 16c2 1.5 4 1.5 5.3 0 1.4 1.5 4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0M12 12V8M12 5.5c.8-.8.8-1.8 0-2.7-.8.9-.8 1.9 0 2.7z"/>',
  repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  userplus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M19 8v6M16 11h6"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
  pix: '<path d="M12 2.8 21.2 12 12 21.2 2.8 12z"/><path d="M8 8l4 4 4-4M8 16l4-4 4 4"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  calc: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 6.5h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18.5h.01M12 18.5h.01M16 18.5h.01"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  monitor: '<rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  team: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c1-3.8 3.8-5.5 7-5.5s6 1.7 7 5.5"/>'
};
const ic = (n, cls = '') => `<svg class="${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

/* ---------- dados ---------- */
const COLORS = ['#c98f80', '#b5557a', '#8e6bbf', '#4a7fc1', '#3c9d8f', '#6f9d3c', '#d39a2c', '#d0603f', '#6b6b6b', '#1b1b1b'];
const DEFAULT_TPL = {
  confirm: 'Oi, {primeiro_nome}! 💅 Aqui é a {profissional}, do {estudio}.\nSeu horário está marcado para *{dia_semana}, {data} às {hora}* — {servico}.\nPosso confirmar? Responda *SIM* para confirmar. ✨',
  remind: 'Oi, {primeiro_nome}! Passando para lembrar do seu horário *amanhã ({data}) às {hora}* — {servico}. 💖\n📍 {endereco}\nSe precisar remarcar, me avise com antecedência, tá? 🙏',
  aftercare: 'Obrigada pela visita, {primeiro_nome}! 💅 Cuidados para suas unhas durarem mais:\n• Evite água muito quente e sauna nas primeiras 24h\n• Use luvas para lavar louça e com produtos de limpeza\n• Passe óleo de cutícula todos os dias\n• Não use as unhas como ferramenta (abrir latinha, tirar adesivo…)\n• Se descolar ou quebrar, NÃO arranque: me mande uma foto que eu resolvo\nSua manutenção ideal: até {retorno}. ✨',
  followup: 'Oi, {primeiro_nome}! 💖 Já faz {dias} dias do seu atendimento ({servico}). Como estão suas unhas?\nSe alguma descolou, lascou ou incomodou, me manda uma fotinho por aqui que eu resolvo. ✨',
  thanks: 'Obrigada pela visita, {primeiro_nome}! 💅✨ Espero que tenha amado suas unhas.\nSe puder, deixe sua avaliação: {avaliacao}\nE marque @{instagram} quando postar! 📸',
  birthday: 'Feliz aniversário, {primeiro_nome}! 🎂💖 Desejo um ano lindo para você.\nDe presente, você tem um mimo especial no seu próximo horário este mês. É só me chamar! ✨',
  maintenance: 'Oi, {primeiro_nome}! 💅 Já está chegando a hora da sua manutenção (último atendimento em {ultima_visita}).\nQuer que eu reserve um horário para você? Tenho vagas esta semana. ✨',
  comeback: 'Oi, {primeiro_nome}! Que saudade! 💖 Faz um tempinho que você não aparece por aqui.\nVamos deixar suas unhas lindas de novo? Me chama que eu encontro um horário para você. ✨',
  waitlist: 'Oi, {primeiro_nome}! Abriu uma vaga em *{dia_semana}, {data} às {hora}* 💅\nVocê estava na minha lista de espera. Quer esse horário? Responda rapidinho que é seu! ✨',
  deposit: 'Oi, {primeiro_nome}! Para garantir seu horário de *{data} às {hora}* ({servico}), o sinal é de *{sinal}* via Pix.\nPix copia e cola:\n{pix_copia_cola}\nAssim que pagar, me envie o comprovante, tá? 💖',
  noshow: 'Oi, {primeiro_nome}. Senti sua falta hoje no horário das {hora}. 😕\nConforme a política do estúdio: {politica}\nQuer remarcar? Me avise. 🙏',
  request_ok: 'Oi, {primeiro_nome}! 💅 Recebi seu pedido pelo link e seu horário está *confirmado*: {dia_semana}, {data} às {hora} — {servico}.\n📍 {endereco}\nTe espero! ✨',
  request_no: 'Oi, {primeiro_nome}! Recebi seu pedido para {data} às {hora}, mas esse horário acabou de ser preenchido. 😕\nPosso te oferecer outro horário? Me diga qual dia fica melhor. 💖'
};
const TPL_NAMES = { aftercare: 'Cuidados pós-atendimento', followup: 'Acompanhamento (como estão as unhas?)', confirm: 'Confirmação de horário', remind: 'Lembrete da véspera', thanks: 'Pós-atendimento / avaliação', birthday: 'Aniversário', maintenance: 'Manutenção chegando', comeback: 'Cliente sumida', waitlist: 'Vaga da lista de espera', deposit: 'Cobrança de sinal (Pix)', noshow: 'Falta (no-show)', request_ok: 'Pedido online aceito', request_no: 'Pedido online recusado' };
const ANAM_Q = [
  ['alergia', 'Tem alergia a algum produto (acetona, acrílico, gel, látex, esmalte)?'],
  ['diabetes', 'É diabética?'],
  ['circulacao', 'Tem problemas de circulação ou pressão?'],
  ['gestante', 'Está gestante ou amamentando?'],
  ['medicamento', 'Usa algum medicamento contínuo (anticoagulante, isotretinoína…)?'],
  ['micose', 'Tem ou teve micose / fungos nas unhas?'],
  ['unha_fraca', 'Unhas fracas, descamando ou quebradiças?'],
  ['onicofagia', 'Rói as unhas ou cutículas?'],
  ['pele', 'Tem dermatite, psoríase ou feridas nas mãos?'],
  ['quimio', 'Faz ou fez tratamento oncológico recentemente?'],
  ['sensibilidade', 'Já teve reação (ardência, vermelhidão, descolamento) em outro atendimento?'],
  ['atividade', 'Trabalha com as mãos na água / produtos de limpeza com frequência?']
];
function defaultState() {
  const t = now();
  const svc = (name, cat, price, dur, color, returnDays, desc) => ({ id: 'svc-' + slugify(name), name, cat, price, dur, color, returnDays, desc, online: true, active: true, depositPct: 0, u: t });
  return {
    schema: 1,
    studio: { name: 'Slompo Nail Designer', pro: 'Geovana', whats: '', insta: 'slomponaildesigner', address: 'Araguaína - TO', pixKey: '', pixName: 'GEOVANA ASSIS SLOMPO', pixCity: 'ARAGUAINA', pixType: 'phone', review: '', policy: 'Cancelamentos e remarcações com no mínimo 24h de antecedência. Atrasos acima de 15 minutos podem exigir remarcação. Faltas sem aviso: o sinal não é devolvido.', u: 0 },
    cfg: {
      hours: { 0: null, 1: ['08:00', '18:00'], 2: ['08:00', '18:00'], 3: ['08:00', '18:00'], 4: ['08:00', '18:00'], 5: ['08:00', '18:00'], 6: ['08:00', '13:00'] },
      lunch: ['12:00', '13:00'], buffer: 15, step: 30, minAdvH: 3, maxDays: 45, depositPct: 0,
      loyalty: { on: true, every: 10, reward: 'uma esmaltação em gel grátis' },
      goalRev: 0, goalCount: 0, slug: '', bookingOn: true, missedDays: 60, remindHour: '18:00', warrantyDays: 7, followDays: 3, theme: 'auto', u: 0
    },
    tpl: Object.assign({ u: 0 }, DEFAULT_TPL),
    services: [
      svc('Alongamento em gel na tips', 'Alongamento', 180, 150, '#b5557a', 21, 'Alongamento com tips e gel, formato e comprimento à escolha.'),
      svc('Manutenção de alongamento', 'Alongamento', 120, 120, '#c98f80', 21, 'Manutenção do alongamento em gel (até 21 dias).'),
      svc('Esmaltação em gel', 'Esmaltação', 70, 60, '#8e6bbf', 21, 'Esmaltação em gel com preparo de cutícula.'),
      svc('Banho de gel', 'Esmaltação', 100, 90, '#4a7fc1', 21, 'Camada de gel sobre a unha natural para fortalecer.'),
      svc('Nail art (por unha)', 'Nail art', 10, 10, '#d39a2c', 0, 'Decoração por unha: francesinha, pedrarias, encapsulada, desenhos.'),
      svc('Remoção de gel', 'Outros', 40, 40, '#6b6b6b', 0, 'Remoção completa com cuidado da unha natural.')
    ].map(s => (s.u = 0, s)),
    clients: [], appts: [], tx: [], products: [], pkgs: [], cpkgs: [], wait: [], photos: [], staff: [], issues: []
  };
}
const ARRS = ['services', 'clients', 'appts', 'tx', 'products', 'pkgs', 'cpkgs', 'wait', 'photos', 'staff', 'issues'];
const OBJS = ['studio', 'cfg', 'tpl'];
let S = defaultState();

/* ativos (sem excluídos) */
const L = k => (S[k] || []).filter(x => !x.del);
const byId = (k, id) => (S[k] || []).find(x => x.id === id && !x.del);
function upsert(k, rec) { rec.u = now(); const a = S[k]; const i = a.findIndex(x => x.id === rec.id); if (i >= 0) a[i] = rec; else a.push(rec); return rec; }
function remove(k, id) { const a = S[k]; const i = a.findIndex(x => x.id === id); if (i >= 0) a[i] = { id, del: 1, u: now() }; }
function touch(k) { S[k].u = now(); }

function mergeState(a, b) {
  if (!b) return a; if (!a) return b;
  const out = { schema: 1 };
  for (const k of OBJS) { const x = a[k] || {}, y = b[k] || {}; out[k] = (y.u || 0) > (x.u || 0) ? Object.assign({}, x, y) : Object.assign({}, y, x); }
  const lim = now() - 60 * 864e5;
  for (const k of ARRS) {
    const m = new Map();
    for (const r of (a[k] || [])) m.set(r.id, r);
    for (const r of (b[k] || [])) { const c = m.get(r.id); if (!c || (r.u || 0) > (c.u || 0)) m.set(r.id, r); }
    out[k] = [...m.values()].filter(r => !(r.del && (r.u || 0) < lim));
  }
  return out;
}
function stateSig(s) {
  if (!s) return '';
  const o = OBJS.map(k => (s[k] || {}).u || 0).join(',');
  const a = ARRS.map(k => (s[k] || []).map(r => r.id + ':' + (r.u || 0)).sort().join(';')).join('|');
  return o + '#' + a;
}
function normalizeState(s) {
  const d = defaultState();
  const o = Object.assign({}, s);
  for (const k of OBJS) o[k] = Object.assign({}, d[k], s[k] || {});
  o.cfg.loyalty = Object.assign({}, d.cfg.loyalty, (s.cfg || {}).loyalty || {});
  o.cfg.hours = Object.assign({}, d.cfg.hours, (s.cfg || {}).hours || {});
  for (const k of Object.keys(DEFAULT_TPL)) if (!o.tpl[k]) o.tpl[k] = DEFAULT_TPL[k];
  for (const k of ARRS) o[k] = Array.isArray(s[k]) ? s[k] : (k === 'services' ? d.services : []);
  return o;
}

/* ---------- IndexedDB ---------- */
const IDB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('slompo-nail', 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (store, mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(store, mode); const st = t.objectStore(store); const rq = fn(st); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); }); };
  return {
    get: (k, store = 'kv') => tx(store, 'readonly', s => s.get(k)),
    set: (k, v, store = 'kv') => tx(store, 'readwrite', s => s.put(v, k)),
    del: (k, store = 'kv') => tx(store, 'readwrite', s => s.delete(k)),
    keys: (store = 'photos') => tx(store, 'readonly', s => s.getAllKeys())
  };
})();
let DIRTY = false, SAVED_AT = 0;
const saveLocal = debounce(async () => { try { await IDB.set('state', S); await IDB.set('meta', { dirty: DIRTY, remoteV: SYNC.v, savedAt: now() }); SAVED_AT = now(); } catch (e) { console.error(e); try { localStorage.setItem('slompo_state', JSON.stringify(S)); } catch (_) { } } }, 250);
async function loadLocal() {
  try { const s = await IDB.get('state'); const m = await IDB.get('meta'); if (s) { S = normalizeState(s); DIRTY = !!(m && m.dirty); SYNC.v = (m && m.remoteV) || 0; return true; } } catch (e) { console.error(e); }
  try { const raw = localStorage.getItem('slompo_state'); if (raw) { S = normalizeState(JSON.parse(raw)); return true; } } catch (e) { }
  return false;
}
function commit(msg) { DIRTY = true; saveLocal(); SYNC.schedule(); if (msg) toast(msg); render(); }

/* ---------- fotos ---------- */
const PHOTO_URLS = {};
async function compressImage(file, max = 1400, q = .82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let { width: w, height: h } = img; const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    return { blob, w, h };
  } finally { URL.revokeObjectURL(url); }
}
async function addPhoto(file, extra) {
  const { blob, w, h } = await compressImage(file);
  const id = uid();
  await IDB.set(id, blob, 'photos');
  PHOTO_URLS[id] = URL.createObjectURL(blob);
  const rec = Object.assign({ id, date: today(), w, h, portfolio: false, caption: '' }, extra);
  upsert('photos', rec);
  SYNC.uploadPhoto(rec, blob);
  return rec;
}
function photoSrc(p) {
  if (PHOTO_URLS[p.id]) return PHOTO_URLS[p.id];
  IDB.get(p.id, 'photos').then(b => { if (b) { PHOTO_URLS[p.id] = URL.createObjectURL(b); $$(`img[data-ph="${p.id}"]`).forEach(i => i.src = PHOTO_URLS[p.id]); } else SYNC.downloadPhoto(p); }).catch(() => { });
  return 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#e9dcd6"/></svg>');
}
async function photoBlob(p) { let b = await IDB.get(p.id, 'photos').catch(() => null); if (!b && SYNC.sb && p.path) { const r = await SYNC.sb.storage.from('comprovantes').download(p.path); b = r.data; } return b; }

/* ---------- Pix (BR Code estático) ---------- */
function crc16(s) { let c = 0xFFFF; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); }
function pixPayload({ key, name, city, amount, txid = '***', desc = '' }) {
  if (!key) return '';
  const f = (id, v) => id + pad(v.length) + v;
  const clean = (s, n) => norm(s).toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, n) || 'NA';
  const type = S.studio.pixType || 'phone'; let k = key.trim();
  if (type === 'phone') k = '+55' + digits(k).replace(/^55(?=\d{10,11}$)/, '');
  else if (type === 'cpf' || type === 'cnpj') k = digits(k);
  else if (type === 'email') k = k.toLowerCase();
  const mai = f('00', 'br.gov.bcb.pix') + f('01', k) + (desc ? f('02', desc.slice(0, 40)) : '');
  let p = f('00', '01') + f('26', mai) + f('52', '0000') + f('53', '986') + (amount > 0 ? f('54', Number(amount).toFixed(2)) : '') + f('58', 'BR') + f('59', clean(name, 25)) + f('60', clean(city, 15)) + f('62', f('05', (txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  p += '6304'; return p + crc16(p);
}
function qrSvg(text, size = 210) {
  if (!window.qrcode || !text) return '';
  const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(text))); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/* ---------- WhatsApp e mensagens ---------- */
function waNumber(phone) { let d = digits(phone); if (!d) return ''; if (d.length <= 11) d = '55' + d.replace(/^0+/, ''); return d; }
function waLink(phone, text) { const n = waNumber(phone); return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text || ''); }
function openWa(phone, text) { if (!waNumber(phone)) { toast('Cliente sem WhatsApp cadastrado', true); return; } window.open(waLink(phone, text), '_blank'); }
function fillTpl(key, vars) {
  const st = S.studio; const t = (S.tpl[key] || DEFAULT_TPL[key] || '');
  const base = { estudio: st.name, profissional: st.pro, endereco: st.address, instagram: st.insta, avaliacao: st.review || ('instagram.com/' + st.insta), politica: st.policy, link: bookingUrl() };
  const v = Object.assign(base, vars);
  return t.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m);
}
function apptVars(a) {
  const c = byId('clients', a.clientId) || { name: a.clientName, phone: a.phone };
  const dep = a.deposit || 0;
  return {
    nome: c.name, primeiro_nome: firstName(c.name), data: fmtD(a.date), dia_semana: WDL[parseD(a.date).getDay()], hora: a.start,
    servico: apptTitle(a), valor: money(apptTotal(a)), sinal: money(dep),
    pix_copia_cola: pixPayload({ key: S.studio.pixKey, name: S.studio.pixName, city: S.studio.pixCity, amount: dep, txid: 'SINAL' + a.id.slice(-6) }) || '(cadastre sua chave Pix em Configurações)',
    ultima_visita: c.id ? fmtD(lastVisit(c.id) || '') : '',
    retorno: (() => { const rd = Math.max(0, ...apptSvcs(a).map(s => Number(s.returnDays || 0))); return rd ? fmtD(addDays(a.date, rd)) : 'quando quiser'; })(),
    dias: String(Math.max(0, diffDays(a.date, today())))
  };
}

/* ---------- regras de negócio ---------- */
const STATUS = { agendado: ['Agendado', 'info'], confirmado: ['Confirmado', 'ok'], concluido: ['Concluído', 'rose'], faltou: ['Faltou', 'bad'], cancelado: ['Cancelado', ''] };
const PAY = { pix: 'Pix', dinheiro: 'Dinheiro', credito: 'Crédito', debito: 'Débito', pacote: 'Pacote', outro: 'Outro' };
const EXP_CATS = ['Materiais', 'Aluguel', 'Energia/Água', 'Internet/Telefone', 'Cursos', 'Marketing', 'Equipamentos', 'Transporte', 'Impostos/MEI', 'Taxas de cartão', 'Outros'];
const SHAPES = ['Amendoado', 'Quadrado', 'Square redondo', 'Bailarina', 'Stiletto', 'Redondo', 'Oval', 'Natural'];
const LENGTHS = ['Curta', 'Média', 'Longa', 'Extra longa'];
const TECHS = ['Tips + gel', 'Molde F1', 'Fibra de vidro', 'Banho de gel', 'Esmaltação em gel', 'Esmaltação comum', 'Blindagem', 'Acrílico'];
function techLine(t) { if (!t) return ''; return [t.technique, t.shape, t.length, t.color && ('cor ' + t.color), t.brand, t.art && ('arte: ' + t.art)].filter(Boolean).join(' · '); }
function lastDone(cid, exceptId) { return clientAppts(cid).find(a => a.status === 'concluido' && a.id !== exceptId) || null; }
function avgRating(cid) { const r = clientAppts(cid).map(a => a.rating).filter(Boolean); return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0; }
const ISSUE_TYPES = ['Descolamento', 'Quebra', 'Lascou / trincou', 'Infiltração / levantamento', 'Esmalte manchado / desbotado', 'Alergia / irritação', 'Unha natural danificada', 'Outro'];
const ISSUE_ST = { pendente: ['Pendente', 'warn'], agendado: ['Reparo agendado', 'info'], resolvido: ['Resolvido', 'ok'] };
function issueDays(i) { const a = i.apptId ? byId('appts', i.apptId) : null; return a ? diffDays(a.date, i.date) : null; }
function issueWarranty(i) { const d = issueDays(i); return d != null && d <= Number(S.cfg.warrantyDays || 0); }
function doneAppts(cid) { return clientAppts(cid).filter(a => a.status === 'concluido'); }
const ORIGINS = ['Instagram', 'Indicação', 'WhatsApp', 'Google', 'Passou na frente', 'Link de agendamento', 'Outro'];
function apptSvcs(a) { return (a.serviceIds || []).map(id => byId('services', id) || (S.services.find(s => s.id === id))).filter(Boolean); }
function apptTitle(a) { if (a.kind === 'block') return a.blockLabel || 'Bloqueado'; const s = apptSvcs(a); return a.title || (s.length ? s.map(x => x.name).join(' + ') : 'Atendimento'); }
function apptColor(a) { const s = apptSvcs(a)[0]; return a.kind === 'block' ? '#888' : (s && s.color) || '#c98f80'; }
function apptTotal(a) { return Math.max(0, (Number(a.price) || 0) - (Number(a.discount) || 0)); }
function apptEnd(a) { return toHM(toMin(a.start) + (Number(a.dur) || 0)); }
function isActive(a) { return !a.del && a.status !== 'cancelado'; }
function dayAppts(d) { return L('appts').filter(a => a.date === d).sort((x, y) => toMin(x.start) - toMin(y.start)); }
function clientAppts(cid) { return L('appts').filter(a => a.clientId === cid && a.kind !== 'block').sort((x, y) => (y.date + y.start).localeCompare(x.date + x.start)); }
function lastVisit(cid) { const a = clientAppts(cid).find(a => a.status === 'concluido'); return a ? a.date : null; }
function nextAppt(cid) { const t = today(); return clientAppts(cid).filter(a => a.date >= t && ['agendado', 'confirmado'].includes(a.status)).pop() || null; }
function clientStats(cid) {
  const as = clientAppts(cid); const done = as.filter(a => a.status === 'concluido');
  const spent = done.reduce((s, a) => s + paidAmount(a), 0);
  return { visits: done.length, spent, avg: done.length ? spent / done.length : 0, noshow: as.filter(a => a.status === 'faltou').length, last: done[0] ? done[0].date : null, first: done.length ? done[done.length - 1].date : null, debt: as.filter(a => a.fee && !a.feePaid).reduce((s, a) => s + Number(a.fee || 0), 0) };
}
function paidAmount(a) { if (a.status !== 'concluido') return 0; if (a.pay && a.pay.method === 'pacote') return 0; return a.pay ? Number(a.pay.amount || 0) : apptTotal(a); }
function conflicts(a) {
  const s = toMin(a.start), e = s + Number(a.dur || 0), buf = Number(S.cfg.buffer || 0);
  return L('appts').filter(b => b.id !== a.id && b.date === a.date && isActive(b) && b.status !== 'faltou' && (!a.staffId || !b.staffId || a.staffId === b.staffId)).filter(b => { const bs = toMin(b.start), be = bs + Number(b.dur || 0); return s < be + (b.kind === 'block' ? 0 : buf) && bs < e + (a.kind === 'block' ? 0 : buf); });
}
function openHours(d) { const h = S.cfg.hours[parseD(d).getDay()]; return h && h[0] && h[1] ? h : null; }
function freeSlots(d, dur, busyList) {
  const h = openHours(d); if (!h) return [];
  const step = Number(S.cfg.step || 30), buf = Number(S.cfg.buffer || 0);
  const busy = (busyList || L('appts').filter(a => a.date === d && isActive(a) && a.status !== 'faltou').map(a => [toMin(a.start), toMin(a.start) + Number(a.dur || 0) + (a.kind === 'block' ? 0 : buf)]));
  if (S.cfg.lunch && S.cfg.lunch[0]) busy.push([toMin(S.cfg.lunch[0]), toMin(S.cfg.lunch[1])]);
  const out = []; const minStart = d === today() ? toMin(nowHM()) + Number(S.cfg.minAdvH || 0) * 60 : -1;
  for (let m = toMin(h[0]); m + dur <= toMin(h[1]); m += step) { if (m < minStart) continue; if (!busy.some(([bs, be]) => m < be && bs < m + dur)) out.push(toHM(m)); }
  return out;
}
function birthdayMD(c) { if (!c.birth) return null; const p = c.birth.split('-'); return p.length === 3 ? p[1] + '-' + p[2] : c.birth; }
function loyaltyCount(cid) { const lo = S.cfg.loyalty; if (!lo.on) return null; const v = clientStats(cid).visits; const used = L('appts').filter(a => a.clientId === cid && a.loyaltyUsed).length; return { done: v - used * lo.every, every: lo.every }; }
function monthRange(ym) { const [y, m] = ym.split('-').map(Number); const a = ymd(new Date(y, m - 1, 1)); const b = ymd(new Date(y, m, 0)); return [a, b]; }
function finance(from, to) {
  const ins = [], outs = [];
  for (const a of L('appts')) {
    if (a.kind === 'block') continue;
    const c = byId('clients', a.clientId); const nm = (c && c.name) || a.clientName || 'Cliente';
    if (a.status === 'concluido' && a.pay && a.pay.method !== 'pacote') { const d = a.pay.at || a.date; if (d >= from && d <= to) ins.push({ date: d, amount: Number(a.pay.amount || 0), desc: apptTitle(a) + ' — ' + nm, method: a.pay.method, src: 'appt', ref: a.id }); }
    else if (a.status === 'concluido' && !a.pay) { if (a.date >= from && a.date <= to) ins.push({ date: a.date, amount: apptTotal(a), desc: apptTitle(a) + ' — ' + nm, method: 'outro', src: 'appt', ref: a.id }); }
    if (a.status !== 'concluido' && a.depositPaid && a.deposit && (a.status === 'faltou' || a.status === 'cancelado')) { const d = a.depositAt || a.date; if (d >= from && d <= to) ins.push({ date: d, amount: Number(a.deposit), desc: 'Sinal retido — ' + nm, method: 'pix', src: 'appt', ref: a.id }); }
    if (a.fee && a.feePaid) { const d = a.feeAt || a.date; if (d >= from && d <= to) ins.push({ date: d, amount: Number(a.fee), desc: 'Multa por falta — ' + nm, method: a.feeMethod || 'pix', src: 'appt', ref: a.id }); }
  }
  for (const p of L('cpkgs')) if (p.paid && p.boughtAt >= from && p.boughtAt <= to) { const c = byId('clients', p.clientId); ins.push({ date: p.boughtAt, amount: Number(p.price || 0), desc: 'Pacote ' + p.name + ' — ' + ((c && c.name) || ''), method: p.method || 'pix', src: 'pkg', ref: p.id }); }
  for (const t of L('tx')) if (t.date >= from && t.date <= to) (t.type === 'in' ? ins : outs).push({ date: t.date, amount: Number(t.amount || 0), desc: t.desc || t.cat, method: t.method, cat: t.cat, fixed: t.fixed, src: 'tx', ref: t.id });
  // despesas recorrentes mensais
  for (const t of L('tx')) if (t.type === 'out' && t.recurring && t.date < from) {
    const [y, m] = from.split('-').map(Number); const day = Math.min(Number(t.date.slice(8)), new Date(y, m, 0).getDate()); const d = from.slice(0, 8) + pad(day);
    if (d >= from && d <= to && !L('tx').some(x => x.recurOf === t.id && x.date.slice(0, 7) === from.slice(0, 7))) outs.push({ date: d, amount: Number(t.amount || 0), desc: (t.desc || t.cat) + ' (recorrente)', method: t.method, cat: t.cat, fixed: true, src: 'rec', ref: t.id });
  }
  const sum = a => a.reduce((s, x) => s + x.amount, 0);
  return { ins: ins.sort((a, b) => b.date.localeCompare(a.date)), outs: outs.sort((a, b) => b.date.localeCompare(a.date)), tin: sum(ins), tout: sum(outs) };
}
function bookingLive() { return !!(S.cfg.slug && SYNC.enabled && SYNC.bookingDb !== false); }
function bookingUrl() { const base = APP_URL + 'agendar.html' + (S.cfg.slug ? '?p=' + encodeURIComponent(S.cfg.slug) : ''); return bookingLive() ? base : base + '#c=' + encodeBookingCfg(); }
function publicBookingData(daysAhead) {
  const st = S.studio, cfg = S.cfg; const t = today(); const end = addDays(t, Number(daysAhead || cfg.maxDays || 45));
  const busy = {};
  for (const a of L('appts')) { if (a.date < t || a.date > end || !isActive(a) || a.status === 'faltou') continue; (busy[a.date] = busy[a.date] || []).push([toMin(a.start), toMin(a.start) + Number(a.dur || 0) + (a.kind === 'block' ? 0 : Number(cfg.buffer || 0))]); }
  return {
    v: 1, name: st.name, pro: st.pro, whats: waNumber(st.whats), insta: st.insta, address: st.address, policy: st.policy,
    pix: !!st.pixKey, depositPct: Number(cfg.depositPct || 0),
    hours: cfg.hours, lunch: cfg.lunch, step: Number(cfg.step || 30), buffer: Number(cfg.buffer || 0), minAdvH: Number(cfg.minAdvH || 0), maxDays: Number(cfg.maxDays || 45),
    services: L('services').filter(s => s.active !== false && s.online !== false).map(s => ({ id: s.id, n: s.name, c: s.cat, p: Number(s.price || 0), d: Number(s.dur || 0), ds: s.desc || '', dep: Number(s.depositPct || 0) })),
    busy, gen: new Date().toISOString()
  };
}
function encodeBookingCfg() { const d = publicBookingData(21); delete d.busy; delete d.gen; d.services.forEach(x => delete x.ds); d.policy = (d.policy || '').slice(0, 220); try { return btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { return ''; } }

/* ---------- calendário (.ics) ---------- */
function icsFor(a) {
  const c = byId('clients', a.clientId);
  const dt = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Slompo Nail//PT-BR', 'BEGIN:VEVENT', 'UID:' + a.id + '@slomponail', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART:' + dt(a.date, a.start), 'DTEND:' + dt(a.date, apptEnd(a)), 'SUMMARY:' + (apptTitle(a) + (c ? ' — ' + c.name : '')).replace(/[,;]/g, ' '), 'LOCATION:' + (S.studio.address || '').replace(/[,;]/g, ' '), 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return new Blob([body], { type: 'text/calendar' });
}
function downloadBlob(blob, name) { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
async function shareOrCopy(text, title) { if (navigator.share) { try { await navigator.share({ title: title || S.studio.name, text }); return; } catch (e) { if (e.name === 'AbortError') return; } } copyText(text); }
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Copiado'); } catch (_) { toast('Não foi possível copiar', true); } ta.remove(); } }

/* ---------- sincronização (Supabase) ---------- */
const SYNC = {
  sb: null, user: null, hh: null, v: 0, busy: false, chan: null, reqChan: null, bookingDb: null, status: 'local', requests: [], lastErr: '',
  get enabled() { return !!(this.sb && this.user && this.hh); },
  init() {
    if (!CFG.url || !CFG.key || !window.supabase) return false;
    this.sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'fin2028_auth' } }); // mesma sessão do app Finanças (mesmo endereço)
    return true;
  },
  async session() { if (!this.sb) return null; try { const { data } = await this.sb.auth.getSession(); this.user = data.session ? data.session.user : null; } catch (e) { this.user = null; } return this.user; },
  famCache() { try { return JSON.parse(localStorage.getItem('fin2028_hh') || 'null'); } catch (e) { return null; } },
  async findHousehold(create) {
    const { data, error } = await this.sb.from('members').select('display_name,households(id,name,invite_code)').eq('user_id', this.user.id).limit(1);
    if (error) { const c = this.famCache(); if (c && c.user === this.user.id) { this.hh = { id: c.id, name: c.name, invite_code: c.invite_code }; return this.hh; } throw error; }
    if (data && data.length && data[0].households) { this.hh = data[0].households; return this.hh; }
    if (!create) return null;
    const r = await this.sb.rpc('create_household', { p_name: 'Slompo Nail Designer', p_display: S.studio.pro || 'Geovana' });
    if (r.error) throw r.error; this.hh = Array.isArray(r.data) ? r.data[0] : r.data; return this.hh;
  },
  setStatus(s, err) { this.status = s; this.lastErr = err || ''; const el = $('#syncdot'); if (el) el.outerHTML = syncDot(); },
  async pull() {
    if (!this.enabled || !online()) return;
    const { data, error } = await this.sb.from('app_state').select('data,version').eq('household_id', this.hh.id).eq('app', APPKEY).maybeSingle();
    if (error) throw error;
    if (data) { const merged = normalizeState(mergeState(S, data.data)); const changed = stateSig(merged) !== stateSig(data.data); S = merged; this.v = Number(data.version); if (changed) DIRTY = true; saveLocal(); safeRender(); }
    else { this.v = 0; DIRTY = true; }
  },
  schedule: debounce(function () { SYNC.push(); SYNC.publishBooking(); }, 1200),
  async push() {
    if (!this.enabled || !online() || this.busy) return;
    this.busy = true; this.setStatus('sync');
    try {
      if (!DIRTY) { await this.pull(); }
      for (let i = 0; i < 4 && DIRTY; i++) {
        const snap = clone(S); const wasV = this.v;
        const { data, error } = await this.sb.rpc('save_state', { p_household: this.hh.id, p_app: APPKEY, p_data: snap, p_version: wasV });
        if (!error) { this.v = Number(Array.isArray(data) ? data[0] : data); if (stateSig(S) === stateSig(snap)) DIRTY = false; saveLocal(); break; }
        if (String(error.message || '').includes('conflict')) { await this.pull(); continue; }
        throw error;
      }
      this.setStatus('ok');
    } catch (e) { console.error(e); this.setStatus('err', e.message || String(e)); }
    finally { this.busy = false; if (DIRTY && this.status === 'ok') setTimeout(() => this.push(), 800); }
  },
  subscribe() {
    if (!this.enabled) return;
    try { if (this.chan) this.sb.removeChannel(this.chan); } catch (e) { }
    this.chan = this.sb.channel('nail-' + this.hh.id).on('postgres_changes', { event: '*', schema: 'public', table: 'app_state', filter: 'household_id=eq.' + this.hh.id }, p => { const r = p.new || {}; if (r.app !== APPKEY) return; if (Number(r.version) === this.v) return; this.pull().catch(() => { }); }).subscribe();
  },
  async joinFamily(code, name) {
    if (!this.user) { const { data, error } = await this.sb.auth.signInAnonymously(); if (error) throw error; this.user = data.user; }
    const { data, error } = await this.sb.rpc('join_household', { p_code: String(code).trim().toUpperCase(), p_display: name || S.studio.pro || 'Geovana' });
    if (error) throw error; this.hh = Array.isArray(data) ? data[0] : data; return this.hh;
  },
  async uploadPhoto(rec, blob) {
    if (!this.enabled || !online()) return;
    const path = this.hh.id + '/slompo-nail/' + rec.id + '.jpg';
    const { error } = await this.sb.storage.from('comprovantes').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
    if (!error) { const r = byId('photos', rec.id); if (r) { r.path = path; upsert('photos', r); DIRTY = true; saveLocal(); this.schedule(); } }
  },
  async downloadPhoto(p) {
    if (!this.enabled || !p.path || this['dl_' + p.id]) return; this['dl_' + p.id] = 1;
    try { const { data, error } = await this.sb.storage.from('comprovantes').download(p.path); if (error || !data) return; await IDB.set(p.id, data, 'photos'); PHOTO_URLS[p.id] = URL.createObjectURL(data); $$(`img[data-ph="${p.id}"]`).forEach(i => i.src = PHOTO_URLS[p.id]); } catch (e) { }
  },
  async uploadPending() { if (!this.enabled) return; for (const p of L('photos')) if (!p.path) { const b = await IDB.get(p.id, 'photos').catch(() => null); if (b) await this.uploadPhoto(p, b); } },
  publishBooking: debounce(async function () {
    const self = SYNC; if (!self.enabled || !online() || !S.cfg.slug || self.bookingDb === false) return;
    const row = { slug: S.cfg.slug, household_id: self.hh.id, data: Object.assign(publicBookingData(), { on: S.cfg.bookingOn !== false }), updated_at: new Date().toISOString() };
    const { error } = await self.sb.from('nail_booking_pages').upsert(row, { onConflict: 'slug' });
    if (error) { console.warn(error); if (/relation|does not exist|schema cache/i.test(error.message || '')) self.bookingDb = false; else self.bookingErr = error.message; safeRender(); } else { self.bookingDb = true; self.bookingErr = ''; }
  }, 2500),
  async loadRequests() {
    if (!this.enabled || !online() || this.bookingDb === false) return;
    const { data, error } = await this.sb.from('nail_booking_requests').select('*').eq('household_id', this.hh.id).eq('status', 'novo').order('created_at', { ascending: false }).limit(100);
    if (error) { if (/relation|does not exist|schema cache/i.test(error.message || '')) this.bookingDb = false; return; }
    this.bookingDb = true; this.requests = data || []; safeRender();
    if (!this.reqChan) this.reqChan = this.sb.channel('nreq-' + this.hh.id).on('postgres_changes', { event: '*', schema: 'public', table: 'nail_booking_requests', filter: 'household_id=eq.' + this.hh.id }, p => { this.loadRequests(); if (p.eventType === 'INSERT') { toast('Novo pedido de horário pelo link! 💅'); try { navigator.vibrate && navigator.vibrate(80); } catch (e) { } } }).subscribe();
  },
  async setRequest(id, status) { if (!this.enabled) return; await this.sb.from('nail_booking_requests').update({ status }).eq('id', id); this.requests = this.requests.filter(r => r.id !== id); }
};
function syncDot() {
  const m = { local: ['Só neste aparelho', 'var(--ink3)'], ok: ['Sincronizado', 'var(--ok)'], sync: ['Sincronizando…', 'var(--warn)'], err: ['Sem sincronizar — tentará de novo', 'var(--bad)'], off: ['Sem internet — salvo no aparelho', 'var(--warn)'] };
  const s = !SYNC.enabled ? 'local' : (!online() ? 'off' : SYNC.status); const [t, c] = m[s] || m.local;
  return `<span id="syncdot" class="tiny faint row" style="gap:6px" title="${esc(SYNC.lastErr)}"><i class="dot" style="background:${c};width:8px;height:8px"></i>${t}</span>`;
}
