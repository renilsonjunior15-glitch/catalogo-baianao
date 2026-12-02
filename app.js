// Catálogo Baianão — app do vendedor (PWA, funciona offline)
(() => {
'use strict';

const CATS = window.CATEGORIAS || [];
const BASE = window.PRODUTOS || [];
const $ = s => document.querySelector(s);
const main = $('#main');

// ---------- armazenamento local (por aparelho) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let lista = store.get('bn-lista', []);          // lista do cliente (ids)
let estoqueLocal = store.get('bn-estoque', {}); // ajustes de estoque feitos no aparelho
let soEstoque = store.get('bn-so-estoque', true);

const ESTOQUE = {
  sim: { txt: 'Em estoque', cls: 'ok' },
  pouco: { txt: 'Últimas unidades', cls: 'warn' },
  encomenda: { txt: 'Sob encomenda', cls: 'warn' },
  nao: { txt: 'Sem estoque', cls: 'out' }
};
const estoqueDe = p => estoqueLocal[p.id] || p.estoque || 'sim';
const disponivel = p => estoqueDe(p) !== 'nao';

// ---------- cores ----------
const CORES = [
  [/off ?white|offwhite/i, '#efe9dc'], [/branco|white/i, '#ffffff'], [/preto|black/i, '#1d1d1f'],
  [/freij[oó]/i, '#b98a5a'], [/am[eê]nd/i, '#d9bb8f'], [/cinam/i, '#a8774a'], [/nature/i, '#c8a274'],
  [/rosa|pink/i, '#f2b3c4'], [/imbuia/i, '#5a3b26'], [/carvalho|oak/i, '#b5895a'], [/caf[eé]/i, '#5b3a29'],
  [/nogueira|walnut/i, '#7a5236'], [/castanho/i, '#6e4a2f'], [/mel/i, '#c58d4b'], [/cinza|grafite|gray/i, '#7d8088'],
  [/azul|blue/i, '#3b5bb5'], [/verde|green/i, '#4f8a5b'], [/bege|areia|linho/i, '#d8c6a5'], [/marrom/i, '#6b4428'],
  [/vermelh|red/i, '#c0272d'], [/amarel/i, '#e8c547'], [/ypê|ipe/i, '#9a6b41'], [/savana/i, '#c19a6b'], [/canela/i, '#9c6a3c'],
  [/tabaco/i, '#7b5233'], [/jequitib/i, '#b07d4f'], [/cedro/i, '#a5683d'], [/prata|alum/i, '#c0c3c8'], [/dourad|gold/i, '#c9a23f']
];
const corHex = nome => { const parts = String(nome).split('/'); return parts.map(n => (CORES.find(([r]) => r.test(n)) || [0, '#cfd2dc'])[1]); };
const swatch = nome => {
  const h = corHex(nome);
  const bg = h.length > 1 ? `linear-gradient(135deg, ${h[0]} 50%, ${h[1]} 50%)` : h[0];
  return `<i class="sw" style="background:${bg}"></i>`;
};

// ---------- utilidades ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const m = v => v ? String(v).replace('.', ',') : '';
const dimsTxt = p => [p.largura && `L ${m(p.largura)}`, p.altura && `A ${m(p.altura)}`, p.profundidade && `P ${m(p.profundidade)}`].filter(Boolean).join(' × ') + (p.largura || p.altura ? ' m' : '');
const catDe = id => CATS.find(c => c.id === id) || { nome: id };
const byId = id => BASE.find(p => p.id === id);
const foto = p => (p.fotos && p.fotos[0]) || '';
// cores = variações com estoque (ou todas, se nenhuma tiver)
BASE.forEach(p => {
  const v = p.variantes || [];
  const comEst = v.filter(x => x.est > 0);
  p.cores = p.cores || (comEst.length ? comEst : v).map(x => x.cor).filter(Boolean);
});
const busca = p => norm([p.nome, p.titulo, p.fabricante, p.tipo, p.tamanho, catDe(p.cat).nome, (p.cores || []).join(' '), p.estrutura, (p.itens || []).join(' '), p.modelo, (p.variantes || []).map(v => v.cod).join(' ')].join(' '));
BASE.forEach(p => { p._q = busca(p); p._n = norm([p.nome, p.titulo, p.fabricante].join(' ')); });
// pesquisa por nome ou marca: todas as palavras precisam aparecer
const casaNome = (p, q) => norm(q).split(/\s+/).filter(Boolean).every(t => p._n.includes(t));
const barraBusca = (id, ph, val = '') => `<div class="qbar"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="${id}" type="search" placeholder="${ph}" value="${esc(val)}" autocomplete="off" enterkeyhint="search"><button class="qclear" type="button" aria-label="Limpar" ${val ? '' : 'hidden'}>×</button></div>`;
function ligaBarra(id, onq) {
  const i = $('#' + id), c = i.parentElement.querySelector('.qclear');
  i.addEventListener('input', () => { c.hidden = !i.value; onq(i.value); });
  c.onclick = () => { i.value = ''; c.hidden = true; onq(''); i.focus(); };
}
let qLista = '';
const qtdDe = p => (p.variantes || []).reduce((s, v) => s + (v.est || 0), 0);

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 1800);
}

