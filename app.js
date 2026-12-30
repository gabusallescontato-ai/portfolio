/* Portfólio público: o menu do lado, o palco e as fileiras.
   A frase do alto, os números, os passos e o contato estão escritos no HTML; este arquivo desenha o resto com os dados de
   script#dados. Não pede nada a servidor nem grava nada fora desta aba.
   Lugar: fechar a peça (X, Esc, toque fora, Voltar) não redesenha nem rola nada; cada vista guarda a rolagem da página e de
   cada fileira no sessionStorage desta aba, e volta a ela depois de trocar de vista ou recarregar. */
'use strict';

const D = JSON.parse(document.getElementById('dados').textContent);
const P = D.pecas, PECA = new Map(P.map(p => [p.id, p])), PROJETO = new Map(D.projetos.map(x => [x.nome, x]));
const TIPO = D.tipos, GRUPO = Object.fromEntries(D.menu.map(([g, nome]) => [g, nome])), I = D.inicio;
const TELAS = ['site', 'sistema', 'app', 'painel', 'ferramenta'];
const $ = s => document.querySelector(s), A = (a, f) => a.map(f).join('');
const raiz = document.documentElement;
const APRESENTA = $('.apresenta').outerHTML, FIM = $('#fim').innerHTML;
/* a lista em texto que veio no HTML vai para o pé da página, fechada; sem os id, para o navegador não rolar até ela em #projeto/<nome> */
const TEXTO = $('.lista-txt');
for (const e of TEXTO.querySelectorAll('[id]')) e.removeAttribute('id');

const ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const dia = d => d.split('-').reverse().join('/');
const tempo = s => { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const larga = p => p.r > 1.2, eVideo = p => !!p.midia.length && p.midia[0].tipo === 'video';
const nomeLink = p => (eVideo(p) ? 'Ver publicado' : 'Abrir site');
const externo = u => `href="${esc(u)}" target="_blank" rel="noopener"`;
const conta = l => l.reduce((c, p) => (c[p.tipo] = (c[p.tipo] || 0) + 1, c), {});

let vistaHash = '#inicio', vistaDesenhada = '', palco = I.destaques[0], filtro = '', busca = '', maisTipos = false;
let aberta = null, foto = 0, quebrou = false;
let origem = null;  // o que foi tocado para abrir a peça: recebe o foco ao fechar
let empurrou = false;  // a peça aberta ganhou uma entrada no histórico (pushState): fechar = voltar uma entrada

/* ---------- cartões ---------- */
const semFoto = p => `<span class="semfoto">${ic('t-' + p.tipo)}<b>${esc(TIPO[p.tipo])}</b></span>`;
/* data-src: a imagem só é pedida quando chega perto da tela */
const capa = p => (p.capa ? `<img data-src="${esc(p.capa)}" data-peca="${esc(p.id)}" alt="">` : semFoto(p));
const selo = p => (p.postado ? `<span class="q vivo">${ic('fora')}${eVideo(p) ? 'Publicado' : 'No ar'}</span>` : '');
const fora = (p, cls) => `<a class="${cls}" ${externo(p.links[0].url)}>${ic('fora')}${nomeLink(p)}</a>`;
/* modo: 'data' (Novidades), 'tipo' (No ar agora, Sistemas e ferramentas) ou nada (selo ou projeto) */
function cartao(p, modo) {
  const g = larga(p), pro = `<span class="q corta">${esc(!busca && vistaHash.startsWith('#projeto/') ? TIPO[p.tipo] : p.projeto)}</span>`;
  const meta = modo === 'data' ? `<span class="d${p.data === D.hoje ? ' novo' : ''}">${p.data === D.hoje ? 'Novo ' : ''}${dia(p.data).slice(0, 5)}</span>`
    : modo === 'tipo' ? `<span class="q">${esc(TIPO[p.tipo])}</span>`
      : (p.postado ? selo(p) + (g ? pro : '') : pro) + (p.exemplo && g ? '<span class="q">Exemplo</span>' : '');
  return `<article class="card${g ? ' larga' : ''}" style="--p:${p.r}"><a class="abre" href="#p/${esc(p.id)}" title="${esc(p.titulo)}. Projeto: ${esc(p.projeto)}"><div class="capa">${capa(p)}</div><h3>${esc(p.titulo)}</h3></a>
   <div class="meta">${meta}${p.links.length ? `<a class="ico" ${externo(p.links[0].url)} title="${nomeLink(p)}" aria-label="${nomeLink(p)}: ${esc(p.titulo)}">${ic('fora')}</a>` : ''}</div></article>`;
}
const cab = (t, n, links, setas) => `<div class="cab"><h2>${t}</h2>${n ? `<span class="n">${n}</span>` : ''}<div class="fim">${A(links || [], x => `<a class="tudo" href="${x[0]}">${x[1]}</a>`)}${setas ? `<button class="ico" type="button" data-rola="-1" aria-label="Voltar a fileira">${ic('esq')}</button><button class="ico" type="button" data-rola="1" aria-label="Avançar a fileira">${ic('dir')}</button>` : ''}</div></div>`;
const trilho = (l, modo) => `<div class="trilho">${A(l, p => cartao(p, modo))}</div>`;
const grade = (c, l) => (l.length ? `<div class="grade ${c}">${A(l, p => cartao(p))}</div>` : '');
const ordem = l => [...l].sort((a, b) => b.postado - a.postado || (b.data > a.data ? 1 : b.data < a.data ? -1 : 0));
function grupos(l, soVideo) {
  const c = ordem(l.filter(p => p.capa)), s = ordem(l.filter(p => !p.capa));
  const v = c.filter(p => eVideo(p) && p.tipo === 'video'), pv = c.filter(p => eVideo(p) && p.tipo !== 'video');
  const d = c.filter(p => !eVideo(p) && TELAS.includes(p.tipo)), r = c.filter(p => !eVideo(p) && !TELAS.includes(p.tipo));
  const g = (t, x, h) => (x.length ? `<section class="fila">${cab(t, x.length)}${h}</section>` : '');
  const alto = x => x.filter(p => !larga(p)), lado = x => x.filter(larga);
  return (soVideo ? g('Em pé', alto(v), grade('g-v', alto(v))) + g('Deitados', lado(v), grade('g-d', lado(v)))
    : g('Sites, sistemas e ferramentas', d, grade('g-d', d)) + g('Vídeos', v, grade('g-v', alto(v)) + grade('g-d', lado(v))) + g('Prévias em vídeo', pv, grade('g-v', alto(pv)) + grade('g-d', lado(pv))))
    + g('Imagens, marcas e livros', r, grade('g-r', alto(r)) + grade('g-d', lado(r)))
    + g('Sem foto', s, `<ul class="linhas duas-l semfotos">${A(s, p => `<li><a href="#p/${esc(p.id)}">${ic('t-' + p.tipo)}<span>${esc(p.titulo)}</span><span class="n">${esc(TIPO[p.tipo])}</span></a></li>`)}</ul>`);
}

/* ---------- palco e filtros ---------- */
function htmlPalco() {
  const p = PECA.get(palco), v = !larga(p), abre = `href="#p/${esc(p.id)}"`, tem = p.links.length > 0, video = eVideo(p);
  const botoes = video ? `<a class="btn p" ${abre}>${ic('toca')}Assistir</a>${tem ? fora(p, 'btn') : ''}`
    : tem ? `${fora(p, 'btn p')}<a class="btn" ${abre}>Ver detalhes</a>` : `<a class="btn p" ${abre}>Ver detalhes</a>`;
  return `<section class="palco ${v ? 'v' : 'd'}" id="palco" aria-label="Destaques"><a class="tela" ${abre} aria-label="Abrir ${esc(p.titulo)}"><img src="${esc(p.palco)}" data-peca="${esc(p.id)}" alt="" width="1120" height="${Math.round(1120 / p.r)}" fetchpriority="high"></a>
   <div class="fala"><div class="meta"><span class="q">${esc(TIPO[p.tipo])}</span><span class="q">${esc(p.projeto)}</span>${selo(p)}${p.exemplo ? '<span class="q">Exemplo</span>' : ''}</div><h2>${esc(p.titulo)}</h2><p class="x">${esc(p.texto)}</p><div class="acs">${botoes}</div>
   <div class="minis" role="group" aria-label="Outros destaques">${A(I.destaques, i => { const q = PECA.get(i); return `<button type="button" data-palco="${esc(i)}" class="${i === palco ? 'on' : ''}" aria-pressed="${i === palco}" aria-label="${esc(q.titulo)}" title="${esc(q.titulo)}"><img src="${esc(q.mini)}" data-peca="${esc(i)}" alt=""></button>`; })}</div></div></section>`;
}
const linhaFiltros = (c, total, tipos, mais) => `<div class="filtro" id="tudo" role="group" aria-label="Mostrar só um tipo"><button type="button" data-tipo="" class="${filtro ? '' : 'on'}" aria-pressed="${!filtro}">Tudo<span class="n">${total}</span></button>${A(tipos, t => `<button type="button" data-tipo="${t}" class="${filtro === t ? 'on' : ''}" aria-pressed="${filtro === t}">${esc(TIPO[t])}<span class="n">${c[t] || 0}</span></button>`)}${mais || ''}</div>`;
function filtrosDe(l) {
  const c = conta(l);
  if (Object.keys(c).length < 2) return '<div id="tudo"></div>';  // um tipo só: não há o que filtrar
  return linhaFiltros(c, l.length, Object.keys(TIPO).filter(t => c[t]).sort((a, b) => c[b] - c[a]));
}
function filtrosDoInicio() {  // os 8 tipos com mais trabalhos, e o resto atrás de "Mais tipos"
  const c = conta(P), k = Object.keys(c).sort((a, b) => c[b] - c[a]), abre = maisTipos || k.slice(8).includes(filtro);
  return linhaFiltros(c, P.length, abre ? k : k.slice(0, 8), abre ? '' : '<button type="button" data-mais-tipos>Mais tipos</button>');
}

/* ---------- as telas ---------- */
const doTipo = l => l.filter(p => !filtro || p.tipo === filtro), pecas = ids => ids.map(i => PECA.get(i)), doGrupo = g => P.filter(p => p.grupo === g);
function telaInicio() {
  if (filtro) return filtrosDoInicio() + grupos(doTipo(P));
  return `${APRESENTA}${htmlPalco()}${filtrosDoInicio()}
  <section class="fila">${cab('Novidades', `${I.novas.length} desde ${dia(I.desde).slice(0, 5)}`, '', true)}${trilho(pecas(I.novas), 'data')}</section>
  <section class="fila">${cab('No ar agora', '', [['#f/sites', 'Ver sites']])}<div class="cinco">${A(pecas(I.noAr), p => cartao(p, 'tipo'))}</div></section>
  <div class="duas"><section class="fila">${cab(GRUPO.videos, doGrupo('videos').length, [['#f/videos', 'Ver tudo']], true)}${trilho(pecas(I.videos))}</section>
  <section class="fila">${cab(GRUPO.sistemas, doGrupo('sistemas').length, [['#f/sistemas', 'Ver tudo']])}<div class="deita">${A(pecas(I.sistemas), p => cartao(p, 'tipo'))}</div></section></div>`;
}
function telaTipo(g) {
  const l = doGrupo(g);
  return `<div class="titulo"><h1>${esc(GRUPO[g])}</h1><p>${l.length} trabalhos.</p></div>${filtrosDe(l)}${grupos(doTipo(l), g === 'videos')}`;
}
function telaProjeto(nome) {
  const x = PROJETO.get(nome), l = P.filter(p => p.projeto === nome), site = PECA.get(x.site), n = l.filter(p => p.postado).length;
  return `<section class="pj${site ? '' : ' so'}"><div><div class="marca">${x.marca ? `<img src="${esc(x.marca)}" alt="" width="56" height="56">` : ''}<h1>${esc(nome)}</h1></div><p class="x">${esc(x.sobre)}</p><dl><div><dt>Trabalhos</dt><dd>${l.length}</dd></div><div><dt>No ar ou publicados</dt><dd>${n}</dd></div></dl>${site || x.sistema ? `<div class="acs">${site ? fora(site, 'btn p') : ''}${x.sistema ? `<a class="btn" href="#p/${esc(x.sistema)}">Ver o sistema</a>` : ''}</div>` : ''}</div>${site ? `<a class="foto" href="#p/${esc(site.id)}" aria-label="Abrir ${esc(site.titulo)}"><img src="${esc(site.capa)}" alt="" width="720" height="${Math.round(720 / site.r)}"></a>` : ''}</section>
  ${filtrosDe(l)}${grupos(doTipo(l))}`;
}
const alvoDaBusca = new Map(P.map(p => [p.id, semAcento([p.titulo, p.projeto, TIPO[p.tipo], p.texto].join(' '))]));
const achados = () => { const ts = semAcento(busca).split(/\s+/); return P.filter(p => ts.every(t => alvoDaBusca.get(p.id).includes(t))); };
function telaBusca() {
  const l = achados();
  $('#recado').textContent = l.length === 1 ? '1 trabalho com essa busca' : l.length ? `${l.length} trabalhos com essa busca` : 'Nenhum trabalho com essa busca';
  return `<div class="titulo"><h1>Resultado para "${esc(busca)}"</h1><button class="btn l" type="button" data-limpa>${ic('x')}Limpar a busca</button></div>${l.length ? filtrosDe(l) + grupos(doTipo(l))
    : `<div class="vazio" id="tudo" style="margin-top:24px">${ic('lupa')}<h2>Nenhum trabalho com essa busca</h2><p>A busca olha o nome, o projeto, o tipo e o texto de cada trabalho. Tente outra palavra, com menos letras.</p><div class="acs"><button class="btn p" type="button" data-limpa>Limpar a busca</button></div></div>`}`;
}

/* ---------- menu do lado: desenhado uma vez; depois só muda o que está aceso ---------- */
function menu() {
  const item = (h, i, t, n) => `<li><a href="${h}">${ic(i)}<span>${esc(t)}</span>${n ? `<span class="n">${n}</span>` : ''}</a></li>`;
  const pr = x => `<li><a href="#projeto/${encodeURIComponent(x.nome)}"><span>${esc(x.nome)}</span><span class="n">${x.n}</span></a></li>`;
  const v = D.projetos.slice(0, I.projetosAVista), m = D.projetos.slice(I.projetosAVista);
  $('#lado').innerHTML = `<div class="logo"><a href="#inicio">${ic('logo')}<b>Gabu <span>Portfólio</span></b></a><button class="ico m-fecha socel" id="b-fecha-menu" type="button" aria-label="Fechar o menu">${ic('x')}</button></div>
  <ul>${item('#inicio', 'casa', 'Início')}${A(D.menu, ([g, nome, i]) => item('#f/' + g, i, nome, doGrupo(g).length))}</ul>
  <div class="rot">Projetos <span class="n">${D.projetos.length}</span></div><ul class="proj">${A(v, pr)}</ul>
  <details id="mais-projetos"><summary>${ic('dir')}<span>Mais projetos</span><span class="n">${m.length}</span></summary><ul class="proj">${A(m, pr)}</ul></details>
  <ul class="proj pe">${item('#como-trabalho', 'certo', 'Como eu trabalho')}${item('#contato', 'fala', 'Contato')}</ul>
  <div class="socel"><div class="acs"><a class="btn" ${externo($('.topo .falar').href)}>${ic('fala')}Falar no X</a></div></div>`;
}
function acendeMenu() {
  for (const a of document.querySelectorAll('#lado li a')) {
    const on = !busca && a.getAttribute('href') === vistaHash;
    a.classList.toggle('on', on);
    if (on) { a.setAttribute('aria-current', 'page'); const d = a.closest('details'); if (d) d.open = true; } else a.removeAttribute('aria-current');
  }
}
/* o menu do celular ganha uma entrada no histórico, como a peça: o Voltar só fecha o menu */
let menuSaindo = false, hashDoMenu = '';
const menuNoHistorico = () => !!(history.state && history.state.menu);
function fechaMenu() {
  if (!document.body.classList.contains('menu')) return;
  abreMenu(false);
  if (menuNoHistorico()) { menuSaindo = true; history.back(); }
}
function abreMenu(abre) {
  if (abre === document.body.classList.contains('menu')) return;
  if (abre) { hashDoMenu = location.hash; if (!menuNoHistorico()) history.pushState({ menu: true }, '', location.href); }
  document.body.classList.toggle('menu', abre);
  fechouEm = performance.now();
  raiz.classList.toggle('trava', abre);
  $('#pagina').inert = abre;
  $(abre ? '#b-fecha-menu' : '#b-menu').focus({ preventScroll: true });
}
/* virar o celular com o menu aberto: acima de 820 px o menu fica do lado, e o de cima fecha */
matchMedia('(min-width:821px)').addEventListener('change', e => { if (e.matches) fechaMenu(); });
function abreBusca(abre) {
  document.body.classList.toggle('procura', abre);
  $('#b-procura').setAttribute('aria-expanded', abre);
  if (abre) $('#busca').focus();
}

/* ---------- desenhar a vista ---------- */
const carrega = i => { i.src = i.dataset.src; i.removeAttribute('data-src'); };
const olheiro = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { olheiro.unobserve(e.target); carrega(e.target); }
}), { rootMargin: '300px 100px', scrollMargin: '0px 200px' }) : null;
function desenhar() {
  if (olheiro) olheiro.disconnect();
  const h = vistaHash;
  $('#vista').innerHTML = `<main>${busca ? telaBusca() : h.startsWith('#f/') ? telaTipo(h.slice(3)) : h.startsWith('#projeto/') ? telaProjeto(decodeURIComponent(h.slice(9))) : telaInicio()}${FIM}</main>`;
  $('.lista-pe').append(TEXTO);
  for (const i of document.querySelectorAll('#vista img[data-src]')) olheiro ? olheiro.observe(i) : carrega(i);
  const f = $('.filtro .on');
  if (f && f.offsetLeft) f.parentElement.scrollLeft = f.offsetLeft - 16;
  acendeMenu();
  vistaDesenhada = h;
}
/* imagem que não carrega vira o ícone do tipo, e o nome continua */
document.addEventListener('error', ev => {
  const t = ev.target;
  if (t.tagName === 'IMG' && t.dataset.peca) t.outerHTML = semFoto(PECA.get(t.dataset.peca));
  else if ((t.tagName === 'IMG' || t.tagName === 'VIDEO') && t.closest('.visor .tela')) { quebrou = true; desenharVisor(); }
}, true);

