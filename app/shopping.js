// Presupuesto: shopping.js — Lista de compras para planificar compras (por ejemplo, renovar el setup).
// Desde 1.10.261 la lista viaja con la cuenta: snapshot() y applyRemote() en sync.js, y SyncCore la combina por registro.
const shopItems = () => state.shopping ||= [];
const shopTotals = items => items.reduce((t, x) => { const c = Number(x.cost) || 0; t.total += c; t[x.done ? 'bought' : 'left'] += c; return t; }, {total:0, bought:0, left:0});
const shopUrl = u => { try { return /^https?:$/.test(new URL(u).protocol); } catch(e) { return false; } };
// La foto del ítem: el link de imagen que escribas o, si no hay, el primer link que ya sea una imagen.
const shopBadImg = new Set(); // links de imagen que no cargaron en esta sesión: no se vuelven a pedir en cada dibujo
// La extensión puede ir en medio del link: «foto.jpg_960x960», «/image?url=…foto.jpg&w=640».
const SHOP_IMG_EXT = /\.(jpe?g|jfif|png|webp|gif|avif|svg|bmp)(?![a-z0-9])/i;
// Links que llevan a una página con la foto: se cambia por el de la foto (resultado de Google o Bing Imágenes, Drive y Dropbox).
const shopPhotoUrl = u => {
  if (!shopUrl(u)) return u;
  const url = new URL(u), host = shopHost(u), found = url.searchParams.get('imgurl') || url.searchParams.get('mediaurl');
  if (found && shopUrl(found)) return found;
  const id = host === 'drive.google.com' && (url.pathname.match(/\/d\/([\w-]+)/)?.[1] || url.searchParams.get('id'));
  if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w400`;
  if (host === 'dropbox.com'){ url.searchParams.delete('dl'); url.searchParams.set('raw', '1'); return url.href; }
  return u;
};
// La misma foto a otro ancho: w = 0 pide la mayor (cabecera del ítem) y un número, una miniatura de ese ancho (lista).
// Las tiendas y servicios comunes eligen el tamaño en el link; en los demás se usa el link tal cual.
const shopSized = (u, w = 0) => {
  try {
    const url = new URL(u), host = url.hostname, ext = /(\.(?:jpe?g|png|webp))$/i;
    if (host === 'drive.google.com' && url.searchParams.has('sz')){ url.searchParams.set('sz', 'w' + (w || 2000)); return url.href; }
    if (/(^|\.)(googleusercontent|ggpht)\.com$/.test(host)) return url.href.replace(/=[swh]\d+[^/]*$/, '') + '=s' + w;
    if (/(^|\.)media-amazon\.com$|(^|\.)ssl-images-amazon\.com$/.test(host)) url.pathname = url.pathname.replace(/\._[^/]+_(\.(?:jpe?g|png|webp))$/i, '$1').replace(ext, w ? `._SL${w}_$1` : '$1');
    else if (/(^|\.)alicdn\.com$/.test(host)) url.pathname = url.pathname.replace(/(\.(?:jpe?g|png|webp))_[^/]*$/i, '$1').replace(ext, w ? `$1_${w}x${w}$1` : '$1');
    else if (/(^|\.)shopify\.com$/.test(host)) url.pathname = url.pathname.replace(/_(?:\d+x\d*|x\d+)(?:_crop_\w+)?(?:@\dx)?(\.(?:jpe?g|png|webp))$/i, '$1').replace(ext, w ? `_${w}x$1` : '$1');
    // Wikimedia solo sirve miniaturas en anchos fijos: 250 px es el menor que cubre la miniatura en pantallas 3×.
    else if (host === 'upload.wikimedia.org' && w) url.pathname = url.pathname.replace(/\/\d+px-([^/]+)$/, '/250px-$1').replace(/^(\/wikipedia\/[^/]+)\/([\da-f]\/[\da-f]{2}\/([^/]+))$/, '$1/thumb/$2/250px-$3');
    return url.href;
  } catch(e) { return u; }
};
const SHOP_THUMB_W = 200; // miniatura de 56 px por 3 de densidad, con margen
const shopImgs = x => [x.img, ...(x.links || []).filter(u => { try { return shopPhotoUrl(u) !== u && shopHost(u) !== 'dropbox.com' || SHOP_IMG_EXT.test(new URL(u).pathname + new URL(u).search); } catch(e) { return false; } })].filter(u => u && shopUrl(u)).map(shopPhotoUrl);
const shopImg = x => shopImgs(x).find(u => !shopBadImg.has(u));
const shopNoPhoto = () => `<span class="shop-thumb shop-no-photo" role="img" aria-label="La foto no cargó" title="La foto no cargó. Abre el ítem para cambiar el link.">${ic('camera')}</span>`;
const shopHost = u => new URL(u).hostname.replace(/^www\./, '');
const shopDialog = $('#shopDialog'), shopListDialog = $('#shopListDialog'); let shopEdit = null, shopListEdit = null, shopFilter = '';
const SHOP_PHOTOS_KEY = 'budgetPlanner.shopPhotos'; let shopPhotos = true, shopOrdering = false; // En el teléfono las flechas solo aparecen al ordenar.
try { shopPhotos = localData.readText(SHOP_PHOTOS_KEY) !== 'off'; } catch(e) { /* Sin preferencia guardada: fotos visibles. */ }
// Tonos apagados para distinguir listas sin competir con ingresos (verde) y gastos (rojo).
const SHOP_COLORS = ['#7c8b98', '#7f9c88', '#6f93b5', '#b39a6c', '#c0806a', '#b58392', '#5f9e9a', '#8fa35f', '#c49a4f', '#a8756a', '#9a8f7e', '#6b7280'];
// Sin listas guardadas se usa «General» (solo en memoria hasta el primer guardado); un ítem sin listId es de la primera lista.
const shopLists = () => state.shopLists?.length ? state.shopLists : [{id:'general', name:'General', color:SHOP_COLORS[0]}];
const ensureShopLists = () => state.shopLists?.length ? state.shopLists : (state.shopLists = shopLists());
const shopColor = c => /^#[\da-f]{6}$/i.test(c) ? c : SHOP_COLORS[0];
const shopListOf = x => { const ls = shopLists(); return ls.find(l => l.id === x.listId) || ls[0]; };

function renderShopping(){
  const lists = shopLists(), body = $('#shopBody');
  if (shopFilter && !lists.some(l => l.id === shopFilter)) shopFilter = '';
  const all = shopItems(), active = lists.find(l => l.id === shopFilter), items = active ? all.filter(x => shopListOf(x) === active) : all, t = shopTotals(items);
  const many = lists.length > 1;
  if (!body.querySelector('#shopFilter')) body.innerHTML = '<div class="shop-filter" id="shopFilter" role="group" aria-label="Filtrar por lista"></div><div id="shopMain"></div>';
  const chip = (id, name, color) => `<button type="button" class="shop-chip" data-shop-filter="${esc(id)}" aria-pressed="${shopFilter === id}"${color ? ` style="--list:${esc(color)}"` : ''}>${color ? '<i aria-hidden="true"></i>' : ''}${esc(name)}</button>`;
  // Las listas van en una pastilla con un indicador que se desliza a la elegida (mismo FLIP que las demás pastillas: moveIndicator).
  // Los botones solo se rehacen si cambian las listas: así conservan el foco, la pulsación y la transición de color.
  const filter = $('#shopFilter'), prevInd = filter.querySelector('.shop-seg-ind')?.getBoundingClientRect(), key = JSON.stringify(lists.map(l => [l.id, l.name, l.color]));
  if (filter.dataset.lists !== key){
    filter.dataset.lists = key;
    filter.innerHTML = '<div class="shop-seg"><span class="shop-seg-ind" aria-hidden="true"></span>' + chip('', 'Todas') + lists.map(l => chip(l.id, l.name, shopColor(l.color))).join('') + '</div>'
      + `<button type="button" class="iconbtn" data-shop-list="edit" title="Editar lista">${ic('pencil')}</button>`
      + `<button type="button" class="shop-chip shop-chip-new" data-shop-list="new" aria-label="Nueva lista" title="Nueva lista">${ic('plus')}<span>Nueva lista</span></button>`;
  }
  for (const b of filter.querySelectorAll('[data-shop-filter]')) b.setAttribute('aria-pressed', b.dataset.shopFilter === shopFilter);
  const edit = filter.querySelector('[data-shop-list=edit]');
  edit.hidden = !active; if (active) edit.setAttribute('aria-label', `Editar la lista ${active.name}`);
  body.dataset.photos = shopPhotos ? 'on' : 'off'; body.toggleAttribute('data-ordering', shopOrdering);
  placeShopInd(prevInd);
  const main = $('#shopMain');
  main.style.removeProperty('--list'); if (active) main.style.setProperty('--list', shopColor(active.color));
  if (!items.length){ main.innerHTML = `<div class="card shop-list">${emptyBox('shopping-cart', active ? `«${esc(active.name)}» está vacía. Anota lo que piensas comprar.` : 'Anota lo que piensas comprar: monitor, teclado, parlantes…', 'shop', 'Nuevo ítem')}</div>`; return; }
  const row = (x, k, list) => {
    const img = shopImg(x), links = (x.links || []).filter(shopUrl), meta = [x.cat, x.notes].filter(Boolean).map(esc).join(' · ');
    const l = shopListOf(x), tag = many && !active ? `<span class="shop-tag" style="--list:${shopColor(l.color)}"><i aria-hidden="true"></i>${esc(l.name)}</span>` : '';
    return `<div class="shop-row" data-shop="${esc(x.id)}"${x.done ? ' data-done' : ''}>
      <button type="button" class="shop-check" data-shop-act="done" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Desmarcar' : 'Marcar'} ${esc(x.name)} como comprado">${ic('check')}</button>
      <button type="button" class="shop-copy" data-shop-act="edit" title="Editar ítem">${img ? `<img class="shop-thumb" src="${esc(shopSized(img, SHOP_THUMB_W))}" data-src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : shopImgs(x).length ? shopNoPhoto() : ''}<span class="shop-copy-text"><b>${esc(x.name)}</b>${meta || tag ? `<small>${tag}${tag && meta ? ' · ' : ''}${meta}</small>` : ''}</span></button>
      <span class="shop-move"><button type="button" class="iconbtn" data-shop-act="up" aria-label="Subir ${esc(x.name)}"${k ? '' : ' disabled'}>${ic('arrow-up')}</button><button type="button" class="iconbtn" data-shop-act="down" aria-label="Bajar ${esc(x.name)}"${k < list.length - 1 ? '' : ' disabled'}>${ic('arrow-down')}</button></span>
      <span class="shop-amt">${Number(x.cost) > 0 ? fmt(x.cost) : '—'}</span>
      ${links.length ? `<span class="shop-links">${links.map(u => `<a class="chip" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('link')}${esc(shopHost(u))}</a>`).join('')}${links.length > 1 ? `<span class="chip shop-links-more" aria-hidden="true">+${links.length - 1}</span>` : ''}</span>` : ''}
    </div>`;
  };
  const pending = items.filter(x => !x.done), done = items.filter(x => x.done), wasOpen = $('#shopDone')?.open;
  // El resumen se conserva entre dibujos para que sus importes cambien con countUp en lugar de reaparecer.
  let sum = main.querySelector('#shopSummary');
  if (!sum){
    main.innerHTML = `<section class="shop-summary" id="shopSummary" aria-labelledby="shopSumLabel">
      <div class="shop-sum-head"><span class="shop-sum-label" id="shopSumLabel"></span><b class="shop-sum-total" data-sum="total"></b></div>
      <dl class="shop-sum-stats"><div><dt>Por comprar</dt><dd data-sum="left"></dd></div><div><dt>Comprado</dt><dd data-sum="bought"></dd></div></dl>
      <div class="shop-sum-bar" role="meter" aria-label="Comprado" aria-valuemin="0"><i></i></div>
    </section><div id="shopLists"></div>`;
    sum = main.querySelector('#shopSummary');
  }
  const pct = t.total > 0 ? Math.round(t.bought / t.total * 100) : 0;
  sum.querySelector('#shopSumLabel').textContent = active ? `Total estimado · ${active.name}` : 'Total estimado';
  for (const k of ['total', 'left', 'bought']) countUp(sum.querySelector(`[data-sum="${k}"]`), t[k]);
  const bar = sum.querySelector('.shop-sum-bar');
  // Importes, barra y los contadores de cada lista ya lo dicen todo: sin nota de resumen.
  bar.setAttribute('aria-valuemax', 100); bar.setAttribute('aria-valuenow', pct); bar.setAttribute('aria-valuetext', `${pct}% del total`); bar.style.setProperty('--p', pct / 100);
  main.querySelector('#shopLists').innerHTML = `<section class="shop-list" aria-labelledby="shopPendingTitle"><div class="shop-list-head"><h2 class="section-title" id="shopPendingTitle">Por comprar · ${pending.length}</h2>${items.some(x => shopImgs(x).length) ? `<label class="check shop-photos">${ic('camera')}<input type="checkbox" data-shop-photos${shopPhotos ? ' checked' : ''}> <span>Fotos</span></label>` : ''}${items.length > 1 ? `<button type="button" class="chip shop-order" data-shop-order aria-pressed="${shopOrdering}">${shopOrdering ? 'Listo' : 'Ordenar'}</button>` : ''}</div>${pending.map(row).join('') || '<p class="small muted">Ya compraste todo lo de la lista.</p>'}</section>
    ${done.length ? `<details class="shop-list shop-done" id="shopDone"${wasOpen ? ' open' : ''}><summary class="section-title">Comprados · ${done.length}${ic('chevron-down')}</summary><div>${done.map(row).join('')}</div></details>` : ''}`;
}

