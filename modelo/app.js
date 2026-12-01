// Rotas por URL: usadas também pelos Atalhos da Apple (ex.: #/novo?texto=Leite)
const telas = {
  inicio: () => `<div class="card"><b>Tudo pronto</b><p class="sub">Itens salvos neste aparelho: ${dados().length}</p></div>` +
    dados().map(i => `<div class="card">${esc(i.texto)}<div class="sub">${new Date(i.em).toLocaleString('pt-BR')}</div></div>`).join(''),
  novo: (q) => `<div class="card"><label class="sub">Texto</label><input id="txt" value="${esc(q.get('texto')||'')}"><button class="prim" id="salvar">Salvar</button></div>`,
  ajustes: () => `<div class="card"><b>Backup</b><p class="sub">Exporte seus dados em JSON.</p><button class="prim" id="exportar">Exportar backup</button></div>`
};
const nomes = {inicio:'Início', novo:'Novo', ajustes:'Ajustes'};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dados = () => { try { return JSON.parse(localStorage.getItem('itens')||'[]'); } catch { return []; } };
const gravar = l => { try { localStorage.setItem('itens', JSON.stringify(l)); } catch {} };

function render(){
  const [rota, qs] = (location.hash.slice(2) || 'inicio').split('?');
  const r = telas[rota] ? rota : 'inicio', q = new URLSearchParams(qs||'');
  document.getElementById('titulo').textContent = nomes[r];
  document.getElementById('tela').innerHTML = telas[r](q);
  document.querySelectorAll('.abas a').forEach(a => a.classList.toggle('ativa', a.dataset.r === r));
  document.getElementById('salvar')?.addEventListener('click', () => {
    const t = document.getElementById('txt').value.trim(); if (!t) return;
    gravar([{texto:t, em:Date.now()}, ...dados()]); location.hash = '#/inicio';
  });
  document.getElementById('exportar')?.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(dados(),null,2)],{type:'application/json'}));
    a.download = 'backup.json'; a.click();
  });
}
addEventListener('hashchange', render); render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => {
      const n = reg.installing;
      n.addEventListener('statechange', () => {
        if (n.state === 'installed' && navigator.serviceWorker.controller) {
          document.getElementById('aviso').hidden = false;
          document.getElementById('atualizar').onclick = () => { n.postMessage('pular'); location.reload(); };
        }
      });
    });
  });
}