/* ---------- lugar de cada vista (rolagem da página e de cada fileira), só nesta aba ---------- */
const LUGAR = 'portfolio-lugar-2/';
const fileiras = () => [...document.querySelectorAll('#vista .trilho, #vista .cinco, #vista .minis')];
const lugarAgora = () => ({ y: window.scrollY, palco, lados: fileiras().map(t => t.scrollLeft) });
let tGuardar = 0;
function guardarLugar() {
  clearTimeout(tGuardar);
  if (busca || filtro || !vistaDesenhada) return;  /* o lugar guardado é sempre o da lista inteira */
  try { sessionStorage.setItem(LUGAR + vistaDesenhada, JSON.stringify(lugarAgora())); } catch (e) { /* sem espaço ou bloqueado: só não lembra */ }
}
function lerLugar(hash) {
  try {
    const l = JSON.parse(sessionStorage.getItem(LUGAR + hash) || 'null');
    return l && typeof l.y === 'number' && Array.isArray(l.lados) ? l : null;
  } catch (e) { return null; }
}
function voltarAoLugar(l) {
  fileiras().forEach((t, i) => { if (l.lados[i]) t.scrollLeft = l.lados[i]; });
  window.scrollTo(0, l.y);
}
document.addEventListener('scroll', () => { if (aberta) return; clearTimeout(tGuardar); tGuardar = setTimeout(guardarLugar, 150); }, true);
window.addEventListener('pagehide', () => { if (!aberta) guardarLugar(); });