function updateBadge() {
  const b = $('#listCount'); b.textContent = lista.length; b.hidden = !lista.length;
}
function toggleLista(id) {
  const i = lista.indexOf(id);
  if (i >= 0) { lista.splice(i, 1); toast('Removido da lista do cliente'); }
  else { lista.push(id); toast('Adicionado à lista do cliente'); }
  store.set('bn-lista', lista); updateBadge();
  return i < 0;
}

const heart = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
const chevron = '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';

function card(p) {
  const e = ESTOQUE[estoqueDe(p)];
  const on = lista.includes(p.id);
  return `<a class="card" href="#p/${encodeURIComponent(p.id)}">
    <div class="card-img">${foto(p) ? `<img loading="lazy" src="${esc(foto(p))}" alt="">` : '<div class="noimg">sem foto</div>'}</div>
    ${estoqueDe(p) !== 'sim' ? `<span class="pill ${e.cls}">${e.txt}</span>` : p.novo ? '<span class="pill new">Novo</span>' : ''}
    <button class="card-fav ${on ? 'on' : ''}" data-fav="${esc(p.id)}" aria-label="Lista do cliente">${heart}</button>
    <div class="card-body">
      <div class="card-name">${esc(p.nome)}</div>
      <div class="card-meta">${esc([p.tipo, p.tamanho].filter(Boolean).join(' · '))}</div>
      <div class="card-meta" style="color:var(--ink-3)">${esc(p.fabricante || '')}${!estoqueLocal[p.id] && qtdDe(p) ? ` · <b style="color:var(--ok)">${qtdDe(p)} un.</b>` : ''}</div>
      ${(p.cores || []).length ? `<div class="swatches">${p.cores.slice(0, 5).map(swatch).join('')}</div>` : ''}
      <div class="card-dims">${esc(dimsTxt(p))}</div>
    </div>
  </a>`;
}

// ---------- telas ----------
function setTop({ title = '', back = false } = {}) {
  $('#brand').hidden = !!title;
  $('#topTitle').hidden = !title;
  $('#topTitle').textContent = title;
  $('#backBtn').hidden = !back;
}
function setTab(t) { document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === t)); }