// Categorías ya usadas como pastillas bajo el campo (en lugar del desplegable nativo de <datalist>); se filtran al escribir.
function renderShopCatSugs(){
  const typed = $('#sCat').value.trim().toLowerCase(), cats = [...new Set(shopItems().map(i => i.cat).filter(Boolean))];
  const shown = cats.filter(c => c.toLowerCase() !== typed && c.toLowerCase().includes(typed)).slice(0, 8), box = $('#shopCatSugs');
  box.hidden = !shown.length;
  box.innerHTML = shown.map(c => `<button type="button" class="shop-chip" data-shop-cat="${esc(c)}">${esc(c)}</button>`).join('');
}
$('#sCat').addEventListener('input', renderShopCatSugs);
$('#shopCatSugs').addEventListener('click', e => { const b = e.target.closest('[data-shop-cat]'); if (!b) return; $('#sCat').value = b.dataset.shopCat; renderShopCatSugs(); $('#sCost').focus(); });
enhanceSelect($('#sList'));

function openShop(x){
  shopEdit = x?.id || null;
  $('#shopTitle').textContent = x ? 'Editar ítem' : 'Nuevo ítem';
  $('#sName').value = x?.name || ''; $('#sCat').value = x?.cat || ''; $('#sCost').value = x?.cost === 0 ? 0 : amountGrouped(x?.cost);
  $('#sLinks').value = (x?.links || []).join('\n'); $('#sNotes').value = x?.notes || ''; $('#sImg').value = x?.img || ''; $('#sDone').checked = !!x?.done; $('#sMore').open = !!(x?.links?.length || x?.img || x?.notes);
  $('#shopDelete').hidden = !x;
  const listId = x ? shopListOf(x).id : shopFilter || shopLists()[0].id;
  $('#sList').innerHTML = shopLists().map(l => `<option value="${esc(l.id)}"${l.id === listId ? ' selected' : ''}>${esc(l.name)}</option>`).join('');
  $('#sListField').hidden = shopLists().length < 2;
  // Con foto conocida, la cabecera se reserva desde el primer cuadro; previewShopPhoto la confirma o la quita.
  showShopHero(x && shopImg(x));
  renderShopCatSugs(); previewShopPhoto();
  // Al abrir un ítem no se enfoca un campo, así el teléfono no abre el teclado; al crear uno sí: lo primero es escribir el nombre.
  shopDialog.showModal(); (x ? shopDialog.querySelector('[data-close]') : $('#sName')).focus({preventScroll: true});
}