/* ---------- peça aberta ---------- */
function htmlVisor() {
  const p = aberta, n = p.midia.length, m = p.midia[foto];
  if (!n) return `<div class="tela">${semFoto(p)}</div><div></div>`;
  const video = m.tipo === 'video', nome = [m.rotulo, m.exemplo && 'Exemplo'].filter(Boolean).join(', ');
  const cls = m.r > 1.2 ? 'd' : video && m.r < 0.7 ? 'v' : m.r < 0.7 ? 'alta' : 'r';
  const midia = video
    ? `<video id="video" playsinline preload="none" src="${esc(m.src)}" poster="${esc(m.capa)}" style="aspect-ratio:${m.w}/${m.h}" aria-label="${esc(p.titulo)}"></video>`
    : `<img src="${esc(m.src)}" alt="${esc(p.titulo + (nome ? ': ' + nome : ''))}" width="${m.w}" height="${Math.round(m.w / m.r)}"${m.corta ? ` class="corta" style="aspect-ratio:${m.r}"` : ''}>`;
  const falta = `<div class="sumiu">${ic(video ? 'alerta' : 't-' + p.tipo)}<h3>${video ? 'O vídeo não carregou' : 'A foto não carregou'}</h3><p>A internet pode ter caído no meio do caminho. ${video ? 'O texto desta página conta o que ele mostra.' : n > 1 ? 'As outras fotos continuam embaixo.' : 'O texto desta página conta o que ela mostra.'}</p><div class="acs" style="justify-content:center"><button class="btn p" type="button" data-denovo>${ic('volta')}Tentar de novo</button></div></div>`;
  const cheio = video ? '' : `<a class="cheio" href="${esc(m.src)}" target="_blank" rel="noopener">Tamanho cheio</a>`;
  const tira = n > 1 ? `<div class="cinco-f"><div class="tira"><button class="ico" type="button" data-passo="-1" aria-label="Anterior">${ic('esq')}</button><div class="fotos">${A(p.midia, (x, i) => `<button class="f ${i === foto ? 'on' : ''}" type="button" data-foto="${i}" aria-pressed="${i === foto}" aria-label="${i + 1} de ${n}${x.rotulo ? ': ' + esc(x.rotulo) : ''}${x.exemplo ? ', Exemplo' : ''}"><img src="${esc(x.mini)}" data-peca="${esc(p.id)}" alt="" style="aspect-ratio:${x.r}"></button>`)}</div><button class="ico" type="button" data-passo="1" aria-label="Próxima">${ic('dir')}</button></div><p><span class="n">${foto + 1} de ${n}</span>${nome ? `<br>${esc(nome)}` : ''}${cheio ? `<br>${cheio}` : ''}</p></div>`
    : video ? '' : `<div class="cinco-f"><p>${nome ? esc(nome) + '<br>' : ''}${cheio}</p></div>`;
  const toca = video && !quebrou ? `<div class="toca" id="toca"><button class="ico" id="b-toca" type="button" aria-label="Tocar o vídeo">${ic('toca')}</button><span class="n" id="relogio">0:00 / ${tempo(m.dur)}</span><input id="anda" type="range" min="0" max="${m.dur}" step="0.1" value="0" aria-label="Ponto do vídeo"><button class="ico" id="b-som" type="button" aria-pressed="false" aria-label="Tirar o som">${ic('som')}</button><button class="ico" id="b-cheia" type="button" aria-label="Tela cheia">${ic('cheia')}</button></div>` : '';
  return `<div class="tela ${quebrou ? '' : cls}">${quebrou ? falta : midia}</div><div>${toca}${tira}</div>`;
}
function desenharVisor(foco) {
  const v = $('#video');
  if (v) v.pause();
  $('.visor').innerHTML = htmlVisor();
  ligarVideo();
  const on = $('.cinco-f .on'), fila = $('.cinco-f');
  if (on && fila.scrollWidth > fila.clientWidth) fila.scrollLeft = on.offsetLeft - fila.clientWidth / 2;
  if (foco && $(foco)) $(foco).focus({ preventScroll: true });
}
function htmlPeca() {
  const p = aberta, s = PROJETO.get(p.projeto).sobre;
  return `<div class="veu" id="veu"><div class="peca" role="dialog" aria-modal="true" aria-labelledby="t-peca"><button class="ico fecha" id="b-fecha" type="button" aria-label="Fechar e voltar">${ic('x')}</button>
  <div class="visor"></div>
  <div class="info"><div class="le"><div class="meta">${selo(p)}<span class="q">${esc(TIPO[p.tipo])}</span><a class="q lig" href="#projeto/${encodeURIComponent(p.projeto)}">${esc(p.projeto)}</a><span class="d">${dia(p.data)}</span></div><h2 id="t-peca">${esc(p.titulo)}</h2><p class="x">${esc(p.texto)}</p>
  ${p.exemplo ? `<p class="aviso">${ic('alerta')}Exemplo: as telas usam dados inventados.</p>` : ''}
  ${p.links.length ? `<div class="acs" style="margin-top:16px">${A(p.links, (l, i) => `<a class="btn${i ? '' : ' p'}" ${externo(l.url)}>${ic('fora')}${i ? esc(l.rotulo) : nomeLink(p)}</a>`)}</div>` : ''}
  ${s ? `<p class="sobre">${esc(p.projeto)}: ${esc(s)}</p>` : ''}</div></div></div></div>`;
}
function abrirPeca(id) {
  const p = PECA.get(id);
  if (!p) return false;
  abreMenu(false);
  aberta = p; foto = 0; quebrou = false;
  $('#porcima').innerHTML = htmlPeca();
  desenharVisor();
  raiz.classList.add('trava');
  $('.app').inert = true;
  $('#b-fecha').focus({ preventScroll: true });
  return true;
}
/* Fecha sem rolar nada: a vista de baixo não é redesenhada, então a página e as fileiras ficam onde estavam. */
let fechouEm = -1000;
function fecharPeca() {
  const v = $('#video'), id = aberta.id;
  if (v) v.pause();
  $('#porcima').innerHTML = '';
  $('.app').inert = false;
  raiz.classList.remove('trava');
  aberta = null; empurrou = false; fechouEm = performance.now();
  const volta = origem && origem.isConnected ? origem : document.querySelector(`#vista a.abre[href="#p/${CSS.escape(id)}"]`);
  if (volta) volta.focus({ preventScroll: true });
  origem = null;
}
let fechando = 0, saindo = false;
function fechar() {
  if (!aberta || saindo) return;  /* já há uma volta em andamento: outra tiraria a pessoa do site */
  if (empurrou && history.state && history.state.peca === aberta.id) {
    const marca = ++fechando;
    saindo = true;
    history.back();  /* a volta chega no popstate, que fecha; se não chegar, fecha trocando a entrada */
    setTimeout(() => { if (marca === fechando) saindo = false; if (marca === fechando && aberta) { history.replaceState(null, '', vistaHash); fecharPeca(); } }, 600);
    return;
  }
  history.replaceState(null, '', vistaHash);
  fecharPeca();
}
function mostraFoto(i, foco) { foto = i; quebrou = false; desenharVisor(foco); }