function viewInicio() {
  setTop(); setTab('inicio');
  const vis = BASE.filter(p => !soEstoque || disponivel(p));
  const novos = BASE.filter(p => p.novo && disponivel(p)).slice(0, 12);
  const fabs = new Set(BASE.map(p => p.fabricante).filter(Boolean));
  main.innerHTML = `
    <section class="hero">
      <span class="hero-tag">CATÁLOGO 2026</span>
      <h2>O que o cliente procura?</h2>
      <p>Pesquise pelo nome do produto ou pela marca, ou toque numa categoria.</p>
      <div class="hero-q">${barraBusca('heroQ', 'Pesquisar por nome ou marca…')}</div>
      <div class="hero-stats"><div><b>${vis.length}</b>produtos</div><div><b>${CATS.length}</b>categorias</div><div><b>${fabs.size}</b>fabricantes</div></div>
      ${window.ESTOQUE_DATA ? `<p style="margin-top:10px;font-size:12px;opacity:.75">Estoque atualizado em ${esc(window.ESTOQUE_DATA)}</p>` : ''}
    </section>
    <div id="homeRes" hidden></div>
    <div id="homeBody">
    <div class="section-title"><h3>Categorias</h3></div>
    <div class="cats">${CATS.map(c => {
      const n = BASE.filter(p => p.cat === c.id && (!soEstoque || disponivel(p))).length;
      const capa = c.capa || foto(BASE.find(p => p.cat === c.id && foto(p) && !foto(p).includes('catalogo-p')) || BASE.find(p => p.cat === c.id && foto(p)) || {});
      return `<a class="cat" href="#c/${c.id}" style="background-image:url('${esc(capa)}')">
        <span class="cat-arrow">${chevron}</span>
        <span class="cat-name">${esc(c.nome)}</span><span class="cat-count">${n} ${n === 1 ? 'produto' : 'produtos'}</span></a>`;
    }).join('')}</div>
    ${novos.length ? `<div class="section-title"><h3>Novidades</h3><a href="#todos/novos">Ver todos</a></div><div class="hscroll">${novos.map(card).join('')}</div>` : ''}
    ${lista.length ? `<div class="section-title"><h3>Lista do cliente</h3><a href="#lista">Abrir</a></div><div class="hscroll">${lista.map(byId).filter(Boolean).map(card).join('')}</div>` : ''}
    </div>
  `;
  ligaBarra('heroQ', q => {
    const r = $('#homeRes'), b = $('#homeBody');
    if (!q.trim()) { r.hidden = true; b.hidden = false; return; }
    const arr = BASE.filter(p => (!soEstoque || disponivel(p)) && casaNome(p, q));
    r.innerHTML = `<div class="section-title"><h3>${arr.length} resultado${arr.length === 1 ? '' : 's'}</h3></div><div class="grid">${arr.map(card).join('') || '<div class="empty" style="grid-column:1/-1">Nada encontrado com esse nome ou marca.</div>'}</div>`;
    r.hidden = false; b.hidden = true;
  });
}

