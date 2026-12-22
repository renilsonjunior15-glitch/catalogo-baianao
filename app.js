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

// ---------- cores ----------
const CORES = [
  [/capuc+ino/i, '#9c7b66'], [/castor/i, '#b5a08a'], [/gelo/i, '#dfe1e4'], [/neve/i, '#ffffff'], [/cumaru/i, '#9a6236'], [/fendi/i, '#cfc6b8'], [/^[aâ]mbar\s*$/i, '#a8774a'], [/^\s*off\s*$/i, '#efe9dc'], [/nude/i, '#d9c3b0'], [/caramelo/i, '#a9683a'],
  [/avena/i, "#cdb79c"], [/grafito|chumbo/i, "#4a4b50"],
  [/off ?white|offwhite/i, '#efe9dc'], [/branco|white/i, '#ffffff'], [/preto|black/i, '#1d1d1f'],
  [/freij[oó]/i, '#b98a5a'], [/am[eê]nd/i, '#d9bb8f'], [/cinam/i, '#a8774a'], [/nature/i, '#c8a274'],
  [/rosa|pink/i, '#f2b3c4'], [/imbuia/i, '#5a3b26'], [/carvalho|oak/i, '#b5895a'], [/caf[eé]/i, '#5b3a29'],
  [/nogueira|walnut/i, '#7a5236'], [/castanho/i, '#6e4a2f'], [/mel/i, '#c58d4b'], [/cinza|grafite|gray/i, '#7d8088'],
  [/azul|blue/i, '#3b5bb5'], [/verde|green/i, '#4f8a5b'], [/bege|areia|linho/i, '#d8c6a5'], [/marrom/i, '#6b4428'],
  [/vermelh|red/i, '#c0272d'], [/amarel/i, '#e8c547'], [/ypê|ipe/i, '#9a6b41'], [/savana/i, '#c19a6b'], [/canela/i, '#9c6a3c'],
  [/tabaco/i, '#7b5233'], [/jequitib/i, '#b07d4f'], [/cedro/i, '#a5683d'], [/prata|alum/i, '#c0c3c8'], [/dourad|gold/i, '#c9a23f'],
  [/vinho/i, '#6d1a2b'], [/avel[ãa]/i, '#8a7362'], [/vanil+a/i, '#d3c3ab'], [/[aá]rtico/i, '#f7f8f8'], [/creme/i, '#dccfbb'], [/lunar/i, '#7b8089'], [/tauari/i, '#a4622f'], [/bali/i, '#c98a3c'], [/cinnamon/i, '#a8774a'], [/marfim/i, '#e9dfc8'], [/gris/i, '#9a9da1']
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
const chaveCor = s => norm(s).replace(/[^a-z]/g, '');
const m = v => v ? String(v).replace('.', ',') : '';
const dimsTxt = p => [p.largura && `L ${m(p.largura)}`, p.altura && `A ${m(p.altura)}`, p.profundidade && `P ${m(p.profundidade)}`].filter(Boolean).join(' × ') + (p.largura || p.altura ? ' m' : '');
const catDe = id => CATS.find(c => c.id === id) || { nome: id };
const byId = id => BASE.find(p => p.id === id);
const foto = p => (p.fotos && p.fotos[0]) || '';
// cores = cores das variações
BASE.forEach(p => { p.cores = p.cores || [...new Set((p.variantes || []).map(x => x.cor).filter(Boolean))]; });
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
// Conjuntos completos primeiro: mesa com cadeiras e cozinha modulada; depois cozinhas compactas; depois peças avulsas
const prioridade = p => p.conjunto || /mesa com cadeiras|conjunto bistr|cozinha modulada/i.test(p.tipo || '') ? 0 : /cozinha compacta/i.test(p.tipo || '') ? 1 : 2;
const conjuntosPrimeiro = arr => arr.map((p, i) => [p, i]).sort((a, b) => prioridade(a[0]) - prioridade(b[0]) || a[1] - b[1]).map(x => x[0]);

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
  const on = lista.includes(p.id);
  return `<a class="card" href="#p/${encodeURIComponent(p.id)}">
    <div class="card-img">${foto(p) ? `<img loading="lazy" src="${esc(foto(p))}" alt="">` : '<div class="noimg">sem foto</div>'}</div>
    ${p.novo ? '<span class="pill new">Novo</span>' : ''}
    <button class="card-fav ${on ? 'on' : ''}" data-fav="${esc(p.id)}" aria-label="Lista do cliente">${heart}</button>
    <div class="card-body">
      <div class="card-name">${esc(p.nome)}</div>
      <div class="card-meta">${esc([p.tipo, p.tamanho].filter(Boolean).join(' · '))}</div>
      <div class="card-meta" style="color:var(--ink-3)">${esc(p.fabricante || '')}</div>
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
  const vis = BASE;
  const novos = BASE.filter(p => p.novo).slice(0, 12);
  const fabs = new Set(BASE.map(p => p.fabricante).filter(Boolean));
  main.innerHTML = `
    <section class="hero">
      <span class="hero-tag">CATÁLOGO 2026</span>
      <h2>O que o cliente procura?</h2>
      <p>Pesquise pelo nome do produto ou pela marca, ou toque numa categoria.</p>
      <div class="hero-q">${barraBusca('heroQ', 'Pesquisar por nome ou marca…')}</div>
      <div class="hero-stats"><div><b>${vis.length}</b>produtos</div><div><b>${CATS.length}</b>categorias</div><div><b>${fabs.size}</b>fabricantes</div></div>
    </section>
    <div id="homeRes" hidden></div>
    <div id="homeBody">
    <div class="section-title"><h3>Categorias</h3></div>
    <div class="cats">${CATS.map(c => {
      const n = BASE.filter(p => p.cat === c.id).length;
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
    const arr = conjuntosPrimeiro(BASE.filter(p => casaNome(p, q)));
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
    let arr = base.filter(p => (!qLista.trim() || casaNome(p, qLista)) && (!filtros.tipo || p.tipo === filtros.tipo) && (!filtros.fab || p.fabricante === filtros.fab));
    const o = filtros.ordem;
    if (o !== 'vendas') arr.sort((a, b) => o === 'largura' ? (a.largura || 99) - (b.largura || 99) : o === 'fab' ? norm(a.fabricante).localeCompare(norm(b.fabricante)) || norm(a.nome).localeCompare(norm(b.nome)) : norm(a.nome).localeCompare(norm(b.nome)));
    arr = conjuntosPrimeiro(arr);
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
        <select id="ordSel" aria-label="Ordenar"><option value="vendas">Mais vendidos</option><option value="nome">A–Z</option><option value="largura">Menor largura</option><option value="fab">Fabricante</option></select>
      </div>
    </div>
    <div class="grid" id="grid"></div>`;
  ligaBarra('qLista', q => { qLista = q; render(); });
  $('#ordSel').value = filtros.ordem;
  $('#ordSel').onchange = e => { filtros.ordem = e.target.value; render(); };
  if ($('#fabSel')) $('#fabSel').onchange = e => { filtros.fab = e.target.value; render(); };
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
  let fotos = p.fotos && p.fotos.length ? p.fotos : [];
  const coresFoto = Object.keys(p.fotosCor || {});
  let corAtual = coresFoto[0];
  const corDe = c => coresFoto.find(k => chaveCor(k) === chaveCor(c));
  const on = lista.includes(p.id);
  const specs = [
    ['Tipo', p.tipo], ['Modelo', p.modelo], ['Fabricante', p.fabricante], ['Estrutura', p.estrutura], ['Código', p.codigo]
  ].filter(([, v]) => v);
  const rel = BASE.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 10);
  const galeria = () => `<div class="gallery-track" id="gTrack">${fotos.length ? fotos.map((f, i) => `<img ${i ? 'loading="lazy" ' : ''}src="${esc(f)}" alt="${esc(p.nome)}">`).join('') : '<div class="empty" style="flex:0 0 100%">Sem foto</div>'}</div>
        ${fotos.length > 1 ? `<div class="gallery-dots" id="gDots">${fotos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
        ${fotos.length ? `<button class="gallery-expand" id="gExpand" aria-label="Mostrar ao cliente"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>` : ''}`;
  const miniaturas = () => `${fotos.length > 1 ? `<div class="thumbs" id="gThumbs">${fotos.map((f, i) => `<img src="${esc(f)}" data-i="${i}" class="${i ? '' : 'on'}" alt="">`).join('')}</div>` : ''}`;
  main.innerHTML = `<div class="pdp">
    <div>
      <div class="gallery" id="gBox">${galeria()}
      </div>
      <div id="gThumbsBox">${miniaturas()}</div>
      ${coresFoto.length > 1 ? `<div class="cor-escolha" id="gCores">${coresFoto.map((c, i) => `<button type="button" data-cor="${esc(c)}" class="${i ? '' : 'on'}" aria-pressed="${!i}">${swatch(c)}${esc(c)}</button>`).join('')}</div>` : ''}
    </div>
    <div>
      <div class="pdp-head">
        <div class="pdp-brand">${esc(p.fabricante || catDe(p.cat).nome)}</div>
        <h2 class="pdp-name">${esc(p.nome)}</h2>
        <div class="pdp-sub">${esc([p.tipo, p.tamanho, p.modelo].filter(Boolean).join(' · '))}</div>
        ${p.titulo ? `<div class="pdp-sub" style="font-size:12.5px;color:var(--ink-3);margin-top:4px">${esc(p.titulo)}</div>` : ''}
        <div class="pdp-pills">${p.curva === 'A' ? '<span class="pill new">Mais vendido</span>' : ''}${p.novo ? '<span class="pill new">Novo no catálogo</span>' : ''}${p.flex ? '<span class="pill new">Montagem Flex</span>' : ''}</div>
      </div>
      ${p.largura || p.altura || p.profundidade ? `<div class="dims">
        <div class="dim"><small>Largura</small><b>${m(p.largura) || '–'}</b> <span>m</span></div>
        <div class="dim"><small>Altura</small><b>${m(p.altura) || '–'}</b> <span>m</span></div>
        <div class="dim"><small>Profund.</small><b>${m(p.profundidade) || '–'}</b> <span>m</span></div>
      </div>` : ''}
      ${p.pecas ? `<div class="block"><h4>${p.cat === 'cozinha' || /cozinha/i.test(p.tipo || '') ? 'Peças da cozinha' : 'Itens do conjunto'}</h4>${p.pecas.map((pc, pi) => `<div class="peca">
          ${pc.foto ? `<img loading="lazy" src="${esc(pc.foto)}" alt="" data-zoom="${esc(pc.foto)}" data-peca="${pi}">` : '<span class="peca-sem"></span>'}
          <div class="peca-body"><div class="peca-nome">${pc.id ? `<a href="#p/${encodeURIComponent(pc.id)}">${esc(pc.nome)} ›</a>` : esc(pc.nome)}</div>
          ${pc.variantes.map(v => `<div class="peca-var">${swatch(v.cor)}<span>${esc(v.cor || 'Única')}</span><small>cód. ${esc(v.cod)}</small></div>`).join('')}</div>
        </div>`).join('')}</div>` : (p.variantes || []).length ? `<div class="block"><h4>Cores e códigos</h4><ul class="specs">${p.variantes.map(v => `<li style="align-items:center"${coresFoto.length > 1 && corDe(v.cor) ? ` data-cor="${esc(corDe(v.cor))}" class="tem-foto"` : ''}>${swatch(v.cor)}<b style="flex:1">${esc(v.cor || 'Única')}</b><span style="min-width:0;font-size:12px;color:var(--ink-3)">cód. ${esc(v.cod)}</span></li>`).join('')}</ul></div>` : (p.cores || []).length ? `<div class="block"><h4>Cores disponíveis</h4><div class="colors">${p.cores.map(c => `<span class="color">${swatch(c)}${esc(c)}</span>`).join('')}</div></div>` : ''}
      ${(() => { const cj = BASE.filter(x => x.conjunto && x.id !== p.id && (x.pecas || []).some(pc => pc.id === p.id)); return cj.length ? `<div class="block"><h4>Conjunto com cadeiras</h4><div class="hscroll">${cj.map(card).join('')}</div></div>` : ''; })()}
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

  let track, atual;
  const open = () => openViewer(atual, Math.round(track.scrollLeft / track.clientWidth) || 0);
  const ligarGaleria = () => {
    track = $('#gTrack');
    atual = fotos === p.fotos ? p : { ...p, fotos };
    const syncDots = () => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      document.querySelectorAll('#gDots i').forEach((d, k) => d.classList.toggle('on', k === i));
      document.querySelectorAll('#gThumbs img').forEach((d, k) => d.classList.toggle('on', k === i));
    };
    track.addEventListener('scroll', () => requestAnimationFrame(syncDots), { passive: true });
    const th = $('#gThumbs');
    if (th) th.onclick = e => { const i = e.target.dataset.i; if (i != null) track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' }); };
    if ($('#gExpand')) $('#gExpand').onclick = open;
    track.onclick = e => { if (e.target.tagName === 'IMG') open(); };
    prepararFoto(atual);
  };
  // tocar numa cor troca as fotos do produto (e das peças, quando houver)
  const trocarCor = c => {
    if (!p.fotosCor || !p.fotosCor[c] || c === corAtual) return;
    corAtual = c; fotos = p.fotosCor[c];
    $('#gBox').innerHTML = galeria(); $('#gThumbsBox').innerHTML = miniaturas();
    document.querySelectorAll('#gCores button').forEach(b => { const s = b.dataset.cor === c; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
    main.querySelectorAll('img[data-peca]').forEach(img => { const pc = p.pecas[img.dataset.peca], f = (pc.fotosCor && pc.fotosCor[c]) || pc.foto; if (img.dataset.zoom !== f) { img.dataset.zoom = f; img.src = f; } });
    ligarGaleria();
  };
  main.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { trocarCor(b.dataset.cor); if (b.tagName === 'LI') $('#gBox').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  ligarGaleria();
  // tocar na foto de uma peça abre ela grande
  main.querySelectorAll('[data-zoom]').forEach(img => img.onclick = () => {
    const i = fotos.indexOf(img.dataset.zoom);
    if (i >= 0) openViewer(atual, i); else openViewer({ ...p, fotos: [img.dataset.zoom] }, 0);
  });
  $('#showBtn').onclick = () => fotos.length ? open() : toast('Produto sem foto');
  $('#favBtn').onclick = e => e.currentTarget.classList.toggle('on', toggleLista(p.id));
  $('#waBtn').onclick = () => compartilhar([atual]);
  window.scrollTo(0, 0);
}

function textoProduto(p) {
  return [`*${p.nome}*${p.fabricante ? ' – ' + p.fabricante : ''}`, p.tipo, dimsTxt(p) && `Medidas: ${dimsTxt(p)}`, (p.cores || []).length && `Cores: ${p.cores.join(', ')}`, (p.itens || []).length && p.itens.join(' • ')].filter(Boolean).join('\n');
}
const SITE = location.origin + location.pathname;
// fotos já convertidas para JPG (o WhatsApp não aceita bem .webp) e preparadas antes do toque,
// porque o celular cancela o "Compartilhar" se ele demorar para abrir.
const fotoPronta = new Map(), fotoPrep = new Map();
function prepararFoto(p) {
  if (!foto(p) || fotoPrep.has(foto(p))) return;
  fotoPrep.set(foto(p), (async () => {
    const img = new Image();
    await new Promise((ok, erro) => { img.onload = ok; img.onerror = erro; img.src = foto(p); });
    const k = Math.min(1, 1280 / img.naturalWidth), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    if (b) fotoPronta.set(foto(p), new File([b], p.id + '.jpg', { type: 'image/jpeg' }));
  })().catch(() => {}));
}
const abrirWhats = txt => { location.href = 'https://wa.me/?text=' + encodeURIComponent(txt); };
async function compartilhar(arr) {
  const link = arr.length === 1 ? SITE + '#p/' + encodeURIComponent(arr[0].id) : SITE;
  const txt = 'Baianão Móveis e Eletro\n\n' + arr.map(textoProduto).join('\n\n') + '\n\nVeja no catálogo: ' + link;
  const files = arr.map(p => fotoPronta.get(foto(p))).filter(Boolean);
  try {
    if (files.length && navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, text: txt }); return; }
    if (navigator.share) { await navigator.share({ text: txt }); return; }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (e2) { if (e2 && e2.name === 'AbortError') return; }
  }
  abrirWhats(txt);
}
// compartilhar o link do catálogo inteiro
async function compartilharCatalogo() {
  const txt = 'Catálogo de móveis Baianão: ' + SITE;
  try { if (navigator.share) { await navigator.share({ title: 'Catálogo Baianão', text: 'Catálogo de móveis Baianão', url: SITE }); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(SITE); toast('Link copiado'); } catch {}
  abrirWhats(txt);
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
      ['Estrutura', p => esc(p.estrutura)], ['Cores', p => esc((p.cores || []).join(', '))], ['Destaques', p => esc((p.itens || []).join(' • '))]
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
  itens.slice(0, 5).forEach(prepararFoto);
  $('#shareAll').onclick = () => compartilhar(itens);
}

// ---------- foto que falhou: mostra "Carregando" e continua tentando até abrir ----------
const RESERVAS = ['https://cdn.jsdelivr.net/gh/renilsonjunior15-glitch/catalogo-baianao@main/', 'https://raw.githubusercontent.com/renilsonjunior15-glitch/catalogo-baianao/main/'];
const aviso = t => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#eef0f6"/><text x="100" y="105" font-family="sans-serif" font-size="15" fill="#6b7085" text-anchor="middle">' + t + '</text></svg>');
const CARREGANDO = aviso('Carregando foto…'), SEM_NET = aviso('Sem internet');
const tentar = async img => {
  clearTimeout(img._t);
  if (!img.isConnected || !img.dataset.orig) return;
  const n = +img.dataset.tent;
  img._ini = Date.now();
  if (n === 1 && window.caches) { // primeiro a cópia guardada no aparelho, lida direto
    const b = await Promise.race([caches.open('catalogo-img').then(c => c.match(img.dataset.orig)).then(r => r && r.blob()).catch(() => null), new Promise(r => setTimeout(r, 1500))]);
    if (b && b.size) { img.src = URL.createObjectURL(b); return; }
  }
  img.src = n % 3 ? RESERVAS[n % 3 - 1] + img.dataset.orig : img.dataset.orig + '?r=' + Date.now(); // alterna servidores reserva e site
};
const falhou = img => {
  clearTimeout(img._t);
  if (!img.dataset.orig) img.dataset.orig = img.getAttribute('src').split('?')[0];
  const n = +(img.dataset.tent || 0) + 1; img.dataset.tent = n;
  img.src = navigator.onLine ? CARREGANDO : SEM_NET;
  img._t = setTimeout(() => tentar(img), [50, 800, 3000, 8000][n - 1] || 15000);
};
document.addEventListener('error', e => {
  if (e.target instanceof HTMLImageElement && !e.target.src.startsWith('data:')) falhou(e.target);
}, true);
// foto travada (nem abre nem dá erro): depois de 6 s na tela conta como falha
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  document.querySelectorAll('img').forEach(img => {
    if (img.naturalWidth || img.complete || img.src.startsWith('data:')) { if (img.naturalWidth) img._ini = 0; return; }
    const r = img.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return;
    if (!img._ini) img._ini = Date.now();
    else if (Date.now() - img._ini > 6000) { img._ini = 0; falhou(img); }
  });
}, 1000);
document.addEventListener('load', e => {
  const img = e.target;
  // foto que abriu de verdade aparece; as miniaturas que não abriram ficam escondidas
  if (img instanceof HTMLImageElement && !img.src.startsWith('data:')) img.classList.add('ok');
  if (img instanceof HTMLImageElement && img.dataset.orig && !img.src.startsWith('data:')) { clearTimeout(img._t); img._ini = 0; if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src); delete img.dataset.orig; delete img.dataset.tent; }
}, true);
// a internet voltou (ou o vendedor voltou ao app): tenta na hora as que faltam
const tentarFaltantes = () => document.querySelectorAll('img[data-orig]').forEach(tentar);
window.addEventListener('online', tentarFaltantes);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tentarFaltantes(); });

// ---------- guarda todas as fotos no aparelho aos poucos (computador ou Wi-Fi; nunca nos dados móveis) ----------
async function guardarFotos() {
  const con = navigator.connection || {};
  const celular = matchMedia('(pointer: coarse)').matches;
  if (!window.caches || !navigator.serviceWorker?.controller || !navigator.onLine || con.saveData || con.type === 'cellular' || (celular && con.type !== 'wifi')) return;
  const tem = new Set((await (await caches.open('catalogo-img')).keys()).map(k => k.url));
  const fila = [...new Set([...BASE.map(p => (p.fotos || [])[0]), ...BASE.flatMap(p => [...(p.fotos || []), ...(p.pecas || []).map(c => c.foto)]), ...BASE.flatMap(p => [...Object.values(p.fotosCor || {}).flat(), ...(p.pecas || []).flatMap(c => Object.values(c.fotosCor || {}))])])]
    .filter(f => f && !tem.has(new URL(f, location.href).href));
  let falhas = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (fila.length && falhas < 6) { try { const r = await fetch(fila.shift()); if (!r.ok) throw 0; await r.blob(); falhas = 0; } catch { falhas++; } }
  }));
}
setTimeout(() => guardarFotos().catch(() => {}), 6000);

// favoritar direto no card
document.addEventListener('click', e => {
  const f = e.target.closest('[data-fav]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  f.classList.toggle('on', toggleLista(f.dataset.fav));
}, true);

$('#backBtn').onclick = () => history.length > 1 ? history.back() : (location.hash = '#inicio');
$('#listBtn').onclick = () => { location.hash = '#lista'; };
$('#shareBtn').onclick = compartilharCatalogo;
// Início: sempre volta para a tela inicial (mesmo já estando nela, limpa a pesquisa)
const irInicio = e => { if (e) e.preventDefault(); qLista = ''; if (location.hash === '#inicio') route(); else location.hash = '#inicio'; };
$('#homeBtn').onclick = irInicio;
$('#brand').onclick = irInicio;
document.querySelector('.tabbar [data-tab="inicio"]').onclick = irInicio;

// ---------- rotas ----------
function route() {
  if (!$('#viewer').hidden) closeViewer();
  main.onclick = null;
  const h = decodeURIComponent(location.hash.slice(1) || 'inicio');
  const [a, b] = h.split('/');
  if (a !== 'c' && a !== 'todos' && a !== 'p') qLista = '';
  if (a === 'c') viewLista(b);
  else if (a === 'todos') viewLista(null, b);
  else if (a === 'p') viewProduto(b);
  else if (a === 'lista') viewCliente(b);
  else viewInicio();
  $('#homeBtn').hidden = a === 'inicio' || !h || h === 'inicio';
  if (a !== 'p') window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#viewer').hidden) closeViewer(); });
updateBadge();
route();

// Atualização automática: quando sai versão nova no site, o app de todo mundo se atualiza sozinho
// (ao abrir, ao voltar para o app e a cada 30 min), sem precisar fechar.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // o service worker novo pergunta se esta janela sabe se atualizar; sem resposta, ele mesmo recarrega
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data === 'versao-nova' && e.ports[0]) e.ports[0].postMessage(tinhaVersao || recarregando ? 'cuido' : 'nao');
  });
  const tinhaVersao = !!navigator.serviceWorker.controller;
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinhaVersao || recarregando) return;
    recarregando = true;
    if ($('#viewer').hidden) location.reload();
    else toast('Catálogo atualizado — feche a tela cheia para ver');
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const checar = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checar(); });
    setInterval(checar, 30 * 60 * 1000);
  }).catch(() => {});
}
})();