/* o vídeo só é pedido quando a pessoa toca */
function ligarVideo() {
  const v = $('#video');
  if (!v) return;
  const dur = aberta.midia[foto].dur, anda = $('#anda'), b = $('#b-toca'), som = $('#b-som'), relogio = $('#relogio'), barra = $('#toca');
  const pinta = () => {
    anda.value = v.currentTime;
    anda.style.setProperty('--foi', `${Math.min(100, v.currentTime / dur * 100)}%`);
    anda.setAttribute('aria-valuetext', `${tempo(v.currentTime)} de ${tempo(dur)}`);
    relogio.textContent = `${tempo(v.currentTime)} / ${tempo(dur)}`;
  };
  const botao = () => { b.innerHTML = ic(v.paused ? 'toca' : 'pausa'); b.setAttribute('aria-label', v.paused ? 'Tocar o vídeo' : 'Pausar o vídeo'); if (!v.paused) barra.classList.add('foi'); };
  v.addEventListener('timeupdate', pinta);
  for (const e of ['play', 'pause', 'ended']) v.addEventListener(e, botao);
  v.addEventListener('click', alternaVideo);
  anda.addEventListener('input', () => { v.currentTime = +anda.value; pinta(); });
  v.addEventListener('volumechange', () => { som.setAttribute('aria-pressed', v.muted); som.setAttribute('aria-label', v.muted ? 'Ligar o som' : 'Tirar o som'); som.style.opacity = v.muted ? 0.5 : ''; });
  /* na tela cheia valem os controles do navegador */
  v.addEventListener('fullscreenchange', () => { v.controls = document.fullscreenElement === v; });
}
function alternaVideo() {
  const v = $('#video');
  if (!v.paused) { v.pause(); return; }
  const r = v.play();  /* se o arquivo não vem, quem avisa é o evento error do vídeo */
  if (r) r.catch(e => { if (e.name === 'NotSupportedError' && v.isConnected) { quebrou = true; desenharVisor(); } });
}
function telaCheia() {
  const v = $('#video');
  if (v.requestFullscreen) v.requestFullscreen(); else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
}