const filtros = { tipo: '', fab: '', ordem: 'vendas' };
function viewLista(catId, extra) {
  const cat = catId ? catDe(catId) : null;
  setTop({ title: cat ? cat.nome : 'Todos os produtos', back: !!cat }); setTab(cat ? '' : 'todos');
  let base = BASE.filter(p => !catId || p.cat === catId);
  if (extra === 'novos') base = base.filter(p => p.novo);
  const tipos = [...new Set(base.map(p => p.tipo).filter(Boolean))].sort();
  const fabs = [...new Set(base.map(p => p.fabricante).filter(Boolean))].sort();
  if (!tipos.includes(filtros.tipo)) filtros.tipo = '';
  if (!fabs.includes(filtros.fab)) filtros.fab = '';
  const render = () => {
    let arr = base.filter(p => (!soEstoque || disponivel(p)) && (!qLista.trim() || casaNome(p, qLista)) && (!filtros.tipo || p.tipo === filtros.tipo) && (!filtros.fab || p.fabricante === filtros.fab));
    const o = filtros.ordem;
    if (o !== 'vendas') arr.sort((a, b) => o === 'estoque' ? qtdDe(b) - qtdDe(a) : o === 'largura' ? (a.largura || 99) - (b.largura || 99) : o === 'fab' ? norm(a.fabricante).localeCompare(norm(b.fabricante)) || norm(a.nome).localeCompare(norm(b.nome)) : norm(a.nome).localeCompare(norm(b.nome)));
    $('#count').textContent = `${arr.length} ${arr.length === 1 ? 'produto' : 'produtos'}`;
    $('#grid').innerHTML = arr.length ? arr.map(card).join('') : '<div class="empty" style="grid-column:1/-1">Nenhum produto com esses filtros.</div>';
  };
  main.innerHTML = `
    <div style="margin-bottom:12px">${barraBusca('qLista', cat ? `Pesquisar em ${cat.nome} por nome ou marca…` : 'Pesquisar por nome ou marca…', qLista)}</div>
    ${!catId ? `<div class="chips">${['', ...CATS.map(c => c.id)].map(id => `<a class="chip ${id === '' ? 'on' : ''}" href="${id ? '#c/' + id : '#todos'}">${id ? esc(catDe(id).nome) : 'Todas'}</a>`).join('')}</div>` : ''}
    ${tipos.length > 1 ? `<div class="chips" id="tipoChips">${['', ...tipos].map(t => `<button class="chip ${t === filtros.tipo ? 'on' : ''}" data-tipo="${esc(t)}">${t ? esc(t) : 'Todos os tipos'}</button>`).join('')}</div>` : ''}
    <div class="toolbar">
      <span id="count"></span>
      <div style="display:flex;gap:8px;align-items:center">
        ${fabs.length > 1 ? `<select id="fabSel" aria-label="Fabricante"><option value="">Fabricante</option>${fabs.map(f => `<option ${f === filtros.fab ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select>` : ''}
        <select id="ordSel" aria-label="Ordenar"><option value="vendas">Mais vendidos</option><option value="estoque">Mais estoque</option><option value="nome">A–Z</option><option value="largura">Menor largura</option><option value="fab">Fabricante</option></select>
      </div>
    </div>
    <label class="switch" style="margin-bottom:12px"><input type="checkbox" id="soEst" ${soEstoque ? 'checked' : ''}> Só o que tem em estoque</label>
    <div class="grid" id="grid"></div>`;
  ligaBarra('qLista', q => { qLista = q; render(); });
  $('#ordSel').value = filtros.ordem;
  $('#ordSel').onchange = e => { filtros.ordem = e.target.value; render(); };
  if ($('#fabSel')) $('#fabSel').onchange = e => { filtros.fab = e.target.value; render(); };
  $('#soEst').onchange = e => { soEstoque = e.target.checked; store.set('bn-so-estoque', soEstoque); render(); };
  const tc = $('#tipoChips');
  if (tc) tc.onclick = e => {
    const b = e.target.closest('[data-tipo]'); if (!b) return;
    filtros.tipo = b.dataset.tipo;
    tc.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
    render();
  };
  render();
}

function viewProduto(id) {
  const p = byId(id);
  if (!p) { location.hash = '#inicio'; return; }
  setTop({ title: p.nome, back: true }); setTab('');
  const fotos = p.fotos && p.fotos.length ? p.fotos : [];
  const e = ESTOQUE[estoqueDe(p)];
  const on = lista.includes(p.id);
  const specs = [
    ['Tipo', p.tipo], ['Modelo', p.modelo], ['Fabricante', p.fabricante], ['Estrutura', p.estrutura], ['Código', p.codigo]
  ].filter(([, v]) => v);
  const rel = BASE.filter(x => x.cat === p.cat && x.id !== p.id && disponivel(x)).slice(0, 10);
  main.innerHTML = `<div class="pdp">
    <div>
      <div class="gallery">
        <div class="gallery-track" id="gTrack">${fotos.length ? fotos.map(f => `<img src="${esc(f)}" alt="${esc(p.nome)}">`).join('') : '<div class="empty" style="flex:0 0 100%">Sem foto</div>'}</div>
        ${fotos.length > 1 ? `<div class="gallery-dots" id="gDots">${fotos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
        ${fotos.length ? `<button class="gallery-expand" id="gExpand" aria-label="Mostrar ao cliente"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>` : ''}
      </div>
      ${fotos.length > 1 ? `<div class="thumbs" id="gThumbs">${fotos.map((f, i) => `<img src="${esc(f)}" data-i="${i}" class="${i ? '' : 'on'}" alt="">`).join('')}</div>` : ''}
    </div>
    <div>
      <div class="pdp-head">
        <div class="pdp-brand">${esc(p.fabricante || catDe(p.cat).nome)}</div>
        <h2 class="pdp-name">${esc(p.nome)}</h2>
        <div class="pdp-sub">${esc([p.tipo, p.tamanho, p.modelo].filter(Boolean).join(' · '))}</div>
        ${p.titulo ? `<div class="pdp-sub" style="font-size:12.5px;color:var(--ink-3);margin-top:4px">${esc(p.titulo)}</div>` : ''}
        <div class="pdp-pills"><span class="pill ${e.cls}">${e.txt}${!estoqueLocal[p.id] && qtdDe(p) ? ' · ' + qtdDe(p) + ' un.' : ''}</span>${p.curva === 'A' ? '<span class="pill new">Mais vendido</span>' : ''}${p.novo ? '<span class="pill new">Novo no catálogo</span>' : ''}${p.flex ? '<span class="pill new">Montagem Flex</span>' : ''}</div>
      </div>
      ${p.largura || p.altura || p.profundidade ? `<div class="dims">
        <div class="dim"><small>Largura</small><b>${m(p.largura) || '–'}</b> <span>m</span></div>
        <div class="dim"><small>Altura</small><b>${m(p.altura) || '–'}</b> <span>m</span></div>
        <div class="dim"><small>Profund.</small><b>${m(p.profundidade) || '–'}</b> <span>m</span></div>
      </div>` : ''}
      ${(p.variantes || []).length ? `<div class="block"><h4>Cores e estoque <small style="font-weight:500;color:var(--ink-3);text-transform:none;letter-spacing:0">(${esc(window.ESTOQUE_DATA || '')})</small></h4><ul class="specs">${p.variantes.map(v => `<li style="align-items:center">${swatch(v.cor)}<b style="flex:1">${esc(v.cor || 'Única')}</b><span style="min-width:0;font-size:12px;color:var(--ink-3)">cód. ${esc(v.cod)}</span><b style="min-width:52px;text-align:right;color:${v.est > 0 ? 'var(--ok)' : 'var(--red)'}">${v.est > 0 ? v.est + ' un.' : 'sem'}</b></li>`).join('')}</ul></div>` : (p.cores || []).length ? `<div class="block"><h4>Cores disponíveis</h4><div class="colors">${p.cores.map(c => `<span class="color">${swatch(c)}${esc(c)}</span>`).join('')}</div></div>` : ''}
      ${(p.itens || []).length ? `<div class="block"><h4>Destaques</h4><div class="feats">${p.itens.map(i => `<span class="feat">${esc(i)}</span>`).join('')}</div></div>` : ''}
      ${specs.length ? `<div class="block"><h4>Ficha técnica</h4><ul class="specs">${specs.map(([k, v]) => `<li><span>${k}</span><b>${esc(v)}</b></li>`).join('')}</ul></div>` : ''}
      ${p.obs ? `<div class="block"><h4>Observações</h4><div class="notes">${esc(p.obs)}</div></div>` : ''}
      <div class="actions">
        <button class="btn btn-primary" id="showBtn"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg> Mostrar ao cliente</button>
        <button class="btn btn-ghost ${on ? 'on' : ''}" id="favBtn" aria-label="Lista do cliente">${heart}</button>
        <button class="btn btn-wa" id="waBtn" aria-label="Enviar no WhatsApp"><svg viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z"/><path d="M9 9.5c.3 2 2.5 4.3 5 5l1.2-1.2-1.8-1-1 .7c-.8-.4-1.7-1.2-2.1-2.1l.7-1-1-1.8z" fill="currentColor" stroke="none"/></svg></button>
      </div>
    </div>
  </div>
  ${rel.length ? `<div class="related"><div class="section-title"><h3>Mais em ${esc(catDe(p.cat).nome)}</h3><a href="#c/${p.cat}">Ver todos</a></div><div class="hscroll">${rel.map(card).join('')}</div></div>` : ''}`;

  const track = $('#gTrack');
  const syncDots = () => {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    document.querySelectorAll('#gDots i').forEach((d, k) => d.classList.toggle('on', k === i));
    document.querySelectorAll('#gThumbs img').forEach((d, k) => d.classList.toggle('on', k === i));
  };
  track.addEventListener('scroll', () => requestAnimationFrame(syncDots), { passive: true });
  const th = $('#gThumbs');
  if (th) th.onclick = e => { const i = e.target.dataset.i; if (i != null) track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' }); };
  const open = () => openViewer(p, Math.round(track.scrollLeft / track.clientWidth) || 0);
  if ($('#gExpand')) $('#gExpand').onclick = open;
  track.onclick = e => { if (e.target.tagName === 'IMG') open(); };
  $('#showBtn').onclick = () => fotos.length ? open() : toast('Produto sem foto');
  $('#favBtn').onclick = e => e.currentTarget.classList.toggle('on', toggleLista(p.id));
  $('#waBtn').onclick = () => compartilhar([p]);
  window.scrollTo(0, 0);
}

function textoProduto(p) {
  return [`*${p.nome}*${p.fabricante ? ' – ' + p.fabricante : ''}`, p.tipo, dimsTxt(p) && `Medidas: ${dimsTxt(p)}`, (p.cores || []).length && `Cores: ${p.cores.join(', ')}`, (p.itens || []).length && p.itens.join(' • ')].filter(Boolean).join('\n');
}
async function compartilhar(arr) {
  const txt = 'Baianão Móveis e Eletro\n\n' + arr.map(textoProduto).join('\n\n');
  try {
    // tenta enviar as fotos junto (Android/iOS)
    if (navigator.canShare && arr.length <= 5) {
      const files = [];
      for (const p of arr) {
        if (!foto(p)) continue;
        const r = await fetch(foto(p)); const b = await r.blob();
        files.push(new File([b], `${p.id}.${b.type.includes('png') ? 'png' : 'jpg'}`, { type: b.type }));
      }
      if (files.length && navigator.canShare({ files })) { await navigator.share({ files, text: txt }); return; }
    }
    if (navigator.share) { await navigator.share({ text: txt }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
}

// ---------- modo "mostrar ao cliente" ----------
function openViewer(p, start = 0) {
  const v = $('#viewer'); const t = $('#viewerTrack');
  t.innerHTML = p.fotos.map(f => `<figure><img src="${esc(f)}" alt=""></figure>`).join('');
  $('#viewerInfo').innerHTML = `<h2>${esc(p.nome)}</h2><p>${esc([p.tipo, p.fabricante].filter(Boolean).join(' · '))}</p>
    ${p.largura || p.altura ? `<div class="vdims"><span>L <b>${m(p.largura) || '–'}</b></span><span>A <b>${m(p.altura) || '–'}</b></span><span>P <b>${m(p.profundidade) || '–'}</b></span><span>m</span></div>` : ''}`;
  v.hidden = false; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => { t.scrollLeft = start * t.clientWidth; });
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
}
function closeViewer() {
  $('#viewer').hidden = true; document.body.style.overflow = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$('#viewerClose').onclick = closeViewer;

// ---------- lista do cliente ----------
function viewCliente(modo) {
  setTop({ title: 'Lista do cliente' }); setTab('lista');
  const itens = lista.map(byId).filter(Boolean);
  if (!itens.length) {
    main.innerHTML = `<div class="empty">${heart}<p><b>Nenhum produto na lista</b></p><p>Toque no coração dos produtos que o cliente gostou para comparar e enviar tudo de uma vez pelo WhatsApp.</p></div>`;
    return;
  }
  if (modo === 'comparar') {
    const rows = [
      ['', p => foto(p) ? `<img src="${esc(foto(p))}" alt="">` : ''],
      ['Produto', p => `<b>${esc(p.nome)}</b>`], ['Fabricante', p => esc(p.fabricante)], ['Tipo', p => esc(p.tipo)],
      ['Largura', p => m(p.largura) && m(p.largura) + ' m'], ['Altura', p => m(p.altura) && m(p.altura) + ' m'], ['Profund.', p => m(p.profundidade) && m(p.profundidade) + ' m'],
      ['Estrutura', p => esc(p.estrutura)], ['Cores', p => esc((p.cores || []).join(', '))], ['Destaques', p => esc((p.itens || []).join(' • '))],
      ['Estoque', p => ESTOQUE[estoqueDe(p)].txt]
    ];
    main.innerHTML = `<div class="compare"><table>${rows.map(([k, f]) => `<tr><th>${k}</th>${itens.map(p => `<td>${f(p) || '–'}</td>`).join('')}</tr>`).join('')}</table></div>
      <div class="list-actions"><a class="btn btn-outline" href="#lista">Voltar à lista</a><button class="btn btn-primary" id="shareAll">Enviar no WhatsApp</button></div>`;
  } else {
    main.innerHTML = itens.map(p => `<div class="list-item">
        <a href="#p/${encodeURIComponent(p.id)}">${foto(p) ? `<img src="${esc(foto(p))}" alt="">` : ''}</a>
        <a class="li-body" href="#p/${encodeURIComponent(p.id)}"><div class="li-name">${esc(p.nome)}</div><div class="li-meta">${esc([p.tipo, p.fabricante].filter(Boolean).join(' · '))}</div><div class="li-meta">${esc(dimsTxt(p))}</div></a>
        <button class="icon-btn" data-rm="${esc(p.id)}" aria-label="Remover"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>`).join('') + `
      <div class="list-actions">
        <a class="btn btn-outline" href="#lista/comparar">Comparar</a>
        <button class="btn btn-primary" id="shareAll">Enviar no WhatsApp</button>
      </div>
      <div style="text-align:center;margin-top:14px"><button class="text-btn" id="clearList">Limpar lista (próximo cliente)</button></div>`;
    main.onclick = e => {
      const b = e.target.closest('[data-rm]'); if (!b) return;
      toggleLista(b.dataset.rm); viewCliente();
    };
    $('#clearList').onclick = () => { lista = []; store.set('bn-lista', lista); updateBadge(); viewCliente(); };
  }
  $('#shareAll').onclick = () => compartilhar(itens);
}

// ---------- estoque ----------
function viewEstoque() {
  setTop({ title: 'Estoque' }); setTab('estoque');
  const ajustes = Object.keys(estoqueLocal).length;
  main.innerHTML = `
    <div class="info">Marque aqui o que acabou ou chegou. As mudanças ficam salvas <b>neste celular</b>. Para enviar a todos os vendedores, toque em <b>Exportar</b> e mande o arquivo para quem atualiza o catálogo.</div>
    <div class="toolbar"><input id="stkQ" type="search" placeholder="Filtrar…" style="flex:1;font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px 10px">
      <button class="chip" id="stkExp">Exportar${ajustes ? ` (${ajustes})` : ''}</button></div>
    <div id="stkList"></div>`;
  const render = q => {
    const nq = norm(q);
    $('#stkList').innerHTML = CATS.map(c => {
      const arr = BASE.filter(p => p.cat === c.id && (!nq || p._q.includes(nq)));
      if (!arr.length) return '';
      return `<div class="section-title"><h3>${esc(c.nome)}</h3></div>` + arr.map(p => `<div class="stock-row">
        ${foto(p) ? `<img loading="lazy" src="${esc(foto(p))}" alt="">` : '<span style="width:44px"></span>'}
        <div class="sr-name">${esc(p.nome)}<small>${esc(p.fabricante || '')}</small></div>
        <select data-stk="${esc(p.id)}">${Object.entries(ESTOQUE).map(([k, v]) => `<option value="${k}" ${estoqueDe(p) === k ? 'selected' : ''}>${v.txt}</option>`).join('')}</select>
      </div>`).join('');
    }).join('');
  };
  render('');
  $('#stkQ').oninput = e => render(e.target.value);
  $('#stkList').onchange = e => {
    const s = e.target.closest('[data-stk]'); if (!s) return;
    const p = byId(s.dataset.stk);
    if (s.value === (p.estoque || 'sim')) delete estoqueLocal[p.id]; else estoqueLocal[p.id] = s.value;
    store.set('bn-estoque', estoqueLocal); toast('Estoque atualizado');
  };
  $('#stkExp').onclick = async () => {
    const txt = JSON.stringify(estoqueLocal, null, 1);
    const file = new File([txt], 'estoque-ajustes.json', { type: 'application/json' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  };
}

// ---------- busca ----------
function openSearch() {
  $('#searchbar').hidden = false; document.body.classList.add('searching');
  const i = $('#searchInput'); i.focus(); if (i.value) doSearch(i.value);
}
function closeSearch() {
  $('#searchbar').hidden = true; document.body.classList.remove('searching'); $('#searchInput').value = '';
  route();
}
function doSearch(q) {
  const termos = norm(q).split(/\s+/).filter(Boolean);
  if (!termos.length) { route(); return; }
  setTop({ title: 'Busca' }); setTab('');
  const arr = BASE.filter(p => termos.every(t => p._q.includes(t)));
  main.innerHTML = `<div class="toolbar"><span>${arr.length} resultado${arr.length === 1 ? '' : 's'} para “${esc(q)}”</span></div>
    <div class="grid">${arr.map(card).join('') || '<div class="empty" style="grid-column:1/-1">Nada encontrado. Tente outro nome, cor ou fabricante.</div>'}</div>`;
}
$('#searchBtn').onclick = () => $('#searchbar').hidden ? openSearch() : closeSearch();
$('#searchClose').onclick = closeSearch;
$('#searchInput').oninput = e => doSearch(e.target.value);

// favoritar direto no card
document.addEventListener('click', e => {
  const f = e.target.closest('[data-fav]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  f.classList.toggle('on', toggleLista(f.dataset.fav));
}, true);

$('#backBtn').onclick = () => history.length > 1 ? history.back() : (location.hash = '#inicio');
$('#listBtn').onclick = () => { location.hash = '#lista'; };

// ---------- rotas ----------
function route() {
  if (!$('#viewer').hidden) closeViewer();
  main.onclick = null;
  if (!$('#searchbar').hidden) { $('#searchbar').hidden = true; document.body.classList.remove('searching'); $('#searchInput').value = ''; }
  const h = decodeURIComponent(location.hash.slice(1) || 'inicio');
  const [a, b] = h.split('/');
  if (a !== 'c' && a !== 'todos' && a !== 'p') qLista = '';
  if (a === 'c') viewLista(b);
  else if (a === 'todos') viewLista(null, b);
  else if (a === 'p') viewProduto(b);
  else if (a === 'lista') viewCliente(b);
  else viewInicio();
  if (a !== 'p') window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#viewer').hidden) closeViewer(); });
updateBadge();
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