// Al pegar un link se prueba la foto y se muestra; si no carga, se dice qué link copiar. Sin foto propia se prueban los links del ítem,
// también los que no terminan en .jpg: el que resulte ser una foto se guarda como imagen.
const loadsPhoto = u => new Promise(done => { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onload = () => { shopBadImg.delete(u); done(true); }; i.onerror = () => done(false); i.src = u; });
let shopPhotoTry = 0, shopPhotoFound = '';
// Cabecera del ítem: la foto en su mayor tamaño (sin agrandarla más que su tamaño real) sobre un fondo con la misma foto desenfocada,
// que baja en degradado hasta el formulario. Si la versión grande no carga, queda la del link.
const shopHero = $('#shopHero'), shopHeroImg = $('#shopHeroImg'), shopHeroBg = shopHero.querySelector('.shop-hero-bg');
shopHeroImg.onload = () => shopHero.classList.add('loaded');
shopHeroBg.onload = () => shopHero.classList.add('bg-loaded'); // el fondo entra con su propio fundido, sin saltar del gris al color
shopHeroImg.onerror = () => { const u = shopHero.dataset.src; if (u && shopHeroImg.getAttribute('src') !== u) shopHeroImg.src = u; };
function showShopHero(u){
  shopHero.hidden = !u; shopDialog.classList.toggle('has-hero', !!u);
  if (!u){ delete shopHero.dataset.src; shopHero.classList.remove('loaded', 'bg-loaded'); shopHeroImg.removeAttribute('src'); shopHeroBg.removeAttribute('src'); return; }
  shopHeroImg.alt = $('#sName').value.trim() ? `Foto de ${$('#sName').value.trim()}` : 'Foto del ítem';
  if (shopHero.dataset.src === u) return;
  shopHero.dataset.src = u; shopHero.classList.remove('loaded', 'bg-loaded');
  shopHeroBg.src = shopSized(u, SHOP_THUMB_W); shopHeroImg.src = shopSized(u); // el fondo va desenfocado: le basta la miniatura
}
async function previewShopPhoto(){
  const turn = ++shopPhotoTry, own = $('#sImg').value.trim(), hint = $('#shopPhotoHint');
  const urls = (own ? [own] : $('#sLinks').value.split(/\s+/)).filter(shopUrl).map(shopPhotoUrl);
  shopPhotoFound = '';
  let found = '';
  for (const u of urls){ if (await loadsPhoto(u)){ found = u; break; } if (turn !== shopPhotoTry) return; }
  if (turn !== shopPhotoTry) return;
  shopPhotoFound = found;
  showShopHero(found);
  hint.textContent = found ? 'La foto de arriba es la que se verá en la lista.'
    : own && navigator.onLine ? 'Este link no carga como foto: puede ser el de la página o de una tienda que no permite usar sus fotos. Abre la foto, elige «Copiar dirección de imagen» y pega ese link.'
    : 'Si uno de tus links ya es una imagen, se usa ese.';
}
let shopPhotoTimer;
for (const id of ['#sImg', '#sLinks']) $(id).addEventListener('input', () => { clearTimeout(shopPhotoTimer); shopPhotoTimer = setTimeout(previewShopPhoto, 400); });