/* ---------- rotas: #inicio, #f/<tipo>, #projeto/<nome>, #p/<peça> e os endereços antigos ---------- */
const PARTE = { contato: 'contato', 'como-trabalho': 'como-trabalho', destaques: 'palco', tudo: 'tudo' };
const parteDe = h => Object.hasOwn(PARTE, h.slice(1)) ? PARTE[h.slice(1)] : '';
const solta = h => { try { return decodeURIComponent(h); } catch (e) { return h; } };
function vistaDe(hash) {
  const h = solta(hash.slice(1));
  if (h.startsWith('projeto/') && PROJETO.has(h.slice(8))) return '#projeto/' + encodeURIComponent(h.slice(8));
  if (h === 'f/ferramentas') return '#f/sistemas';  // eram dois tipos; agora estão juntos
  if (h.startsWith('f/') && Object.hasOwn(GRUPO, h.slice(2))) return '#' + h;
  return '#inicio';
}
/* endereço da peça: o de agora, o antigo que ganhou um limpo, ou #<peça> e #<peça>-d, das primeiras versões da página */
function pecaDe(id) {
  if (Object.hasOwn(D.antigos, id)) id = D.antigos[id];
  return PECA.has(id) ? id : id.endsWith('-d') ? pecaDe(id.slice(0, -2)) : '';
}
function irParaVista(hash, pedido) {
  const v = vistaDe(hash), mesma = v === vistaDesenhada;
  if (aberta) fecharPeca();
  if (mesma && !pedido) return;  /* fechar a peça não é trocar de vista: nada de redesenhar nem rolar */
  guardarLugar();
  filtro = ''; busca = ''; maisTipos = false; antes = null;
  $('#busca').value = '';
  abreBusca(false);
  vistaHash = v;
  const l = !mesma && lerLugar(v);
  if (l && I.destaques.includes(l.palco)) palco = l.palco;
  desenhar();
  ajeita = l ? () => voltarAoLugar(l) : null;
  if (l) ajeita(); else window.scrollTo(0, 0);
}
let ajeita = null;
let pedido = false;  // a pessoa tocou num link do menu: vale mesmo se já estiver na tela
function rota() {
  const h = location.hash, foiPedido = pedido;
  saindo = false;
  if (menuSaindo) { menuSaindo = false; return; }  /* só o menu fechou */
  if (document.body.classList.contains('menu') && !foiPedido) { abreMenu(false); if (h === hashDoMenu) return; }
  fechando += 1; pedido = false;
  const antiga = h.startsWith('#p/') ? h.slice(3) : h.slice(1), id = antiga && pecaDe(solta(antiga));
  if (id) {
    if (aberta && aberta.id === id) return;
    const baixo = history.state && history.state.vista;
    if (!vistaDesenhada || (baixo && baixo !== vistaHash)) irParaVista(baixo || '#inicio');
    if (h !== '#p/' + encodeURIComponent(id)) history.replaceState(history.state, '', '#p/' + encodeURIComponent(id));
    abrirPeca(id);
    empurrou = !!(history.state && history.state.peca === id);
    return;
  }
  const parte = parteDe(h);
  if (parte) {
    irParaVista('#inicio');
    const e = document.getElementById(parte);
    if (e) { ajeita = () => e.scrollIntoView(); ajeita(); }
    return;
  }
  irParaVista(h, foiPedido);
  if (h && h !== vistaHash) history.replaceState(null, '', vistaHash);  /* endereço que não existe abre o Início */
}
window.addEventListener('popstate', rota);
window.addEventListener('hashchange', rota);

