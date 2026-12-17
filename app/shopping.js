// Presupuesto: shopping.js — Lista de compras para planificar compras (por ejemplo, renovar el setup).
// shortcut: la lista vive solo en este dispositivo (no va en snapshot() ni en Supabase); para sincronizarla hay que sumarla a sync.js, state.js y valid_data.
const shopItems = () => state.shopping ||= [];
const shopTotals = items => items.reduce((t, x) => { const c = Number(x.cost) || 0; t.total += c; t[x.done ? 'bought' : 'left'] += c; return t; }, {total:0, bought:0, left:0});
const shopUrl = u => { try { return /^https?:$/.test(new URL(u).protocol); } catch(e) { return false; } };
const shopHost = u => new URL(u).hostname.replace(/^www\./, '');
const shopDialog = $('#shopDialog'); let shopEdit = null;

function renderShopping(){
  const items = shopItems(), t = shopTotals(items), body = $('#shopBody');
  if (!items.length){ body.innerHTML = `<div class="card shop-list">${emptyBox('shopping-cart', 'Anota lo que piensas comprar: monitor, teclado, parlantes…', 'shop', 'Nuevo ítem')}</div>`; return; }
  const row = (x, k, list) => {
    const links = (x.links || []).filter(shopUrl), meta = [x.cat, x.notes].filter(Boolean).map(esc).join(' · ');
    return `<div class="shop-row" data-shop="${esc(x.id)}"${x.done ? ' data-done' : ''}>
      <button type="button" class="shop-check" data-shop-act="done" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Desmarcar' : 'Marcar'} ${esc(x.name)} como comprado">${ic('check')}</button>
      <button type="button" class="shop-copy" data-shop-act="edit" title="Editar ítem"><b>${esc(x.name)}</b>${meta ? `<small>${meta}</small>` : ''}</button>
      <span class="shop-move"><button type="button" class="iconbtn" data-shop-act="up" aria-label="Subir ${esc(x.name)}"${k ? '' : ' disabled'}>${ic('arrow-up')}</button><button type="button" class="iconbtn" data-shop-act="down" aria-label="Bajar ${esc(x.name)}"${k < list.length - 1 ? '' : ' disabled'}>${ic('arrow-down')}</button></span>
      <span class="shop-amt">${Number(x.cost) > 0 ? fmt(x.cost) : '—'}</span>
      ${links.length ? `<span class="shop-links">${links.map(u => `<a class="chip" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('link')}${esc(shopHost(u))}</a>`).join('')}</span>` : ''}
    </div>`;
  };
  const pending = items.filter(x => !x.done), done = items.filter(x => x.done), wasOpen = $('#shopDone')?.open;
  // El resumen se conserva entre dibujos para que sus importes cambien con countUp en lugar de reaparecer.
  let sum = body.querySelector('#shopSummary');
  if (!sum){
    body.innerHTML = `<section class="shop-summary" id="shopSummary" aria-labelledby="shopSumLabel">
      <div class="shop-sum-head"><span class="shop-sum-label" id="shopSumLabel">Total estimado</span><b class="shop-sum-total" data-sum="total"></b></div>
      <dl class="shop-sum-stats"><div><dt>Por comprar</dt><dd data-sum="left"></dd></div><div><dt>Comprado</dt><dd data-sum="bought"></dd></div></dl>
      <div class="shop-sum-bar" role="meter" aria-labelledby="shopSumNote" aria-valuemin="0"><i></i></div>
      <p class="shop-sum-note" id="shopSumNote"></p>
    </section><div id="shopLists"></div>`;
    sum = body.querySelector('#shopSummary');
  }
  const pct = t.total > 0 ? Math.round(t.bought / t.total * 100) : 0, noCost = items.filter(x => !(Number(x.cost) > 0)).length;
  for (const k of ['total', 'left', 'bought']) countUp(sum.querySelector(`[data-sum="${k}"]`), t[k]);
  const bar = sum.querySelector('.shop-sum-bar');
  bar.setAttribute('aria-valuemax', 100); bar.setAttribute('aria-valuenow', pct); bar.style.setProperty('--p', pct / 100);
  sum.querySelector('.shop-sum-note').textContent = `${done.length} de ${items.length} comprados · ${pct}% del total` + (noCost ? ` · ${noCost} sin costo` : '');
  body.querySelector('#shopLists').innerHTML = `<section class="shop-list" aria-labelledby="shopPendingTitle"><h2 class="section-title" id="shopPendingTitle">Por comprar · ${pending.length}</h2>${pending.map(row).join('') || '<p class="small muted">Ya compraste todo lo de la lista.</p>'}</section>
    ${done.length ? `<details class="shop-list shop-done" id="shopDone"${wasOpen ? ' open' : ''}><summary class="section-title">Comprados · ${done.length}${ic('chevron-down')}</summary><div>${done.map(row).join('')}</div></details>` : ''}`;
}

function openShop(x){
  shopEdit = x?.id || null;
  $('#shopTitle').textContent = x ? 'Editar ítem' : 'Nuevo ítem';
  $('#sName').value = x?.name || ''; $('#sCat').value = x?.cat || ''; $('#sCost').value = x?.cost ?? '';
  $('#sLinks').value = (x?.links || []).join('\n'); $('#sNotes').value = x?.notes || ''; $('#sDone').checked = !!x?.done;
  $('#shopDelete').hidden = !x;
  $('#shopCats').innerHTML = [...new Set(shopItems().map(i => i.cat).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join('');
  shopDialog.showModal(); $('#sName').focus();
}

document.addEventListener('click', e => { if (e.target.closest('[data-empty="shop"]')) openShop(); });

$('#shopBody').addEventListener('click', e => {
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
  const data = {name, cat:$('#sCat').value.trim() || undefined, cost:costText ? cost : undefined, links, notes:$('#sNotes').value.trim() || undefined, done:$('#sDone').checked};
  const previous = shopEdit && shopItems().find(x => x.id === shopEdit);
  if (shopEdit && !previous) return toast('⚠️ El ítem ya no está disponible.');
  const savedId = previous?.id || uid();
  if (!saveChange(() => { if (previous) Object.assign(previous, data); else shopItems().push({id:savedId, created:Date.now(), ...data}); }, shopDialog)) return;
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

// Autocomprobación del total (dinero): corre una vez al cargar, sin tocar datos.
console.assert(JSON.stringify(shopTotals([{cost:10.5}, {cost:'4.5', done:true}, {}])) === '{"total":15,"bought":4.5,"left":10.5}', 'shopTotals');