document.addEventListener('click', e => { if (e.target.closest('[data-empty="shop"]')) openShop(); });

function placeShopInd(previousRect){
  const on = $('#shopFilter .shop-seg [aria-pressed=true]'), ind = $('#shopFilter .shop-seg-ind');
  if (!on || !ind || !on.offsetWidth) return;
  moveIndicator(ind, {left: on.offsetLeft + 'px', width: on.offsetWidth + 'px'}, previousRect, 220);
  ind.parentElement.classList.add('ready');
  // Si las listas no caben, se desliza la fila (la pastilla en PC, toda la fila en el móvil): la elegida entra entera, sin mover la página.
  const bar = [on.parentElement, on.parentElement.parentElement].find(el => el.scrollWidth > el.clientWidth);
  if (!bar) return;
  const r = on.getBoundingClientRect(), b = bar.getBoundingClientRect(), pad = parseFloat(getComputedStyle(bar).scrollPaddingInlineStart) || 16;
  const dx = r.left < b.left + pad ? r.left - b.left - pad : r.right > b.right - pad ? r.right - b.right + pad : 0;
  if (dx) bar.scrollBy({left: dx, behavior: reduceMotion() ? 'auto' : 'smooth'});
}
// La pestaña puede dibujarse oculta (sin medidas) o cambiar de ancho: el indicador se recoloca sin animar.
new ResizeObserver(() => { const on = $('#shopFilter .shop-seg [aria-pressed=true]'), ind = $('#shopFilter .shop-seg-ind'); if (!on?.offsetWidth || !ind) return; Object.assign(ind.style, {left: on.offsetLeft + 'px', width: on.offsetWidth + 'px'}); ind.parentElement.classList.add('ready'); }).observe($('#shopBody'));
$('#btnNewShop').onclick = () => openShop();
$('#shopBody').addEventListener('change', e => {
  if (!e.target.matches('[data-shop-photos]')) return;
  shopPhotos = e.target.checked; $('#shopBody').dataset.photos = shopPhotos ? 'on' : 'off';
  try { localData.writeText(SHOP_PHOTOS_KEY, shopPhotos ? 'on' : 'off'); } catch(err) { /* Se aplica aunque no se pueda recordar. */ }
});
// Una foto que no carga prueba el siguiente link; si no queda ninguno, la fila lo avisa en lugar de ocultarlo. Sin conexión no se descarta.
$('#shopBody').addEventListener('error', e => {
  const el = e.target; if (!el.matches?.('img.shop-thumb')) return;
  // Si falla la miniatura de la tienda, primero se prueba la foto del link tal cual.
  if (el.dataset.src && el.getAttribute('src') !== el.dataset.src){ el.src = el.dataset.src; return; }
  if (navigator.onLine) shopBadImg.add(el.dataset.src || el.getAttribute('src'));
  const x = shopItems().find(i => i.id === el.closest('[data-shop]')?.dataset.shop), next = navigator.onLine && x && shopImg(x);
  if (next){ el.dataset.src = next; el.src = next; } else el.outerHTML = shopNoPhoto();
}, true);
addEventListener('online', () => { shopBadImg.clear(); if ($('#shopBody .shop-thumb')) renderShopping(); });