/* ---------- busca e filtro: apagar devolve o lugar de antes ---------- */
let antes = null;
function mudaFiltro(t) {
  const y = $('.filtro').getBoundingClientRect().top, buscando = !!busca;
  if (!buscando && !filtro) { guardarLugar(); antes = lugarAgora(); }
  filtro = t;
  desenhar();
  if (!buscando && !filtro && antes) { voltarAoLugar(antes); antes = null; }
  else window.scrollTo(0, Math.max(0, $('.filtro').getBoundingClientRect().top + window.scrollY - y));  /* a linha de filtros não anda */
  $(`[data-tipo="${filtro}"]`).focus({ preventScroll: true });
}
let antesDaBusca = null;
function mudaBusca(texto) {
  const nova = texto.trim();
  if (nova === busca) return;
  if (!busca) { guardarLugar(); antesDaBusca = { filtro, maisTipos, antes, lugar: lugarAgora() }; }
  busca = nova;
  if (busca) { filtro = ''; desenhar(); window.scrollTo(0, 0); return; }
  $('#recado').textContent = '';
  ({ filtro, maisTipos, antes } = antesDaBusca);
  desenhar();
  voltarAoLugar(antesDaBusca.lugar);
}
$('#busca').addEventListener('input', ev => mudaBusca(ev.target.value));

