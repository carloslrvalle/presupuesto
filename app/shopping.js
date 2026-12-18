// Presupuesto: shopping.js — Lista de compras para planificar compras (por ejemplo, renovar el setup).
// Desde 1.10.261 la lista viaja con la cuenta: snapshot() y applyRemote() en sync.js, y SyncCore la combina por registro.
const shopItems = () => state.shopping ||= [];
const shopTotals = items => items.reduce((t, x) => { const c = Number(x.cost) || 0; t.total += c; t[x.done ? 'bought' : 'left'] += c; return t; }, {total:0, bought:0, left:0});
const shopUrl = u => { try { return /^https?:$/.test(new URL(u).protocol); } catch(e) { return false; } };
// La foto del ítem: el link de imagen que escribas o, si no hay, el primer link que ya sea una imagen.
const shopBadImg = new Set(); // links de imagen que no cargaron en esta sesión: no se vuelven a pedir en cada dibujo
const shopImg = x => [x.img, ...(x.links || [])].find(u => u && !shopBadImg.has(u) && shopUrl(u) && (u === x.img || /\.(jpe?g|png|webp|gif|avif)([?#]|$)/i.test(new URL(u).pathname)));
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
  const prevInd = $('#shopFilter .shop-seg-ind')?.getBoundingClientRect();
  $('#shopFilter').innerHTML = '<div class="shop-seg"><span class="shop-seg-ind" aria-hidden="true"></span>' + chip('', 'Todas') + lists.map(l => chip(l.id, l.name, shopColor(l.color))).join('') + '</div>'
    + (active ? `<button type="button" class="iconbtn" data-shop-list="edit" aria-label="Editar la lista ${esc(active.name)}" title="Editar lista">${ic('pencil')}</button>` : '')
    + `<button type="button" class="shop-chip shop-chip-new" data-shop-list="new">${ic('plus')}Nueva lista</button>`;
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
      <button type="button" class="shop-copy" data-shop-act="edit" title="Editar ítem">${img ? `<img class="shop-thumb" src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}<span class="shop-copy-text"><b>${esc(x.name)}</b>${meta || tag ? `<small>${tag}${tag && meta ? ' · ' : ''}${meta}</small>` : ''}</span></button>
      <span class="shop-move"><button type="button" class="iconbtn" data-shop-act="up" aria-label="Subir ${esc(x.name)}"${k ? '' : ' disabled'}>${ic('arrow-up')}</button><button type="button" class="iconbtn" data-shop-act="down" aria-label="Bajar ${esc(x.name)}"${k < list.length - 1 ? '' : ' disabled'}>${ic('arrow-down')}</button></span>
      <span class="shop-amt">${Number(x.cost) > 0 ? fmt(x.cost) : '—'}</span>
      ${links.length ? `<span class="shop-links">${links.map(u => `<a class="chip" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('link')}${esc(shopHost(u))}</a>`).join('')}</span>` : ''}
    </div>`;
  };
  const pending = items.filter(x => !x.done), done = items.filter(x => x.done), wasOpen = $('#shopDone')?.open;
  // El resumen se conserva entre dibujos para que sus importes cambien con countUp en lugar de reaparecer.
  let sum = main.querySelector('#shopSummary');
  if (!sum){
    main.innerHTML = `<section class="shop-summary" id="shopSummary" aria-labelledby="shopSumLabel">
      <div class="shop-sum-head"><span class="shop-sum-label" id="shopSumLabel"></span><b class="shop-sum-total" data-sum="total"></b></div>
      <dl class="shop-sum-stats"><div><dt>Por comprar</dt><dd data-sum="left"></dd></div><div><dt>Comprado</dt><dd data-sum="bought"></dd></div></dl>
      <div class="shop-sum-bar" role="meter" aria-labelledby="shopSumNote" aria-valuemin="0"><i></i></div>
      <p class="shop-sum-note" id="shopSumNote"></p>
    </section><div id="shopLists"></div>`;
    sum = main.querySelector('#shopSummary');
  }
  const pct = t.total > 0 ? Math.round(t.bought / t.total * 100) : 0, noCost = items.filter(x => !(Number(x.cost) > 0)).length;
  sum.querySelector('#shopSumLabel').textContent = active ? `Total estimado · ${active.name}` : 'Total estimado';
  for (const k of ['total', 'left', 'bought']) countUp(sum.querySelector(`[data-sum="${k}"]`), t[k]);
  const bar = sum.querySelector('.shop-sum-bar');
  bar.setAttribute('aria-valuemax', 100); bar.setAttribute('aria-valuenow', pct); bar.style.setProperty('--p', pct / 100);
  sum.querySelector('.shop-sum-note').textContent = `${done.length} de ${items.length} comprados · ${pct}% del total` + (noCost ? ` · ${noCost} sin costo` : '');
  main.querySelector('#shopLists').innerHTML = `<section class="shop-list" aria-labelledby="shopPendingTitle"><div class="shop-list-head"><h2 class="section-title" id="shopPendingTitle">Por comprar · ${pending.length}</h2>${items.some(shopImg) ? `<label class="check shop-photos"><input type="checkbox" data-shop-photos${shopPhotos ? ' checked' : ''}> <span>Fotos</span></label>` : ''}${items.length > 1 ? `<button type="button" class="chip shop-order" data-shop-order aria-pressed="${shopOrdering}">${shopOrdering ? 'Listo' : 'Ordenar'}</button>` : ''}</div>${pending.map(row).join('') || '<p class="small muted">Ya compraste todo lo de la lista.</p>'}</section>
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
  $('#sName').value = x?.name || ''; $('#sCat').value = x?.cat || ''; $('#sCost').value = x?.cost === 0 ? 0 : amountField(x?.cost);
  $('#sLinks').value = (x?.links || []).join('\n'); $('#sNotes').value = x?.notes || ''; $('#sImg').value = x?.img || ''; $('#sDone').checked = !!x?.done; $('#sMore').open = !!(x?.links?.length || x?.img || x?.notes);
  $('#shopDelete').hidden = !x;
  const listId = x ? shopListOf(x).id : shopFilter || shopLists()[0].id;
  $('#sList').innerHTML = shopLists().map(l => `<option value="${esc(l.id)}"${l.id === listId ? ' selected' : ''}>${esc(l.name)}</option>`).join('');
  $('#sListField').hidden = shopLists().length < 2;
  renderShopCatSugs();
  shopDialog.showModal(); $('#sName').focus();
}

document.addEventListener('click', e => { if (e.target.closest('[data-empty="shop"]')) openShop(); });

// Una imagen que no carga (link roto o sitio que la bloquea) se quita y la fila queda como sin foto.
function placeShopInd(previousRect){
  const on = $('#shopFilter .shop-seg [aria-pressed=true]'), ind = $('#shopFilter .shop-seg-ind');
  if (!on || !ind || !on.offsetWidth) return;
  moveIndicator(ind, {left: on.offsetLeft + 'px', width: on.offsetWidth + 'px'}, previousRect, 220);
  ind.parentElement.classList.add('ready');
  // En el teléfono la barra se desliza de lado: la lista elegida entra entera a la vista, sin mover la página.
  const bar = $('#shopFilter'), r = on.getBoundingClientRect(), b = bar.getBoundingClientRect(), pad = 16;
  const dx = r.left < b.left + pad ? r.left - b.left - pad : r.right > b.right - pad ? r.right - b.right + pad : 0;
  if (dx) bar.scrollBy({left: dx, behavior: reduceMotion() ? 'auto' : 'smooth'});
}
// La pestaña puede dibujarse oculta (sin medidas) o cambiar de ancho: el indicador se recoloca sin animar.
new ResizeObserver(() => { const on = $('#shopFilter .shop-seg [aria-pressed=true]'), ind = $('#shopFilter .shop-seg-ind'); if (!on?.offsetWidth || !ind) return; Object.assign(ind.style, {left: on.offsetLeft + 'px', width: on.offsetWidth + 'px'}); ind.parentElement.classList.add('ready'); }).observe($('#shopBody'));
$('#shopBody').addEventListener('change', e => {
  if (!e.target.matches('[data-shop-photos]')) return;
  shopPhotos = e.target.checked; $('#shopBody').dataset.photos = shopPhotos ? 'on' : 'off';
  try { localData.writeText(SHOP_PHOTOS_KEY, shopPhotos ? 'on' : 'off'); } catch(err) { /* Se aplica aunque no se pueda recordar. */ }
});
$('#shopBody').addEventListener('error', e => { if (e.target.matches?.('.shop-thumb')){ shopBadImg.add(e.target.getAttribute('src')); e.target.remove(); } }, true);

$('#shopBody').addEventListener('click', e => {
  if (e.target.closest('[data-shop-order]')){ shopOrdering = !shopOrdering; renderShopping(); $('[data-shop-order]')?.focus({preventScroll: true}); return; }
  const f = e.target.closest('[data-shop-filter]');
  if (f){ shopFilter = f.dataset.shopFilter; renderShopping(); $(`[data-shop-filter="${CSS.escape(shopFilter)}"]`)?.focus({preventScroll: true}); return; }
  const lb = e.target.closest('[data-shop-list]');
  if (lb) return openShopList(lb.dataset.shopList === 'edit' ? shopLists().find(l => l.id === shopFilter) : null);
  // Toda la fila abre el ítem; la casilla, las flechas y los links hacen lo suyo.
  const b = e.target.closest('[data-shop-act]'), rowEl = e.target.closest('[data-shop]');
  if (!rowEl || !b && e.target.closest('a,button')) return;
  const items = shopItems(), id = rowEl.dataset.shop, act = b ? b.dataset.shopAct : 'edit', i = items.findIndex(x => x.id === id), x = items[i];
  if (!x) return;
  if (act === 'edit') return openShop(x);
  // Subir y bajar saltan a la fila vecina del mismo grupo (por comprar o comprados).
  let j = i;
  if (act !== 'done'){ const step = act === 'up' ? -1 : 1; do j += step; while (items[j] && !!items[j].done !== !!x.done); if (!items[j]) return; }
  if (!saveChange(() => { if (act === 'done') x.done = !x.done; else [items[i], items[j]] = [items[j], items[i]]; })) return;
  if (act === 'done') playSound(x.done ? 'on' : 'off');
  renderShopping();
  const again = $(`[data-shop="${CSS.escape(id)}"] [data-shop-act="${act}"]`);
  (again?.disabled ? again.parentElement.querySelector(':not(:disabled)') : again)?.focus();
});

$('#shopForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#sName').value.trim(), costText = $('#sCost').value, cost = Math.round(parseFloat(costText) * 100) / 100;
  const links = $('#sLinks').value.split(/\s+/).filter(Boolean), bad = links.find(u => !shopUrl(u));
  if (!name) return toast('Ponle un nombre al ítem');
  if (costText && !(cost >= 0)) return toast('Ingresa un costo válido');
  if (bad) return toast(`Revisa este link: ${bad}`);
  const img = $('#sImg').value.trim();
  if (img && !shopUrl(img)) return toast('La imagen debe ser un link que empiece con https://');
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
  if (!saveChange(() => { state.shopping = shopItems().filter(i => i !== x); }, shopDialog)) return;
  shopDialog.close(); renderShopping(); toast('Ítem eliminado');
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
  if (!name) return toast('Ponle un nombre a la lista');
  if (shopLists().some(l => l.id !== shopListEdit && l.name.toLowerCase() === name.toLowerCase())) return toast('Ya tienes una lista con ese nombre');
  const id = shopListEdit || uid();
  if (!saveChange(() => { const ls = ensureShopLists(), l = ls.find(x => x.id === id); if (l) Object.assign(l, {name, color}); else ls.push({id, name, color}); }, shopListDialog)) return;
  shopListDialog.close(); shopFilter = id; renderShopping(); toast(shopListEdit ? 'Lista actualizada' : 'Lista creada');
});

$('#shopListDelete').onclick = async () => {
  const l = shopLists().find(x => x.id === shopListEdit); if (!l || shopLists().length < 2) return;
  const inside = shopItems().filter(x => shopListOf(x) === l).length;
  if (!await ask({title:'¿Eliminar esta lista?', msg: inside ? `«${l.name}» y sus ${inside === 1 ? 'un ítem' : inside + ' ítems'} se quitarán. No se puede deshacer.` : `«${l.name}» se quitará.`})) return;
  if (!saveChange(() => { const ls = ensureShopLists(), first = ls[0] === l; state.shopping = shopItems().filter(x => shopListOf(x) !== l); state.shopLists = ls.filter(x => x !== l);
    // Los ítems sin listId pertenecían a la primera lista; al borrarla quedan fuera, así que se les fija la nueva primera.
    if (!first) shopItems().forEach(x => { if (!x.listId) x.listId = ls[0].id; }); }, shopListDialog)) return;
  shopListDialog.close(); shopFilter = ''; renderShopping(); toast('Lista eliminada');
};

// Autocomprobación del total (dinero): corre una vez al cargar, sin tocar datos.
console.assert(shopImg({links:['https://a.example/p', 'https://a.example/f.webp?w=2']}) === 'https://a.example/f.webp?w=2' && !shopImg({links:['javascript:alert(1).png']}), 'shopImg');
console.assert(JSON.stringify(shopTotals([{cost:10.5}, {cost:'4.5', done:true}, {}])) === '{"total":15,"bought":4.5,"left":10.5}', 'shopTotals');