$('#shopBody').addEventListener('click', async e => {
  if (e.target.closest('[data-shop-order]')){ shopOrdering = !shopOrdering; renderShopping(); $('[data-shop-order]')?.focus({preventScroll: true}); return; }
  const f = e.target.closest('[data-shop-filter]');
  if (f){ if (shopFilter !== f.dataset.shopFilter){ shopFilter = f.dataset.shopFilter; renderShopping(); } return; }
  const lb = e.target.closest('[data-shop-list]');
  if (lb) return openShopList(lb.dataset.shopList === 'edit' ? shopLists().find(l => l.id === shopFilter) : null);
  // Toda la fila abre el ítem; la casilla, las flechas y los links hacen lo suyo.
  const b = e.target.closest('[data-shop-act]'), rowEl = e.target.closest('[data-shop]');
  if (!rowEl || !b && e.target.closest('a,button')) return;
  const items = shopItems(), id = rowEl.dataset.shop, act = b ? b.dataset.shopAct : 'edit', index = [...$('#shopLists').querySelectorAll('.shop-row')].indexOf(rowEl), i = items.findIndex(x => x.id === id), x = items[i];
  if (!x) return;
  if (act === 'edit') return openShop(x);
  // Subir y bajar cambian con la fila vecina a la vista: mismo grupo y, con un filtro, misma lista.
  let j = i;
  if (act !== 'done'){ const near = act === 'up' ? rowEl.previousElementSibling : rowEl.nextElementSibling; j = items.findIndex(y => y.id === near?.dataset.shop); if (j < 0) return; }
  if (!saveChange(() => { if (act === 'done') x.done = !x.done; else [items[i], items[j]] = [items[j], items[i]]; })) return;
  if (act === 'done'){
    playSound(x.done ? 'on' : 'off');
    // En el móvil la casilla se ve marcada y la fila se despide antes de cambiar de grupo.
    if (mobileLayout.matches){ rowEl.toggleAttribute('data-done', x.done); await exitRow(rowEl); }
  }
  renderShopping();
  const again = $(`[data-shop="${CSS.escape(id)}"] [data-shop-act="${act}"]`);
  (again?.disabled ? again.parentElement.querySelector(':not(:disabled)') : again)?.focus();
  // Comprado con la lista de comprados plegada: el foco pasa a la fila que ocupa su lugar.
  if (act === 'done'){ focusRowAt('#shopLists .shop-row', index, '.shop-check'); if (document.activeElement === document.body) $('#shopDone>summary')?.focus({preventScroll:true}); }
  // Lo comprado casi siempre es un gasto: se ofrece registrarlo con su costo y, si coincide, su categoría.
  if (act === 'done' && x.done && x.cost > 0) toast(L(`«${x.name}» comprado`, `“${x.name}” bought`), {timed:true, action:L(`Registrar ${fmt(x.cost)}`, `Add ${fmt(x.cost)}`), onAction:() => {
    const cat = x.cat && catsActive('expense').find(c => c.name.toLocaleLowerCase() === x.cat.toLocaleLowerCase());
    openTx(null, {type:'expense', amount:x.cost, desc:x.name, ...(cat && {catId:cat.id})});
  }});
});