/* ---------- toques e teclas ---------- */
/* logo depois de fechar a peça, o segundo toque de um toque duplo cairia no botão que estava embaixo do X */
document.addEventListener('click', ev => {
  if (!aberta && ev.detail && ev.timeStamp - fechouEm < 350) { ev.preventDefault(); ev.stopImmediatePropagation(); }
}, true);
document.addEventListener('click', ev => {
  if (ev.target.id === 'veu') { fechar(); return; }
  const t = ev.target.closest('button, a');
  if (!t) return;
  const h = t.getAttribute('href'), d = t.dataset;
  if (h && h[0] === '#') {
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
    if (h.startsWith('#p/')) {
      ev.preventDefault();
      const id = solta(h.slice(3));
      origem = t;
      guardarLugar();
      history.pushState({ peca: id, vista: vistaHash }, '', '#p/' + encodeURIComponent(id));
      abrirPeca(id);
      empurrou = true;
      return;
    }
    const doMenu = document.body.classList.contains('menu');
    if (doMenu && !parteDe(h) && h !== vistaHash) {  /* a tela escolhida fica no lugar da entrada do menu */
      ev.preventDefault();
      abreMenu(false);
      history.replaceState(null, '', h);
      irParaVista(h, true);
      return;
    }
    fechaMenu();
    if (parteDe(h)) {  /* estão em todas as telas: rola até lá, sem trocar de vista */
      ev.preventDefault();
      const e = document.getElementById(parteDe(h));
      if (e) { e.scrollIntoView(); if (t.classList.contains('pular')) { const x = e.querySelector('button, a') || $('#vista .abre'); if (x) x.focus({ preventScroll: true }); } }
      return;
    }
    if (h === location.hash || (doMenu && h === vistaHash)) { ev.preventDefault(); irParaVista(h, true); } else pedido = true;
    return;
  }
  if (t.id === 'b-fecha') fechar();
  else if (t.id === 'b-menu') abreMenu(true);
  else if (t.id === 'b-fecha-menu') fechaMenu();
  else if (t.id === 'b-procura') abreBusca(!document.body.classList.contains('procura'));
  else if (t.id === 'b-toca') alternaVideo();
  else if (t.id === 'b-som') $('#video').muted = !$('#video').muted;
  else if (t.id === 'b-cheia') telaCheia();
  else if ('denovo' in d) { quebrou = false; desenharVisor('#b-toca, .cheio'); if ($('#video')) alternaVideo(); }
  else if (d.passo) mostraFoto((foto + +d.passo + aberta.midia.length) % aberta.midia.length, `[data-passo="${d.passo}"]`);
  else if (d.foto) mostraFoto(+d.foto, `[data-foto="${d.foto}"]`);
  else if (d.palco) {
    palco = d.palco;
    const x = $('.minis').scrollLeft;
    $('#palco').outerHTML = htmlPalco();
    $('.minis').scrollLeft = x;
    $(`[data-palco="${palco}"]`).focus({ preventScroll: true });
    guardarLugar();
  }
  else if ('tipo' in d) mudaFiltro(d.tipo);
  else if ('maisTipos' in d) { maisTipos = true; const l = lugarAgora(); desenhar(); voltarAoLugar(l); $('.filtro button:nth-child(10)').focus({ preventScroll: true }); }
  else if ('limpa' in d) { $('#busca').value = ''; mudaBusca(''); $(getComputedStyle($('#busca').parentElement).display === 'none' ? '#b-procura' : '#busca').focus({ preventScroll: true }); }
  else if (d.rola) { const x = t.closest('.fila').querySelector('.trilho'); x.scrollBy({ left: d.rola * x.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
});
document.addEventListener('keydown', ev => {
  if (!aberta) {
    if (ev.key !== 'Escape') return;
    if (document.body.classList.contains('menu')) fechaMenu();
    else if (document.body.classList.contains('procura') && !busca) { abreBusca(false); $('#b-procura').focus({ preventScroll: true }); }
    return;
  }
  if (ev.key === 'Escape' && !document.fullscreenElement) { ev.preventDefault(); fechar(); return; }
  const n = aberta.midia.length;
  if (n > 1 && !ev.target.closest('input, video') && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
    const f = document.activeElement && document.activeElement.dataset;
    mostraFoto((foto + (ev.key === 'ArrowRight' ? 1 : -1) + n) % n, f && (f.foto || f.passo) ? '.cinco-f .on' : '');
  }
  if (ev.key === 'Tab') {  /* o Tab roda dentro da peça */
    const f = [...document.querySelectorAll('.peca button, .peca a, .peca input')].filter(x => x.offsetParent), i = f.indexOf(document.activeElement);
    if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
  }
});

/* ---------- começo ---------- */
history.scrollRestoration = 'manual';
try {
  menu();
  rota();
  raiz.classList.add('pronta');
  /* a letra de verdade chega depois e muda a altura do texto: se a pessoa ainda não mexeu, volta ao lugar certo de novo */
  const acerta = ajeita;
  let mexeu = false;
  for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(e, () => { mexeu = true; }, { once: true, passive: true });
  if (acerta && document.fonts) document.fonts.ready.then(() => { if (!mexeu && ajeita === acerta) acerta(); });
} catch (e) {  /* deu errado: volta a lista em texto, que já veio no HTML */
  raiz.className = '';
  throw e;
}
