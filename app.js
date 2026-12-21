/* Portfólio público (item 327): a galeria no jeito da Vitrine de Conteúdo do PC. Fileiras por projeto que rolam para o
   lado, cartão com capa e a peça abrindo por cima. O topo, os números, os passos e o contato estão escritos no HTML; este
   arquivo só desenha a galeria, com os dados de script#dados. Não pede nada a servidor nem grava nada fora desta aba.
   Lugar: fechar a peça (X, Esc, toque fora, Voltar) não redesenha nem rola nada; cada vista guarda a rolagem da página e de
   cada fileira no sessionStorage desta aba, e volta a ela depois de trocar de vista ou recarregar. */
'use strict';

const D = JSON.parse(document.getElementById('dados').textContent);
const PECAS = new Map(D.pecas.map(p => [p.id, p]));
const LISTA = D.projetos.flatMap(pr => pr.ids.map(id => PECAS.get(id)));
const ICONE = Object.assign({
  inicio: '<path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15V14H9v6.5H5.5A1.5 1.5 0 0 1 4 19z"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  esq: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  dir: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  abrir: '<path d="M13.5 4.5h6v6"/><path d="M19.5 4.5l-8 8"/><path d="M17.5 13.5v5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18.5V8A1.5 1.5 0 0 1 6 6.5h5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  alerta: '<path d="M12 4.5l8.5 15h-17z"/><path d="M12 10v4.5M12 17.2v.3"/>',
}, D.icones);
const ICONE_FILTRO = { sistemas: 'sistema', sites: 'site', videos: 'video', imagens: 'imagem', ferramentas: 'ferramenta' };
const ANCORA = { '#contato': 'contato', '#como-trabalho': 'como-trabalho', '#destaques': 'destaques', '#tudo': 'tudo' };

let filtroTipo = '';
let busca = '';
let aberta = null;
let midiaAtual = 0;
let vistaDesenhada = '';
let origem = null;  // { id, fileira } do cartão tocado: recebe o foco ao fechar
let empurrou = false;  // a peça aberta ganhou uma entrada no histórico (pushState): fechar = voltar uma entrada