$('#shopForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#sName').value.trim(), costText = $('#sCost').value.trim(), cost = parseAmount(costText), costIssue = amountError($('#sCost'), '');
  const links = $('#sLinks').value.split(/\s+/).filter(Boolean), bad = links.find(u => !shopUrl(u));
  if (!name) return fieldError($('#sName'), 'Ponle un nombre al ítem');
  if (costIssue) return fieldError($('#sCost'), costIssue);
  if (bad) return fieldError($('#sLinks'), `Revisa este link: ${bad}`);
  const img = shopPhotoUrl($('#sImg').value.trim()) || (!shopImgs({links}).length && links.map(shopPhotoUrl).includes(shopPhotoFound) ? shopPhotoFound : '');
  if (img && !shopUrl(img)) return fieldError($('#sImg'), 'La imagen debe ser un link que empiece con https://');
  const data = {listId:$('#sList').value || undefined, name, cat:$('#sCat').value.trim() || undefined, cost:costText ? cost : undefined, links, notes:$('#sNotes').value.trim() || undefined, img:img || undefined, done:$('#sDone').checked};
  const previous = shopEdit && shopItems().find(x => x.id === shopEdit);
  if (shopEdit && !previous) return toast('⚠️ El ítem ya no está disponible.');
  const savedId = previous?.id || uid();
  if (!saveChange(() => { ensureShopLists(); if (previous) Object.assign(previous, data); else shopItems().push({id:savedId, created:Date.now(), ...data}); }, shopDialog)) return;
  shopDialog.close(); renderShopping(); toast(previous ? 'Ítem actualizado' : 'Ítem agregado');
  if (!previous) playSound('add');
  const saved = $(`[data-shop="${CSS.escape(savedId)}"]`);
  if (saved?.getClientRects().length){ markSaved(saved); if (saved.getBoundingClientRect().bottom > innerHeight - 80) saved.scrollIntoView({block:'center', behavior:reduceMotion() ? 'instant' : 'smooth'}); }
});

