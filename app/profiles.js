// Presupuesto: profiles.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Usuarios: cambiar de perfil, editarlos y vista «Ambos» ---------- */
function avatarHTML(pr){ return /^data:image\//.test(pr.photo || '') ? `<img src="${esc(pr.photo)}" alt="">` : iconHTML(pr.icon || 'svg:user', pr.color); }
function avatarBox(pr, cls = ''){ return `<span class="prof-av ${cls}" style="background:${pr.photo ? 'transparent' : soft(pr.color)}">${avatarHTML(pr)}</span>`; }
function renderProfileUI(){
  const chip = $('#profChip'); if (!chip) return;
  document.body.classList.toggle('no-partner', !hasPartner());
  if (bothMode){ $('#profAv').className = 'prof-av both'; $('#profAv').style.background = ''; $('#profAv').innerHTML = ic('users'); $('#profNm').textContent = 'Ambos'; }
  else { const pr = profOf(activeProfile); $('#profAv').className = 'prof-av'; $('#profAv').style.background = pr.photo ? 'transparent' : soft(pr.color); $('#profAv').innerHTML = avatarHTML(pr); $('#profNm').textContent = pr.name; }
  $('#profNm').title = $('#profNm').textContent;
  $('#profCv').innerHTML = ic('chevron-down'); chip.title = 'Usuario: ' + (bothMode ? 'Ambos' : profOf(activeProfile).name) + ' · cambiar';
  chip.setAttribute('aria-label','Cambiar de usuario. Actual: '+(bothMode?'Ambos':profOf(activeProfile).name));
  const pr = profOf(activeProfile);
  mobileProfileTrigger.innerHTML = avatarBox(pr);
  mobileProfileTrigger.setAttribute('aria-label', 'Cambiar de usuario. Actual: ' + pr.name);
  if (typeof updateDesktopNavigation === 'function') updateDesktopNavigation();
  if ($('#tab-settings').classList.contains('active')) renderProfEdit();
}
const profMenu = document.createElement('div'); profMenu.className = 'prof-menu'; profMenu.hidden = true; profMenu.id = 'profileMenu'; profMenu.setAttribute('role', 'menu'); profMenu.setAttribute('aria-label', 'Cambiar de usuario'); document.body.appendChild(profMenu);
function renderProfMenu(){
  const on = id => !bothMode && id === activeProfile;
  profMenu.innerHTML = '<div class="prof-menu-heading" aria-hidden="true">Usuarios</div>'
    + profiles.list.filter(pr => !account || pr.id === 'p1').map(pr => `<button type="button" role="menuitemradio" aria-checked="${on(pr.id)}" tabindex="-1" data-prof="${esc(pr.id)}" class="${on(pr.id) ? 'on' : ''}">${avatarBox(pr)}<span class="prof-menu-copy"><span class="prof-menu-name">${esc(pr.name)}</span></span>${on(pr.id) ? ic('check') : ''}</button>`).join('')
    + (hasPartner() ? `<button type="button" role="menuitemradio" aria-checked="${bothMode}" tabindex="-1" data-prof="both" class="${bothMode ? 'on' : ''}"><span class="prof-av both">${ic('users')}</span><span class="prof-menu-copy"><span class="prof-menu-name">Ambos</span><small>Solo lectura</small></span>${bothMode ? ic('check') : ''}</button>` : '') + '<hr role="separator">'
    + `<button type="button" role="menuitem" tabindex="-1" data-prof="edit"><span class="prof-av plain">${ic('pencil')}</span><span class="prof-menu-copy"><span class="prof-menu-name">${account ? 'Perfil y círculo' : 'Editar usuarios'}</span></span></button>`;
}
const profileTrigger = $('#profChip');
const mobileProfileTrigger = $('#mobileHomeProfile');
let profileMenuAnchor = profileTrigger;
let profilePositionFrame=0;
function closeProfMenu(restoreFocus = false){
  cancelAnimationFrame(profilePositionFrame);profilePositionFrame=0;
  profMenu.hidden = true;
  profMenu.inert = true;
  profileMenuAnchor.setAttribute('aria-expanded', 'false');
  if (restoreFocus) profileMenuAnchor.focus({preventScroll:true});
}
function openProfMenu(last = false, anchor = profileTrigger){
  if (!profMenu.hidden && profileMenuAnchor !== anchor) closeProfMenu();
  profileMenuAnchor = anchor;
  renderProfMenu();
  profMenu.hidden = false;
  profMenu.inert = false;
  profMenu.scrollTop=0;
  positionProfMenu();
  anchor.setAttribute('aria-expanded', 'true');
  const items = profMenu.querySelectorAll('button');
  items[last ? items.length - 1 : 0]?.focus({preventScroll:true});
}
function positionProfMenu(){
  if(profMenu.hidden)return;
  const zoom=Number(getComputedStyle(document.documentElement).zoom)||1,r=profileMenuAnchor.getBoundingClientRect(),scrollTop=profMenu.scrollTop;
  profMenu.style.width=Math.max(0,Math.min(288,(innerWidth-16)/zoom))+'px';
  profMenu.style.maxHeight='none';
  const w=profMenu.offsetWidth*zoom,h=profMenu.offsetHeight*zoom;
  const below=Math.max(0,innerHeight-r.bottom-16),above=Math.max(0,r.top-16),openAbove=h>below&&above>below;
  const available=openAbove?above:below;
  profMenu.style.maxHeight=available/zoom+'px';
  const height=Math.min(h,available),targetLeft=profileMenuAnchor===mobileProfileTrigger||profileMenuAnchor.closest('#desktopSidebar')?r.left:r.right-w;
  const left=Math.max(8,Math.min(innerWidth-w-8,targetLeft));
  const top=Math.max(8,Math.min(innerHeight-height-8,openAbove?r.top-height-8:r.bottom+8));
  profMenu.style.left=left/zoom+'px';profMenu.style.top=top/zoom+'px';
  profMenu.style.transformOrigin=Math.max(0,Math.min(w,r.left+r.width/2-left))/zoom+'px '+(openAbove?'bottom':'top');
  profMenu.scrollTop=scrollTop;
}
document.addEventListener('scroll',event=>{
  if(profMenu.hidden||profMenu.contains(event.target)||profilePositionFrame)return;
  profilePositionFrame=requestAnimationFrame(()=>{profilePositionFrame=0;positionProfMenu();});
},{capture:true,passive:true});
for (const trigger of [profileTrigger, mobileProfileTrigger]){
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-controls', profMenu.id);
  trigger.setAttribute('aria-expanded', 'false');
  trigger.onclick = e => {
    e.stopPropagation();
    if (profMenu.hidden || profileMenuAnchor !== trigger) openProfMenu(false, trigger);
    else closeProfMenu(true);
  };
  trigger.addEventListener('keydown', e => {
    if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    openProfMenu(e.key === 'ArrowUp', trigger);
  });
}
document.addEventListener('click', e => { if (!profMenu.hidden && !profMenu.contains(e.target)) closeProfMenu(); });
profMenu.addEventListener('keydown', e => {
  if (e.key === 'Tab'){ closeProfMenu(true); return; }
  if (e.key === 'Escape'){ e.preventDefault(); closeProfMenu(true); return; }
  if (!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
  e.preventDefault();
  const items = [...profMenu.querySelectorAll('button')], current = items.indexOf(document.activeElement);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
});
window.addEventListener('resize', () => { if (!profMenu.hidden) closeProfMenu(true); });
profMenu.addEventListener('click', e => {
  const b = e.target.closest('[data-prof]'); if (!b) return; closeProfMenu(true);
  const id = b.dataset.prof;
  if (id === 'edit'){ showTab('settings'); openSettingsSection('users', true); return; }
  switchProfile(id);
});
function loadProfileState(){
  localRecovery=null;state = readState();
  if (!state.categories || !state.categories.length) state.categories = seed().categories;
  state.settings = state.settings || {methods:[]}; state.recurring = state.recurring || []; state.goals = state.goals || [];
  normalizeCategoryData(state);
  if (!state.updatedAt) saveLocal();
  _txIdx = null; _snapRec = snapState();
  if(localRecovery)setTimeout(showLocalRecovery,0);
}
let switching = false;
async function switchProfile(id){
  if (switching) return;
  if (id === 'both'){ if (!bothMode && hasPartner()) enterBoth(); return; }
  if (bothMode && id === activeProfile){ bothMode = false; document.body.classList.remove('both-on'); renderProfileUI(); showTab('dashboard'); renderAll(); return; }
  // Con sesión solo se editan los datos propios.
  if (account || id === activeProfile) return;
  switching = true;
  try {
    if (document.querySelector('dialog[open]')) return;
    if(!saveLocal())return;saveSync();
    const wasCycle = cycleView();
    const calendarMonth = wasCycle ? cycleCalendarMonths[activeProfile] || thisMonth() : currentMonth;
    if (wasCycle) cycleSelectedMonths[activeProfile] = currentMonth;
    activeProfile = id; try { localData.writeText(ACT_KEY, id); } catch(e){}
    const bp = (sync.byProf || {})[id] || {}; sync.rev = Number(bp.rev) || 0; sync.pending = !!bp.pending; sync.lastSync = bp.lastSync || 0;
    loadProfileState(); _doneSet = null; _oth = null; otherAt = 0;
    $('#settingsMethods').resetEditor();
    if (selMode) setSelMode(false);
    cycleCalendarMonths[id] = calendarMonth;
    currentMonth = cycleView() ? cycleSelectedMonths[id] || cycleMonthForDate() : calendarMonth;
    monthInput.value = currentMonth;
    if (bothMode){ bothMode = false; document.body.classList.remove('both-on'); }
    document.querySelectorAll('number-flow').forEach(flow => flow.remove()); // las cifras de otro perfil no giran hacia las nuevas
    renderProfileUI(); if (activeTab() === 'both') showTab('dashboard'); renderAll(); updateSyncInfo();
    setBadge();
    toast(`Ahora ves: ${profOf(id).name}`, {icon:'user'});
  } finally { switching = false; }
}
// Edición de usuarios en Ajustes
let photoFor = null;
function renderProfEdit(){
  renderSettingsHome();
  const box = $('#profEdit'); if (!box) return;
  renderCircle();
  box.innerHTML = profiles.list.filter(pr => !account || pr.id === 'p1').map(pr => `<div class="pe-row" data-pid="${esc(pr.id)}">
    <button type="button" class="prof-av lg" data-pe="icon" title="Cambiar ícono" style="background:${pr.photo ? 'transparent' : soft(pr.color)}">${avatarHTML(pr)}</button>
    <input type="text" class="pe-name" data-pe="name" maxlength="40" value="${esc(pr.name)}" aria-label="Nombre del usuario">
    <button type="button" class="btn sm" data-pe="photo" title="${pr.photo ? 'Cambiar foto' : 'Usar una foto'}">${ic('camera')}<span class="hide-m">${pr.photo ? 'Cambiar foto' : 'Foto'}</span></button>
    ${pr.photo ? `<button type="button" class="btn sm ghost" data-pe="nophoto" title="Quitar foto y usar ícono">${ic('x')}</button>` : ''}
    ${!account && !bothMode && pr.id === activeProfile ? '<span class="pe-cur">En uso</span>' : ''}</div>`).join('');
}
function commitProfiles(){ if (account) profiles.pending = true; saveProfiles(true); renderProfileUI(); renderProfEdit(); pushProfile(); }
// Envía el perfil propio. Si falla, queda pendiente para la siguiente sincronización.
async function pushProfile(){
  if (!syncOn() || !profiles.pending) return;
  const {name, icon = '', color = '', photo = ''} = profOf('p1'), stamp = profiles.u;
  let error = null;
  try { await rpc('save_profile', {profile:{name, icon, color, photo}}); }
  catch(err){ if (err.code !== 'INVALID') return; error = err; }
  if (profiles.u === stamp){ profiles.pending = false; saveProfiles(); }
  if (error) toast('⚠️ No se pudo guardar tu perfil en la nube: ' + error.message.replace(/\.?$/, '.') + ' Corrige el nombre o la foto en Ajustes → Perfil y círculo y vuelve a guardar.');
}
/* ---------- Círculo ---------- */
// Adopta el círculo que informa el servidor. Si la otra persona ya no está, borra su copia de este dispositivo.
function applyCircle({me, circle, people}){
  if (me !== account || !Array.isArray(people) || localTabChanged) return;
  const before = JSON.stringify(profiles), previous = readProfiles(), fallback = PROF_DEFAULT().list;
  const mine = people.find(x => x.id === account)?.profile, other = people.find(x => x.id !== account);
  const toLocal = (profile, base) => ({id:base.id, name:profile?.name || base.name, icon:profile?.icon || base.icon, color:profile?.color || base.color, photo:profile?.photo || ''});
  const next = {...previous, circle:circle || null, partner:other?.id || null,
    list:[previous.pending || !mine ? previous.list.find(x => x.id === 'p1') : toLocal(mine, fallback[0]), toLocal(other?.profile, fallback[1])]};
  try { validateProfilesData(next); } catch(e){ return; }
  if (next.partner !== (previous.partner || null)){ localData.remove(storeKey('p2')); otherAt = 0; circleInvite = null; $('#circleStatus').textContent = ''; }
  profiles = next;
  if (JSON.stringify(next) === before) return;
  saveProfiles(); _oth = null; dirty.add('goals'); dirty.add('both');
  if (bothMode && !hasPartner()) switchProfile(activeProfile);
  renderProfileUI(); renderSettingsHome();
  if (activeTab() === 'goals') renderView('goals'); else if (bothMode) renderBoth();
}
let circleInvite = null;
function renderCircle(){
  const box = $('#circleBox'); box.hidden = !account; if (!account) return;
  const {circle, partner} = profiles, name = profOf('p2').name, key = JSON.stringify([circle, partner, name, circleInvite]);
  // Solo se redibuja si cambió, para no borrar lo que se está escribiendo.
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const form = (action, field, label, button, extra) => `<form class="conn-row" data-circle="${action}"><input type="text" name="${field}" aria-label="${label}" placeholder="${label}" required autocomplete="off" ${extra}><button type="submit" class="btn">${button}</button></form>`;
  $('#circleBody').innerHTML = !circle
    ? `<div class="conn-h">${ic('users')}<span>Círculo</span></div>
      <p class="small muted">Comparte «Ambos» y las metas con otra persona. Cada quien verá <b>todos los datos</b> del otro, incluidos sus movimientos, pero no podrá cambiarlos.</p>
      ${form('create_circle', 'name', 'Nombre del círculo', 'Crear', 'maxlength="40"')}${form('join_circle', 'code', 'Código de invitación', 'Unirme', 'maxlength="20" autocapitalize="characters" spellcheck="false"')}`
    : `<div class="conn-h">${ic('users')}<span>${esc(circle.name)}</span></div>
      <p class="small muted">${partner ? 'Compartes «Ambos» y las metas con ' + esc(name) + '. Cada quien ve todos los datos del otro, pero no puede cambiarlos.' : 'Invita a otra persona. Al unirse, cada quien verá <b>todos los datos</b> del otro, incluidos sus movimientos.'}</p>
      ${!partner && circleInvite ? `<div class="conn-row"><input type="text" id="circleCode" readonly aria-label="Código de invitación" value="${esc(circleInvite.code)}"><button type="button" class="btn" data-circle-act="copy">Copiar</button></div>
      <p class="small muted">Sirve una sola vez. Un código nuevo reemplaza al anterior. Vence: ${esc(new Date(circleInvite.expiresAt).toLocaleString(LOCALE, {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}))}</p>` : ''}
      <div class="conn-row">${partner ? '' : `<button type="button" class="btn" data-circle-act="invite">${circleInvite ? 'Otro código' : 'Invitar'}</button>`}<button type="button" class="btn ghost" data-circle-act="leave">Salir del círculo</button></div>`;
}
async function circleAction(name, body, done){
  const box = $('#circleBox'), status = $('#circleStatus');
  if (box.getAttribute('aria-busy') === 'true') return;
  box.setAttribute('aria-busy', 'true'); status.textContent = 'Guardando…';
  try {
    const j = await rpc(name, body);
    circleSeq++;
    if (name === 'create_invite') circleInvite = {code:j.code, expiresAt:j.expiresAt};
    else applyCircle(j);
    renderCircle(); status.textContent = done;
    if (name === 'join_circle') refreshOther(true);
  } catch(err){ status.textContent = err.message; }
  finally { box.setAttribute('aria-busy', 'false'); }
}
$('#circleBox').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, value = form.querySelector('input').value.trim(); if (!value) return;
  if (form.dataset.circle === 'create_circle') return circleAction('create_circle', {name:value}, 'Círculo creado. Ya puedes invitar.');
  if (await ask({title:'¿Unirte a este círculo?', msg:'Tú y la otra persona verán todos los datos del otro, incluidos los movimientos. Nadie podrá cambiar los datos del otro.', ok:'Unirme', danger:false, icon:'svg:users'}))
    circleAction('join_circle', {code:value}, 'Te uniste al círculo.');
});
$('#circleBox').addEventListener('click', async e => {
  const act = e.target.closest('[data-circle-act]')?.dataset.circleAct;
  if (act === 'invite') circleAction('create_invite', {}, 'Comparte el código solo con la persona que quieres invitar.');
  else if (act === 'copy'){
    const input = $('#circleCode');
    try { await navigator.clipboard.writeText(input.value); toast('Código copiado', {icon:'check'}); }
    catch(err){ input.focus(); input.select(); toast('Mantén presionado el código para copiarlo'); }
  } else if (act === 'leave' && await ask({title:'¿Salir del círculo?', msg:'Dejarán de ver los datos del otro. Cada quien conserva los suyos. Para volver hará falta otra invitación.', ok:'Salir', icon:'svg:users'}))
    circleAction('leave_circle', {}, 'Saliste del círculo.');
});
$('#profEdit').addEventListener('click', e => {
  const b = e.target.closest('[data-pe]'), row = e.target.closest('[data-pid]'); if (!b || !row) return;
  const pr = profOf(row.dataset.pid);
  if (b.dataset.pe === 'icon') openIcon(icon => { pr.icon = icon; pr.photo = ''; commitProfiles(); }, {color:pr.color, soft:true, onColor: col => { pr.color = col; commitProfiles(); }}, pr.icon || 'svg:user');
  else if (b.dataset.pe === 'photo'){ photoFor = pr.id; $('#profPhoto').value = ''; $('#profPhoto').click(); }
  else if (b.dataset.pe === 'nophoto'){ pr.photo = ''; commitProfiles(); }
});
$('#profEdit').addEventListener('change', e => {
  const i = e.target.closest('[data-pe="name"]'); if (!i) return;
  const pr = profOf(i.closest('[data-pid]').dataset.pid), v = i.value.trim().slice(0, 40) || PROF_DEFAULT().list.find(x => x.id === pr.id).name;
  if (v !== pr.name){ pr.name = v; commitProfiles(); toast('Nombre actualizado', {icon:'user'}); }
});
// La foto se reduce a 160 × 160 px para que viaje liviana a la nube
function readPhoto(file){ return new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { const S = 160, c = document.createElement('canvas'); c.width = c.height = S; const k = Math.max(S / img.width, S / img.height), w = img.width * k, h = img.height * k;
    // Un PNG transparente saldría con fondo negro en JPEG.
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, S, S); ctx.drawImage(img, (S - w) / 2, (S - h) / 2, w, h); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .82)); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); }; img.src = url; }); }
$('#profPhoto').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; if (!f || !photoFor) return;
  try { const pr = profOf(photoFor); pr.photo = await readPhoto(f); commitProfiles(); toast('Foto actualizada', {icon:'camera'}); }
  catch(err){ toast('⚠️ No se pudo leer esa imagen'); }
});
// Vista «Ambos»: resumen de solo lectura que suma a los dos usuarios
function profileState(id){ if (id === activeProfile) return state; try { const r = localData.readText(storeKey(id)); return r ? cleanState(JSON.parse(r)) : null; } catch(e){ return null; } }
function withState(st, fn){ const prev = state; state = st; _txIdx = null; try { return fn(); } finally { state = prev; _txIdx = null; } }
let bothPeriodMode='profiles', bothLens=0, bothMetric='exp', bothEnd='', bothNow=null, bothAt=()=>null;
function bothUsesCycles(){return bothPeriodMode==='profiles'&&profiles.list.some(pr=>profileState(pr.id)?.settings?.budgetCycle?.enabled===true);}
function bothPeriod(m){
 const cycle=bothPeriodMode==='profiles'&&cycleEnabled();
 const period=cycle?cyclePeriod(m):{start:m+'-01',end:dateFor(m,31)};
 return {...period,cycle,label:cycle?'Ciclo · '+cycleLabel(m):'Mes calendario · '+monthLong(m)};
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-both-period]');if(!button)return;bothPeriodMode=button.dataset.bothPeriod;renderBoth();planningHeader();enhanceAccessibility();document.querySelector(`[data-both-period="${bothPeriodMode}"]`)?.focus({preventScroll:true});});
function bothProfileColors(){
  const base=cssVar('--primary'),surface=cssVar('--surface');
  const ratio=(a,b)=>(Math.max(hexLum(a),hexLum(b))+.05)/(Math.min(hexLum(a),hexLum(b))+.05);
  let second=base;for(let amount=.4;amount>=0;amount-=.05){second=mixHex(base,surface,amount);if(ratio(second,surface)>=3.1)break;}
  return [base,second];
}
// Metas compartidas: cuánto va y cuánto puso cada persona, en dos tonos de morado.
function sharedGoalRows(){
  const sts = {}, today = todayISO(); profiles.list.forEach(pr => sts[pr.id] = profileState(pr.id));
  return profiles.list.flatMap(pr => ((sts[pr.id] && sts[pr.id].goals) || []).filter(g => g.shared).map(g => ({g, owner:pr.id}))).map(({g, owner}) => {
    const sp = {p1:0, p2:0}; profiles.list.forEach(pr => { const st = sts[pr.id]; if (st) sp[pr.id] += sum((st.transactions || []).filter(t => t.goalId === g.id && !(t.date > today))); });
    sp[owner] += Number(g.initial || 0);
    const tot = sp.p1 + sp.p2, out = goalOut(g), saved = tot - out, tg = Number(g.target) || 0, pct = tg ? Math.max(0,Math.min(100,saved/tg*100)) : 0, left = tg - saved;
    return `<li><span class="ico" style="background:${soft(g.color)}" aria-hidden="true">${iconHTML(g.icon)}</span><div class="duo-row"><h3>${esc(g.name)}</h3><b>${tg ? goalPct(saved, tg) : 0}%</b></div>
      <div class="gsp-bar" aria-hidden="true">${profiles.list.map(pr => `<i style="width:${tot ? pct*sp[pr.id]/tot : 0}%"></i>`).join('')}</div>
      <p class="duo-facts">${profiles.list.map(pr => `<span><i class="duo-dot"></i>${esc(pr.name)} ${fmt(sp[pr.id])}</span>`).join('')}${out > 0 ? `<span>${L('Retirado','Withdrawn')} ${fmt(out)}</span>` : ''}<span class="duo-left">${left > .005 ? `${L('Faltan','To go')} ${fmt(left)}` : tg ? L('Completa','Complete') : ''}</span></p></li>`;
  }).join('');
}
async function enterBoth(){
  if(cycleView())cycleSelectedMonths[activeProfile]=currentMonth;
  bothMode = true; bothLens = 0; bothEnd = ''; document.body.classList.add('both-on'); renderProfileUI(); showTab('both');
  refreshOther(true);
}
// La nube guarda los métodos fuera de settings: se rearma la copia local igual que applyRemote, sin perder métodos ni ajustes locales.
function otherStateFromRemote(id,data,prev=profileState(id)||{}){
  validateStateData(data);
  const d = cleanState(SyncCore.clone(data)), settings = {...(prev.settings || {})};
  if (d.settings && typeof d.settings === 'object') SYNC_SETTINGS.forEach(k => { if (Object.prototype.hasOwnProperty.call(d.settings, k)) settings[k] = d.settings[k]; else delete settings[k]; });
  if (Array.isArray(d.methods)) settings.methods = d.methods; else if (!Array.isArray(settings.methods)) settings.methods = [];
  const out = {...prev, categories:d.categories, transactions:d.transactions || [], budgets:d.budgets || {}, recurring:Array.isArray(d.recurring) ? d.recurring : (prev.recurring || []), goals:Array.isArray(d.goals) ? d.goals : (prev.goals || []), meta:d.meta && typeof d.meta === 'object' ? d.meta : (prev.meta || {}), settings, updatedAt:d.updatedAt || Date.now()};
  if (d.rev != null) out.rev = d.rev;
  delete out.methods; return out;
}
// Trae la copia de solo lectura de la otra persona (para «Ambos» y las metas compartidas), como máximo cada minuto
let otherAt = 0;
async function refreshOther(force){
  const person = profiles.partner, key = storeKey('p2');
  if (!syncOn() || !person || localTabChanged || (!force && Date.now() - otherAt < 60000)) return;
  try {
    const before = localData.readText(key);
    otherAt = Date.now();
    const {data} = await callCloud({action:'load', person});
    const saved = profileState('p2');
    if (localTabChanged || profiles.partner !== person || localData.readText(key) !== before || emptySyncData(data) || Number(data.rev) < Number(saved?.rev || 0)) return;
    const next = JSON.stringify(otherStateFromRemote('p2', data, saved || {}));
    if (next === before) return;
    try { localData.writeText(key, next); } catch(e){ localSaveFailed = true; setBadge('err', 'No se pudo guardar aquí'); updateSyncInfo(); return; }
    _oth = null; dirty.add('goals'); dirty.add('both');
    if (bothMode) renderBoth(); else if (activeTab() === 'goals') renderView('goals');
  } catch(err){
    // Ya no comparten un círculo: la carga propia actualiza el estado y borra la copia.
    if (err.code === 'FORBIDDEN') callCloud({action:'load'}).catch(() => {});
  }
}
/* ---------- Ambos (1.10.291) ---------- */
// Cada persona tiene un tono fijo en toda la sección. bothLens elige qué se lee: 0 juntos, 1 y 2 cada persona.
const DUO_ROWS = [['inc','Ingresos'],['exp','Gastos'],['saved','Ahorro'],['cash',L('Saldo','Balance')]], DUO_METRICS = [['exp','Gastos'],['inc','Ingresos'],['saved','Ahorro']];
function bothPerson(pr, m, months){
  const none = {pr, empty:true, inc:0, exp:0, result:0, saved:0, cash:0, previous:0, rate:null, cats:[], top:[], history:months.map(() => ({inc:0, exp:0, saved:0, end:''}))}, st = profileState(pr.id);
  if (!st) return none;
  return withState(st, () => {
    const totals = month => {
      const period = bothPeriod(month), txs = period.cycle ? cycleTx(month) : txOfMonth(month), sv = period.cycle ? cycleSavings(month) : savingsOf(month);
      return {period, txs, sv, inc:sum(txs.filter(t => t.type === 'income')), exp:spendSum(txs), saved:sv.saved || 0, end:period.end, any:txs.length > 0};
    };
    const {period, txs, sv, inc, exp, saved} = totals(m), balance = period.cycle ? cycleBalance(m) : balanceOfMonth(m), cats = new Map();
    const top = txs.filter(t => t.type === 'expense' && !isSavingTx(t)).map(t => { const {name, icon, color} = categoryOfTx(t); return {t, pr, c:{name, icon, color}}; });
    // Las categorías de cada quien son suyas: entre las dos personas se juntan por nombre.
    for (const {t, c} of top) { const key = searchText(c.name.trim()), cat = cats.get(key) || {...c, key, total:0}; cat.total += Number(t.amount) || 0; cats.set(key, cat); }
    const waits = rateWaits(sv.rate, inc, period.cycle ? cycleTotal(m,'income') : totalBudget(m,'income'), todayISO() >= period.start && todayISO() <= period.end);
    return {pr, period, inc, exp, saved, result:balance.result, cash:balance.total, previous:balance.previous, rate:waits ? null : sv.rate, cats:[...cats.values()], top, history:months.map(totals)};
  });
}
const duoAvatar = (pr, i) => `<span class="prof-av duo-av" data-who="${i + 1}" aria-hidden="true">${/^data:image\//.test(pr.photo || '') ? avatarHTML(pr) : esc([...pr.name.trim()][0]?.toUpperCase() || '?')}</span>`;
const duoSplit = () => '<span class="duo-split" aria-hidden="true"><i></i><i></i></span>';
function bothShell(rows, hasCycles){
  const names = rows.map(r => esc(r.pr.name)), press = (list, attr, on) => list.map(([k, text]) => `<button type="button" ${attr}="${k}" aria-pressed="${k === on}">${text}</button>`).join('');
  return `<div class="duo-bar"><div class="both-head"><h2 class="mobile-only section-title">Ambos</h2><p class="small muted" id="duoScope"></p></div>
      <div class="duo-lens" role="group" aria-label="${L('De quién son los datos','Whose data')}"><span class="duo-ind" aria-hidden="true"></span><button type="button" data-lens="0">${L('Juntos','Together')}</button>${names.map((name, i) => `<button type="button" data-lens="${i + 1}" title="${name}"><i class="duo-dot" data-who="${i + 1}"></i><span>${name}</span></button>`).join('')}</div>
      ${hasCycles ? `<div class="both-period-controls"><div class="seg" role="group" aria-label="Períodos de Ambos">${[['profiles','Según cada usuario'],['calendar','Mes calendario']].map(([k, text]) => `<button type="button" data-both-period="${k}" aria-pressed="${bothPeriodMode === k}" class="${bothPeriodMode === k ? 'active' : ''}">${text}</button>`).join('')}</div></div>` : ''}</div>
    <div class="duo-grid">
      <section class="duo-card duo-hero" aria-labelledby="duoTitle"><h2 class="section-title" id="duoTitle"></h2><strong class="duo-big" id="duoResult"></strong><p class="duo-note" id="duoFrom"></p>
        <div class="duo-flow" aria-hidden="true"><i></i><i></i><i></i><span></span></div>
        <ul class="duo-legend"><li><span><i class="duo-dot"></i>Gastos</span><b id="duoSpent"></b><small id="duoSpentPct"></small></li><li><span><i class="duo-dot"></i>${L('Separado','Set aside')}</span><b id="duoApart"></b><small id="duoApartPct"></small></li><li><span><i class="duo-dot"></i><span id="duoLeftName"></span></span><b id="duoLeftPct"></b><small>${L('de los ingresos','of income')}</small></li></ul>
        <dl class="duo-legend duo-totals"><div><dt>Saldo anterior</dt><dd id="duoBefore"></dd></div><div><dt>Saldo acumulado</dt><dd id="duoCash"></dd></div><div><dt>Tasa de ahorro</dt><dd id="duoRate"></dd></div></dl></section>
      <section class="duo-card" aria-labelledby="duoPeople"><h2 class="section-title" id="duoPeople">${L('Por persona','By person')}</h2>
        <div class="duo-people">${rows.map(({pr}, i) => `<div data-both-profile="${esc(pr.id)}">${duoAvatar(pr, i)}<span><b title="${names[i]}">${names[i]}</b><small></small></span></div>`).join('')}</div>
        <div class="duo-duel">${DUO_ROWS.map(([k, text]) => `<div data-duo="${k}"><p><span><b></b> <small></small></span><span>${text}</span><span><small></small> <b></b></span></p>${duoSplit()}</div>`).join('')}</div></section>
      <section class="duo-card duo-evo" aria-labelledby="duoEvo"><div class="duo-row"><h2 class="section-title" id="duoEvo">${L('Evolución','Trend')}</h2><div class="duo-seg" role="group" aria-label="${L('Dato del gráfico','Chart data')}"><span class="duo-ind" aria-hidden="true"></span>${press(DUO_METRICS, 'data-both-metric', bothMetric)}</div></div>
        <div id="duoRead"><strong class="duo-big" id="duoEvoMain"></strong><p class="duo-facts"><span id="duoEvoNote"></span>${rows.map((_, i) => `<span data-who="${i + 1}"><i class="duo-dot" data-who="${i + 1}"></i><span></span></span>`).join('')}</p></div><div id="bothColumns"></div><div id="bothEmpty" hidden></div></section>
      <section class="duo-card" aria-labelledby="duoCats"><h2 class="section-title" id="duoCats">Gastos por categoría</h2><ul class="duo-cats"></ul><p class="duo-note" id="duoNoCats" hidden>Sin gastos en el período.</p></section>
      <section class="duo-card" id="duoGoalsCard" aria-labelledby="duoGoals"><h2 class="section-title" id="duoGoals">Metas compartidas</h2><ul class="duo-goals"></ul></section>
      <section class="duo-card" id="duoTopCard" aria-labelledby="duoTop"><h2 class="section-title" id="duoTop">Mayores gastos</h2><ul class="duo-top"></ul></section>
    </div>`;
}
function renderBoth(){
  const m = currentMonth, box = $('#bothBody'); if (!box) return;
  const cycles = bothUsesCycles(), hasCycles = profiles.list.some(pr => profileState(pr.id)?.settings?.budgetCycle?.enabled === true);
  planningHeader();
  bothEnd = columnWindow(bothEnd, m, month => profiles.list.some(pr => profileState(pr.id)?.transactions?.some(t => t.date?.startsWith(month))));
  const months = Array.from({length:6}, (_, i) => shiftMonth(bothEnd, i - 5)), rows = profiles.list.map(pr => bothPerson(pr, m, months));
  // La estructura se conserva mientras las personas sean las mismas: así barras y cifras se mueven desde su valor anterior.
  const key = JSON.stringify([rows.map(({pr}) => [pr.name, pr.photo]), hasCycles, bothPeriodMode]);
  if (box._key !== key) { box._key = key; box.innerHTML = bothShell(rows, hasCycles); bothAt = readColumns($('#bothColumns'), readBoth); }
  bothProfileColors().forEach((color, i) => box.style.setProperty('--duo-' + (i + 1), color));
  bothNow = {m, months, rows, cycles};
  paintBoth();
}
function paintBoth(){
  const {m, months, rows, cycles} = bothNow, box = $('#bothBody'), lens = bothLens, one = lens ? rows[lens - 1] : null, year = m.slice(0,4) === todayISO().slice(0,4);
  const T = k => one ? one[k] : rows.reduce((a, r) => a + (r[k] || 0), 0), share = (a, b) => b > 0 ? pctTxt(a / b * 100) : '—';
  const inc = T('inc'), exp = T('exp'), result = T('result'), apart = Math.max(0, inc - exp - result), short = result < -.005, name = one?.pr.name;
  const when = cycles ? L('en el período','in the period') : m === thisMonth() ? L('este mes','this month') : L('en ' + monthLong(m).toLowerCase(), 'in ' + monthLong(m)).replace(year ? / \d{4}$/ : /^$/, '');
  const press = (attr, on) => box.querySelectorAll(`[${attr}]`).forEach((b, i) => { const active = b.getAttribute(attr) === String(on); b.setAttribute('aria-pressed', String(active)); if (active) b.parentElement.style.setProperty('--at', i); });
  box.dataset.lens = lens; press('data-lens', lens); press('data-both-metric', bothMetric);
  $('#duoScope').textContent = [cycles ? tr('Cierre') + ' · ' + monthLong(m) : '', tr('Solo lectura')].filter(Boolean).join(' · ');
  // 1. A dónde fue lo que entró.
  $('#duoTitle').textContent = name ? L(`A ${name} le ${short ? 'faltó' : 'quedó'} ${when}`, `${name} ${short ? 'was short' : 'had left'} ${when}`) : L(`Les ${short ? 'faltó' : 'quedó'} ${when}`, `${short ? 'Short' : 'Left over'} ${when}`);
  countUp($('#duoResult'), Math.abs(result), 'money', 'duo-big' + (short ? ' neg' : ''));
  $('#duoFrom').textContent = L(`de ${fmt(inc)} que ${name ? 'ingresó' : 'ingresaron'}`, `of ${fmt(inc)} income`);
  const flow = box.querySelector('.duo-flow'), whole = Math.max(inc, exp + apart) || 1;
  const parts = [exp, apart, Math.max(0, result)], end = parts.findLastIndex(v => v > 0);
  parts.forEach((v, i) => { flow.children[i].style.width = Math.max(0, v) / whole * 100 + '%'; flow.children[i].toggleAttribute('data-end', i === end); });
  // Si salió más de lo que entró, la marca señala hasta dónde alcanzaron los ingresos.
  flow.lastElementChild.style.insetInlineStart = inc / whole * 100 + '%'; flow.toggleAttribute('data-short', short && inc > 0);
  flowNumber($('#duoSpent'), exp); flowNumber($('#duoApart'), apart);
  $('#duoSpentPct').textContent = share(exp, inc); $('#duoApartPct').textContent = share(apart, inc);
  $('#duoLeftName').textContent = short ? L('Faltó','Short') : L('Quedó','Left'); $('#duoLeftPct').textContent = share(Math.abs(result), inc);
  for (const [id, k] of [['#duoBefore','previous'],['#duoCash','cash']]) { flowNumber($(id), T(k)); $(id).classList.toggle('neg', T(k) < 0); }
  const rate = one ? one.rate : inc > 0 && rows.some(r => r.rate != null) ? T('saved') / inc * 100 : null;
  $('#duoRate').textContent = rate == null ? '—' : rate.toFixed(1).replace('-', '− ') + '%';
  // 2. Una persona frente a la otra.
  box.querySelectorAll('[data-both-profile] small').forEach((el, i) => { const {period} = rows[i]; el.textContent = !period ? tr('Sin datos disponibles') : cycles ? tr(period.label) : ''; });
  // Con importes de millones el nombre del dato sube a su propia línea.
  box.querySelector('.duo-duel').toggleAttribute('data-long', rows.some(r => DUO_ROWS.some(([k]) => fmt(r[k]).length > 14)));
  for (const line of box.querySelectorAll('[data-duo]')) {
    const v = rows.map(r => r[line.dataset.duo] || 0), up = v.map(x => Math.max(0, x)), all = up[0] + up[1], first = all ? Math.round(up[0] / all * 100) : 50;
    line.querySelectorAll('b').forEach((el, i) => { flowNumber(el, v[i]); el.classList.toggle('neg', v[i] < 0); });
    line.querySelectorAll('small').forEach((el, i) => { el.textContent = all && v[i] >= 0 ? (i ? 100 - first : first) + '%' : ''; });
    line.lastElementChild.firstElementChild.style.width = (all ? up[0] / all * 100 : 50) + '%'; line.toggleAttribute('data-none', !all); line.lastElementChild.dataset.only = !all || up[0] && up[1] ? '' : up[0] ? '1' : '2';
  }
  // 3. Los últimos seis períodos; al elegir a una persona, la otra baja a cero.
  const any = rows.some(r => r.history.some(h => h.any));
  $('#bothColumns').hidden = $('#duoRead').hidden = !any; $('#bothEmpty').hidden = any;
  if (any) drawColumns($('#bothColumns'), {stacked:true, on:months.indexOf(m), colors:['var(--duo-1)','var(--duo-2)'], label:box.querySelector('[data-both-metric][aria-pressed=true]').textContent,
    periods:months.map((month, i) => ({month, i, tick:monthShort(month).slice(0,3), values:rows.map((r, w) => lens && w !== lens - 1 ? 0 : r.history[i][bothMetric])})),
    say:({month, i}) => `${cycles ? tr('Cierre') + ' ' : ''}${monthLong(month)}: ${rows.filter((_, w) => !lens || w === lens - 1).map(r => r.pr.name + ' ' + fmt(r.history[i][bothMetric])).join(', ')}`});
  else $('#bothEmpty').innerHTML = emptyBox('chart-column','Aún no hay movimientos en estos períodos.');
  readBoth(bothAt());
  paintBothCats(rows, lens);
  // 5 y 6. Lo que ahorran juntos y lo que más pesó.
  const goals = sharedGoalRows(), goalList = box.querySelector('.duo-goals'), topList = box.querySelector('.duo-top');
  $('#duoGoalsCard').hidden = !goals;
  if (goalList._html !== goals) goalList.innerHTML = goalList._html = goals;
  const top = rows.flatMap((r, i) => !lens || i === lens - 1 ? r.top.map(x => ({...x, i})) : []).sort((a, b) => b.t.amount - a.t.amount).slice(0, goals ? Math.min(5, 1 + goalList.children.length * 2) : 5);
  topList.innerHTML = top.map(({t, c, pr, i}) => `<li>${duoAvatar(pr, i)}<span><b>${esc(t.desc || c.name)}</b><small>${[pr.name, t.desc ? c.name : '', fmtDayMonth(t.date)].filter(Boolean).map(esc).join(' · ')}</small></span><b>${fmt(t.amount)}</b></li>`).join('')
    || `<li class="duo-note">${tr('Sin gastos en el período.')}</li>`;
}
// Lectura del gráfico: el promedio de los períodos cerrados o, al señalar una columna, ese período.
function readBoth(index){
  if (!bothNow || $('#duoRead').hidden) return;
  const {months, rows, cycles} = bothNow, k = bothMetric, all = months.map((month, i) => ({month, i, end:rows.map(r => r.history[i].end).sort().at(-1), any:rows.some(r => r.history[i].any)}));
  const closed = closedPeriods(all.filter(p => p.any)), at = index != null ? all[index] : closed.length === 1 ? closed[0] : null;
  const each = rows.map(r => at ? r.history[at.i][k] : average(closed, p => r.history[p.i][k])), total = bothLens ? each[bothLens - 1] : each[0] + each[1];
  countUp($('#duoEvoMain'), Math.round(total * 100) / 100, 'money', 'duo-big' + (total < -.005 ? ' neg' : ''));
  $('#duoEvoNote').textContent = at ? columnNote(all, at.i, p => rows.reduce((a, r, w) => a + (bothLens && w !== bothLens - 1 ? 0 : r.history[p.i][k]), 0)) : averageNote(closed.length, cycles);
  document.querySelectorAll('#duoRead [data-who]>span').forEach((el, i) => { el.textContent = at ? fmt(each[i]) : rows[i].pr.name; });
}
// 4. En qué gastan: las seis mayores y el resto junto. Al cambiar de persona o de mes, las filas viajan a su nuevo lugar.
function paintBothCats(rows, lens){
  const list = $('#bothBody .duo-cats'), found = new Map();
  rows.forEach((r, i) => { if (!lens || i === lens - 1) for (const c of r.cats) { const cat = found.get(c.key) || {...c, by:[0, 0]}; cat.by[i] += c.total; found.set(c.key, cat); } });
  const all = [...found.values()].map(c => ({...c, total:c.by[0] + c.by[1]})).filter(c => c.total > 0).sort((a, b) => b.total - a.total), rest = all.slice(all.length > 7 ? 6 : 7);
  const shown = all.slice(0, all.length - rest.length), join = i => rest.reduce((a, c) => a + c.by[i], 0);
  if (rest.length) shown.push({key:'\0', name:L(`Otras ${rest.length} categorías`, `${rest.length} other categories`), icon:'svg:ellipsis', color:'', by:[join(0), join(1)], total:join(0) + join(1)});
  const old = new Map([...list.children].map(row => [row._key, row])), from = new Map([...old].map(([k, row]) => [k, row.offsetTop])), max = Math.max(...shown.map(c => c.total), 0);
  list.replaceChildren(...shown.map(c => {
    const row = old.get(c.key) || Object.assign(document.createElement('li'), {_key:c.key, innerHTML:`<span class="ico" aria-hidden="true"></span><span class="duo-name"></span><b></b>${duoSplit()}`}), [ico, label, amount, bar] = row.children;
    ico.innerHTML = iconHTML(c.icon); ico.style.background = c.color ? soft(c.color) : ''; label.textContent = c.name; flowNumber(amount, Math.round(c.total * 100) / 100);
    bar.style.width = c.total / max * 100 + '%'; bar.firstElementChild.style.width = c.by[0] / c.total * 100 + '%'; bar.dataset.only = !c.by[1] ? '1' : !c.by[0] ? '2' : '';
    return row;
  }));
  $('#duoNoCats').hidden = shown.length > 0;
  if (list.offsetParent) for (const row of list.children) { const y = from.get(row._key); if (y == null) motionAnimate(row, [{opacity:0}, {opacity:1}], 'panel'); else if (y !== row.offsetTop) motionAnimate(row, [{translate:`0 ${y - row.offsetTop}px`}, {translate:'0 0'}], 'panel'); }
}
// Primera visita: el reparto parte de mitad y mitad y se inclina hasta el real.
function revealBoth(){
  const box = $('#bothBody'), wipe = [{clipPath:'inset(-6px 100% -6px 0)'}, {clipPath:'inset(-6px 0)'}], after = i => ({delay:i * 40, fill:'backwards'});
  motionAnimate(box.querySelector('.duo-flow'), wipe, 'trace');
  box.querySelectorAll('.duo-duel i:first-child').forEach((bar, i) => motionAnimate(bar, [{width:'50%'}, {width:bar.style.width}], 'trace', undefined, after(i)));
  box.querySelectorAll('.duo-cats .duo-split,.duo-goals .gsp-bar').forEach((bar, i) => motionAnimate(bar, wipe, 'data', undefined, after(i)));
  revealColumns($('#bothColumns'));
}
$('#bothBody').addEventListener('click', event => {
  const {lens, bothMetric:metric, col} = event.target.closest('button')?.dataset || {};
  if (lens) bothLens = Number(lens); else if (metric) bothMetric = metric; else if (col) return goMonth(bothNow.months[col]); else return;
  paintBoth();
});