function ic(nome, cls) {
  return `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONE[nome] || ICONE.imagem}</svg>`;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function semAcento(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function urlSegura(u) { return /^https:\/\/[^\s"'<>]+$/i.test(u || '') ? u : ''; }
const nomeTipo = p => D.tipos[p.tipo] || p.tipo;
function dataBr(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; }
function duracao(s) { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
/* o link principal da peça e o nome do botão: vídeo publicado se "vê"; o resto é site no ar */
function linkPrincipal(p) { return (p.links || []).map(l => urlSegura(l.url)).find(Boolean) || ''; }
const nomeLink = p => (p.tipo === 'video' ? 'Ver publicado' : 'Abrir site');

/* ---------- filtros ---------- */
function passaBusca(p) {
  if (!busca) return true;
  const alvo = semAcento([p.titulo, p.projeto, nomeTipo(p), p.texto].join(' '));
  return busca.split(/\s+/).every(t => alvo.includes(t));
}
const passa = p => (!filtroTipo || p.tipo === filtroTipo) && passaBusca(p);

/* ---------- vistas: #inicio, #f/<filtro>, #projeto/<nome> ---------- */
function vistaDe(hash) {
  const h = decodeURIComponent((hash || '').replace(/^#/, ''));
  if (h.startsWith('projeto/') && D.projetos.some(pr => pr.nome === h.slice(8))) return { nome: 'projeto', projeto: h.slice(8), hash: '#projeto/' + encodeURIComponent(h.slice(8)) };
  if (h.startsWith('f/') && D.filtros.some(f => f[0] === h.slice(2))) return { nome: 'filtro', filtro: h.slice(2), hash: '#f/' + h.slice(2) };
  return { nome: 'inicio', hash: '#inicio' };
}
let vistaHash = '#inicio';

function menu(v) {
  const itens = [['#inicio', 'Início', 'inicio', '', v.nome === 'inicio']]
    .concat(D.filtros.map(([f, nome]) => ['#f/' + f, nome, ICONE_FILTRO[f], LISTA.filter(p => p.filtro === f).length, v.filtro === f]));
  document.getElementById('lado').innerHTML = itens.map(([href, nome, icone, n, ativo]) =>
    `<a href="${href}" class="${ativo ? 'ativo' : ''}" title="${esc(nome)}"${ativo ? ' aria-current="page"' : ''}>${ic(icone)}<b>${esc(nome)}</b>${n !== '' ? `<span class="n">${n}</span>` : ''}</a>`).join('');
}

function selo(p) {
  return (p.postado ? `<i class="chip postado">${p.tipo === 'video' ? 'Publicado' : 'No ar'}</i>` : '')
    + (p.exemplo ? '<i class="chip exemplo">Exemplo</i>' : '');
}
function cartao(p, comProjeto) {
  const capa = p.capa ? `<img src="${esc(p.capa)}" alt="" loading="lazy" decoding="async">` : `<span class="sem-capa">${ic(p.tipo)}</span>`;
  const video = p.midia.some(m => m.tipo === 'video');
  const link = linkPrincipal(p);
  return `<div class="cartao" data-id="${esc(p.id)}"><a class="c-ir" href="#p/${esc(p.id)}">
    <span class="capa">${capa}<span class="selo">${selo(p)}</span>${video ? '<span class="play"></span>' : ''}</span>
    <span class="c-tipo">${esc(nomeTipo(p))}${comProjeto ? ' · ' + esc(p.projeto) : ''}</span>
    <span class="c-titulo">${esc(p.titulo)}</span>
  </a>${link ? `<div class="c-acoes"><a class="c-bt c-site" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${ic('abrir')}${nomeLink(p)}</a></div>` : ''}</div>`;
}
function fileira(titulo, lista, alvo, comProjeto, id) {
  return `<section class="fileira"${id ? ` id="${id}"` : ''}>
    <div class="f-cab"><h2>${alvo ? `<a href="${alvo}">${esc(titulo)}${ic('dir')}</a>` : esc(titulo)}</h2><span class="conta">${lista.length}</span></div>
    <div class="f-corpo"><button class="seta esq" type="button" aria-label="Voltar a fileira">${ic('esq')}</button>
    <div class="trilho">${lista.map(p => cartao(p, comProjeto)).join('')}</div>
    <button class="seta dir" type="button" aria-label="Avançar a fileira">${ic('dir')}</button></div>
  </section>`;
}
function chipsTipo(lista) {
  const conta = {};
  for (const p of lista) conta[p.tipo] = (conta[p.tipo] || 0) + 1;
  const tipos = Object.keys(D.tipos).filter(t => conta[t] || t === filtroTipo);
  return `<div class="tipos" role="group" aria-label="Filtrar por tipo">
    <button type="button" data-tipo="" aria-pressed="${!filtroTipo}">Todos<span>${lista.length}</span></button>
    ${tipos.map(t => `<button type="button" data-tipo="${t}" aria-pressed="${filtroTipo === t}">${esc(D.tipos[t])}<span>${conta[t] || 0}</span></button>`).join('')}
  </div>`;
}
function porProjeto(lista) {
  const ids = new Set(lista.map(p => p.id));
  return D.projetos.map(pr => [pr.nome, pr.ids.filter(id => ids.has(id)).map(id => PECAS.get(id))]).filter(x => x[1].length);
}

function desenhar(v) {
  vistaDesenhada = v.hash;
  document.body.dataset.vista = v.nome === 'inicio' ? 'inicio' : 'outra';
  menu(v);
  let html = '';
  if (v.nome === 'inicio') {
    html += chipsTipo(LISTA.filter(passaBusca));
    const dest = D.destaques.map(id => PECAS.get(id)).filter(passa);
    if (dest.length) html += fileira('Destaques', dest, '', true, 'destaques');
    html += '<div id="tudo"></div>';
    for (const [proj, lista] of porProjeto(LISTA.filter(passa))) html += fileira(proj, lista, '#projeto/' + encodeURIComponent(proj), false);
  } else if (v.nome === 'filtro') {
    const nome = D.filtros.find(f => f[0] === v.filtro)[1];
    const doFiltro = LISTA.filter(p => p.filtro === v.filtro);
    html += `<div class="cabeca"><h1>${esc(nome)}</h1><p>${doFiltro.length} trabalhos, em fileiras por projeto.</p></div>`;
    html += chipsTipo(doFiltro.filter(passaBusca));
    for (const [proj, lista] of porProjeto(doFiltro.filter(passa))) html += fileira(proj, lista, '#projeto/' + encodeURIComponent(proj), false);
  } else {
    const pr = D.projetos.find(x => x.nome === v.projeto);
    const todas = pr.ids.map(id => PECAS.get(id));
    html += `<div class="cabeca"><h1>${esc(pr.nome)}</h1><p class="sobre-proj">${todas.length} ${todas.length === 1 ? 'trabalho' : 'trabalhos'}. ${esc(pr.sobre)}</p></div>`;
    html += chipsTipo(todas.filter(passaBusca));
    html += `<div class="grade">${todas.filter(passa).map(p => cartao(p, false)).join('')}</div>`;
  }
  if (html.indexOf('class="cartao"') < 0) html += '<p class="vazio">Nenhum trabalho com esse filtro ou busca.</p>';
  document.getElementById('galeria').innerHTML = html;
  ligarSetas();
}
function ligarSetas() {
  for (const f of document.querySelectorAll('.f-corpo')) {
    const t = f.querySelector('.trilho');
    f.querySelector('.esq').onclick = () => t.scrollBy({ left: -t.clientWidth * 0.85, behavior: 'smooth' });
    f.querySelector('.dir').onclick = () => t.scrollBy({ left: t.clientWidth * 0.85, behavior: 'smooth' });
  }
}

/* ---------- lugar de cada vista (rolagem da página e de cada fileira), só nesta aba ---------- */
const LUGAR = 'portfolio-lugar/';
const tituloFileira = s => s.querySelector('.f-cab h2').textContent;
function lugarAgora() {
  const lados = {};
  for (const s of document.querySelectorAll('#galeria .fileira')) lados[tituloFileira(s)] = s.querySelector('.trilho').scrollLeft;
  return { y: window.scrollY, lados };
}
let tGuardar = 0;
function guardarLugar() {
  clearTimeout(tGuardar);
  if (busca || filtroTipo || !vistaDesenhada) return;  /* o lugar guardado é sempre o da lista inteira */
  try { sessionStorage.setItem(LUGAR + vistaDesenhada, JSON.stringify(lugarAgora())); } catch (e) { /* sem espaço ou bloqueado */ }
}
function lerLugar(hash) {
  try {
    const l = JSON.parse(sessionStorage.getItem(LUGAR + hash) || 'null');
    return l && typeof l.y === 'number' && l.lados ? l : null;
  } catch (e) { return null; }
}
function voltarAoLugar(l) {
  for (const s of document.querySelectorAll('#galeria .fileira')) {
    const x = l.lados[tituloFileira(s)];
    if (typeof x === 'number') s.querySelector('.trilho').scrollLeft = x;
  }
  window.scrollTo(0, l.y);
}
document.addEventListener('scroll', () => { if (aberta) return; clearTimeout(tGuardar); tGuardar = setTimeout(guardarLugar, 150); }, true);
window.addEventListener('pagehide', () => { if (!aberta) guardarLugar(); });

/* ---------- peça aberta ---------- */
function visor(p) {
  if (!p.midia.length) {
    return `<div class="visor sem so-um">${p.capa ? `<img src="${esc(p.capa)}" alt="">` : ic(p.tipo)}</div>`;
  }
  const i = Math.min(midiaAtual, p.midia.length - 1), m = p.midia[i];
  const src = esc(m.src);
  const corpo = m.tipo === 'video'
    ? `<video controls preload="metadata" playsinline src="${src}"${m.capa ? ` poster="${esc(m.capa)}"` : ''}></video>`
    : `<img src="${src}" alt="${esc(p.titulo)}, ${i + 1} de ${p.midia.length}">`;
  const muitas = p.midia.length > 1;
  const rot = m.tipo === 'video' ? `Vídeo, ${duracao(m.dur)}` : `Imagem${m.exemplo ? ' · Exemplo, dados inventados' : ''}`;
  const cheia = m.tipo === 'video' ? '' : `<a class="v-cheia" href="${src}" target="_blank" rel="noopener">Tamanho cheio</a>`;
  const setas = muitas ? `<button class="v-seta esq" type="button" data-passo="-1" aria-label="Anterior">${ic('esq')}</button><button class="v-seta dir" type="button" data-passo="1" aria-label="Próximo">${ic('dir')}</button>` : '';
  const lista = muitas ? `<div class="versoes">${p.midia.map((x, k) => `<button type="button" data-m="${k}" aria-pressed="${k === i}" title="${x.tipo === 'video' ? 'Vídeo' : 'Imagem'} ${k + 1}">${k + 1}</button>`).join('')}</div>` : '';
  const classe = muitas ? 'visor' : 'visor so-um';
  return `<div class="${classe}">${corpo}${setas}</div><div class="v-rodape"><span class="v-conta">${muitas ? `${i + 1} de ${p.midia.length}` : ''}</span><span class="v-rot">${esc(rot)}</span>${cheia}</div>${lista}`;
}
function desenharPeca() {
  const p = aberta;
  for (const v of document.querySelectorAll('#j-peca video')) v.pause();
  document.getElementById('j-peca').innerHTML = visor(p);
  const pr = D.projetos.find(x => x.nome === p.projeto);
  const principal = linkPrincipal(p);
  const links = (p.links || []).map(l => {
    const u = urlSegura(l.url);
    if (!u) return '';
    return u === principal
      ? `<a class="btn b-site" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('abrir')}${nomeLink(p)}</a>`
      : `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('link')}${esc(l.rotulo)}</a>`;
  }).filter(Boolean);
  document.getElementById('j-info').innerHTML = `
    <div class="linha">${selo(p)}<span>${esc(nomeTipo(p))}</span><span>${esc(p.projeto)}</span>${p.data ? `<span>${esc(dataBr(p.data))}</span>` : ''}</div>
    <h2 id="j-titulo">${esc(p.titulo)}</h2>
    <p class="desc">${esc(p.texto)}</p>
    ${p.exemplo ? `<p class="alerta">${ic('alerta')}<span>Exemplo: as telas usam dados inventados.</span></p>` : ''}
    ${links.length ? `<div class="acoes">${links.join('')}</div>` : ''}
    ${pr && pr.sobre ? `<p class="sobre"><b>${esc(pr.nome)}:</b> ${esc(pr.sobre)}</p>` : ''}`;
}
function abrirPeca(id) {
  const p = PECAS.get(id);
  if (!p) return false;
  if (!aberta || aberta.id !== id) midiaAtual = 0;
  aberta = p;
  document.getElementById('janela').hidden = false;
  document.documentElement.classList.add('trava');
  desenharPeca();
  document.getElementById('j-fechar').focus({ preventScroll: true });
  return true;
}
/* Fecha sem rolar nada: a vista de baixo não é redesenhada, então a página e as fileiras ficam onde estavam. */
function fecharPeca() {
  const j = document.getElementById('janela');
  for (const v of j.querySelectorAll('video')) v.pause();
  const id = aberta && aberta.id;
  j.hidden = true;
  document.getElementById('j-peca').innerHTML = '';
  document.documentElement.classList.remove('trava');
  aberta = null;
  empurrou = false;
  if (id && origem && origem.id === id) {
    const c = [...document.querySelectorAll(`#galeria .cartao[data-id="${CSS.escape(id)}"]`)]
      .find(e => { const s = e.closest('.fileira'); return (s ? tituloFileira(s) : '') === origem.fileira; });
    const a = c && c.querySelector('.c-ir');
    if (a) a.focus({ preventScroll: true });
  }
}
let fechando = 0;
function fechar() {
  if (!aberta) return;
  if (empurrou && history.state && history.state.peca === aberta.id) {
    const marca = ++fechando;
    history.back();  /* a volta chega no popstate, que fecha; se não chegar, fecha trocando a entrada */
    setTimeout(() => { if (marca === fechando && aberta) { history.replaceState(null, '', vistaHash); fecharPeca(); } }, 600);
    return;
  }
  history.replaceState(null, '', vistaHash);
  fecharPeca();
}

/* ---------- rotas ---------- */
function irParaVista(hash) {
  const v = vistaDe(hash);
  if (aberta) fecharPeca();
  if (v.hash === vistaDesenhada) return;  /* fechar a peça não é trocar de vista: nada de redesenhar nem rolar */
  if (vistaDesenhada) guardarLugar();
  vistaHash = v.hash;
  desenhar(v);
  const l = !busca && !filtroTipo && lerLugar(v.hash);
  if (l) voltarAoLugar(l); else window.scrollTo(0, 0);
}
/* endereços antigos da página: #<peça> (e #<peça>-d dos destaques) abrem a peça; #contato, #destaques e #tudo levam ao lugar */
function pecaAntiga(h) {
  const id = decodeURIComponent(h.slice(1));
  if (PECAS.has(id)) return id;
  if (id.endsWith('-d') && PECAS.has(id.slice(0, -2))) return id.slice(0, -2);
  return '';
}
function rota() {
  fechando += 1;
  const h = location.hash;
  if (h.startsWith('#p/')) {
    const id = decodeURIComponent(h.slice(3));
    if (aberta && aberta.id === id) return;
    if (!vistaDesenhada) irParaVista(history.state && history.state.vista || '#inicio');
    if (abrirPeca(id)) empurrou = !!(history.state && history.state.peca === id);
    else history.replaceState(null, '', vistaHash);
    return;
  }
  if (ANCORA[h]) {
    irParaVista('#inicio');
    const el = document.getElementById(ANCORA[h]);
    if (el) el.scrollIntoView();
    return;
  }
  const antiga = h.length > 1 && pecaAntiga(h);
  if (antiga) {
    irParaVista('#inicio');
    history.replaceState(null, '', '#p/' + encodeURIComponent(antiga));
    abrirPeca(antiga);
    empurrou = false;
    return;
  }
  irParaVista(h || '#inicio');
}
window.addEventListener('popstate', rota);
window.addEventListener('hashchange', rota);

/* ---------- eventos ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('button, a');
  if (!t) return;
  if (t.classList.contains('c-ir')) {
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
    ev.preventDefault();
    const c = t.closest('.cartao'), s = t.closest('.fileira');
    origem = { id: c.dataset.id, fileira: s ? tituloFileira(s) : '' };
    guardarLugar();
    history.pushState({ peca: c.dataset.id, vista: vistaHash }, '', '#p/' + encodeURIComponent(c.dataset.id));
    if (abrirPeca(c.dataset.id)) empurrou = true;
    return;
  }
  if (t.dataset.tipo !== undefined && t.closest('.tipos')) { filtrar(() => { filtroTipo = t.dataset.tipo; }); return; }
  if (!aberta) return;
  if (t.id === 'j-fechar') { fechar(); return; }
  if (t.dataset.m !== undefined) { midiaAtual = +t.dataset.m; desenharPeca(); return; }
  if (t.dataset.passo) passo(+t.dataset.passo);
});
function passo(d) {
  if (!aberta || aberta.midia.length < 2) return;
  midiaAtual = (midiaAtual + d + aberta.midia.length) % aberta.midia.length;
  desenharPeca();
}
document.addEventListener('keydown', ev => {
  if (!aberta) return;
  if (ev.key === 'Escape') { ev.preventDefault(); fechar(); return; }
  if (ev.target.closest('input, video')) return;
  if (ev.key === 'ArrowLeft') passo(-1);
  if (ev.key === 'ArrowRight') passo(1);
});
document.getElementById('janela').addEventListener('click', ev => { if (ev.target.id === 'janela') fechar(); });
document.getElementById('j-fechar').innerHTML = ic('fechar');

/* Busca e filtro de tipo mostram os resultados no topo da galeria; apagar a busca e voltar a "Todos" devolve o lugar de antes. */
let antesDoFiltro = null;
function filtrar(mudanca) {
  if (!busca && !filtroTipo) { guardarLugar(); antesDoFiltro = lugarAgora(); }
  const topoGaleria = document.getElementById('galeria').getBoundingClientRect().top + window.scrollY;
  mudanca();
  desenhar(vistaDe(vistaHash));
  if (!busca && !filtroTipo) {
    if (antesDoFiltro) voltarAoLugar(antesDoFiltro);
    antesDoFiltro = null;
  } else if (window.scrollY > topoGaleria) {
    window.scrollTo(0, Math.max(0, topoGaleria - parseFloat(getComputedStyle(document.querySelector('.topo')).height) - 8));
  }
}
document.getElementById('busca').addEventListener('input', ev => {
  filtrar(() => { busca = semAcento(ev.target.value.trim()); });
});

document.documentElement.classList.remove('sem-js');
history.scrollRestoration = 'manual';
/* carrega as fontes antes de desenhar: trocar de fonte depois de voltar ao lugar mudaria a altura do texto e a tela andaria */
(document.fonts ? Promise.all([document.fonts.load('600 16px "Bricolage Grotesque"'), document.fonts.load('11px "JetBrains Mono"')]) : Promise.resolve()).then(rota, rota);