$('#shopDelete').onclick = async () => {
  const x = shopItems().find(i => i.id === shopEdit); if (!x) return;
  if (!await ask({title:'¿Eliminar este ítem?', msg:`«${x.name}» se quitará de la lista.`})) return;
  const index = shopItems().indexOf(x);
  if (!saveChange(() => { state.shopping = shopItems().filter(i => i !== x); }, shopDialog)) return;
  shopDialog.close(); renderShopping();
  offerRestore('Ítem eliminado', 'Ítem restaurado', () => {
    if (shopItems().some(i => i.id === x.id)) return false;
    state.shopping = shopItems().toSpliced(index, 0, x);
  });
};

// Doce tonos apagados y, al final, «Más colores» con el selector de color de la app; un color propio queda como una muestra más.
function renderShopSwatches(color){
  const all = SHOP_COLORS.includes(color) ? SHOP_COLORS : [...SHOP_COLORS, color];
  $('#slColors').innerHTML = all.map((c, i) => `<label class="shop-swatch" style="--list:${c}"><input type="radio" name="slColor" value="${c}"${c === color ? ' checked' : ''} aria-label="${i < SHOP_COLORS.length ? 'Color ' + (i + 1) : 'Color propio ' + c}"><i aria-hidden="true"></i></label>`).join('')
    + `<button type="button" class="shop-swatch shop-swatch-more" data-shop-color-more aria-label="Más colores" title="Más colores">${ic('plus')}</button>`;
}
$('#slColors').addEventListener('click', e => {
  if (!e.target.closest('[data-shop-color-more]')) return;
  const current = $('#shopListForm').elements.slColor.value || SHOP_COLORS[0];
  openColor(current, hex => { const c = shopColor(normalizeColor(hex)); renderShopSwatches(c); setTimeout(() => $(`#slColors input[value="${c}"]`)?.focus()); }, {title:'Color de la lista', icon:'shopping-cart'});
});

function openShopList(l){
  shopListEdit = l?.id || null;
  $('#shopListTitle').textContent = l ? 'Editar lista' : 'Nueva lista';
  $('#slName').value = l?.name || '';
  const used = shopLists().map(x => x.color), color = l && shopColor(l.color) || SHOP_COLORS.find(c => !used.includes(c)) || SHOP_COLORS[0];
  renderShopSwatches(color);
  $('#shopListDelete').hidden = !l || shopLists().length < 2;
  shopListDialog.showModal(); $('#slName').focus();
}

$('#shopListForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#slName').value.trim(), color = $('#shopListForm').elements.slColor.value || SHOP_COLORS[0];
  if (!name) return fieldError($('#slName'), 'Ponle un nombre a la lista');
  if (shopLists().some(l => l.id !== shopListEdit && l.name.toLowerCase() === name.toLowerCase())) return fieldError($('#slName'), 'Ya tienes una lista con ese nombre');
  const id = shopListEdit || uid();
  if (!saveChange(() => { const ls = ensureShopLists(), l = ls.find(x => x.id === id); if (l) Object.assign(l, {name, color}); else ls.push({id, name, color}); }, shopListDialog)) return;
  shopListDialog.close(); shopFilter = id; renderShopping(); toast(shopListEdit ? 'Lista actualizada' : 'Lista creada');
});

$('#shopListDelete').onclick = async () => {
  const l = shopLists().find(x => x.id === shopListEdit); if (!l || shopLists().length < 2) return;
  const inside = shopItems().filter(x => shopListOf(x) === l).length;
  if (!await ask({title:'¿Eliminar esta lista?', msg: inside ? `«${l.name}» y sus ${inside === 1 ? 'un ítem' : inside + ' ítems'} se quitarán.` : `«${l.name}» se quitará.`})) return;
  const at = shopLists().findIndex(x => x.id === l.id), gone = shopItems().map((item, i) => [item, i]).filter(([item]) => shopListOf(item) === l);
  if (!saveChange(() => { const ls = ensureShopLists(), first = ls[0] === l; state.shopping = shopItems().filter(x => shopListOf(x) !== l); state.shopLists = ls.filter(x => x !== l);
    // Los ítems sin listId pertenecían a la primera lista; al borrarla quedan fuera, así que se les fija la nueva primera.
    if (!first) shopItems().forEach(x => { if (!x.listId) x.listId = ls[0].id; }); }, shopListDialog)) return;
  shopListDialog.close(); shopFilter = ''; renderShopping();
  offerRestore('Lista eliminada', 'Lista restaurada', () => {
    if (shopLists().some(x => x.id === l.id)) return false;
    state.shopLists = ensureShopLists().toSpliced(at, 0, l);
    const items = [...shopItems()];
    for (const [item, i] of gone) if (!items.some(x => x.id === item.id)) items.splice(i, 0, item);
    state.shopping = items;
  });
};

// Autocomprobación del total (dinero): corre una vez al cargar, sin tocar datos.
console.assert(shopPhotoUrl('https://www.google.com/imgres?imgurl=https%3A%2F%2Fa.example%2Ff.jpg&x=1') === 'https://a.example/f.jpg' && shopPhotoUrl('https://drive.google.com/file/d/AbC-1/view') === 'https://drive.google.com/thumbnail?id=AbC-1&sz=w400' && shopImgs({links:['https://a.example/f.jpg_960x960', 'https://a.example/i?url=%2Ff.png&w=6', 'https://a.example/producto']}).length === 2, 'shopPhotoUrl');
console.assert(shopImg({links:['https://a.example/p', 'https://a.example/f.webp?w=2']}) === 'https://a.example/f.webp?w=2' && !shopImg({links:['javascript:alert(1).png']}), 'shopImg');
console.assert(JSON.stringify(shopTotals([{cost:10.5}, {cost:'4.5', done:true}, {}])) === '{"total":15,"bought":4.5,"left":10.5}', 'shopTotals');
