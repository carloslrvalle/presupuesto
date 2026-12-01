// Presupuesto: sync.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Cuenta y sincronización (Supabase) ---------- */
// La clave publicable es pública: los permisos se comprueban en supabase/schema.sql. La clave secreta nunca va en la app.
const SUPABASE_URL = 'https://okbhaeggigrvkrcjalrs.supabase.co', SUPABASE_KEY = 'sb_publishable_SZS4RW91g3uHrVbKFnXsEg_WVY5tduw';
const SYNC_KEY = accountKey('budgetPlanner.sync');
const readSyncConfig = () => JSON.parse(localData.readText(SYNC_KEY)) || {};
let sync = (() => { try { return readSyncConfig(); } catch(e){ return {}; } })();
if (sync.auto === undefined) sync.auto = true;
// Estado de sincronización del usuario activo (cada perfil lleva su propia revisión y pendientes)
if (sync.byProf && sync.byProf[activeProfile]) Object.assign(sync, sync.byProf[activeProfile]);
else if (sync.byProf && activeProfile !== 'p1') Object.assign(sync, {rev:0, pending:false, lastSync:0});
function saveSync(profile=activeProfile,status={rev:Number(sync.rev)||0,pending:!!sync.pending,lastSync:sync.lastSync||0}){
  try{
    sync.byProf={...readSyncConfig().byProf,[profile]:status};
    localData.writeText(SYNC_KEY,JSON.stringify(sync));
    return true;
  }catch(e){localSaveFailed=true;return false;}
}
// Con la sesión vencida sigue activa: los cambios quedan pendientes hasta volver a entrar.
const syncOn = () => !localRecovery && !!account;
const sessionActive = () => !!account && !!readSession()?.refresh;
let pushTimer = null, pushing = false, pushTask = null, changeSeq = 0;
let syncIssue = null;
const syncScope = () => activeProfile;
const currentSyncIssue = () => syncIssue?.scope === syncScope() ? syncIssue : null;
const SYNC_TIMEOUT_MS = 30000;
const SYNC_RETRY_DELAYS = [5000, 15000, 30000, 60000, 60000];
let syncRetryTimer = null, syncRetryAttempt = 0;
function resetSyncRecovery(){ clearTimeout(syncRetryTimer); syncRetryTimer = null; syncRetryAttempt = 0; }
function scheduleSyncRecovery(err){
  if (!err.retryable || !syncOn() || !sync.auto || syncRetryTimer || syncRetryAttempt >= SYNC_RETRY_DELAYS.length) return;
  const delay = SYNC_RETRY_DELAYS[syncRetryAttempt++];
  syncRetryTimer = setTimeout(async () => {
    syncRetryTimer = null;
    if (!syncOn() || !sync.auto || navigator.onLine === false) return;
    // Primero concilia con la nube: un envío interrumpido puede haberse guardado en el servidor.
    await startupSync();
  }, delay);
}

function syncConflict(profile=activeProfile){return account?readSyncCache('conflict',profile):null;}
function setBadge(kind='local',text='Guardado en este dispositivo'){
 const b=$('#syncBadge');if(!b)return;
 if(localTabChanged){kind='err';text='Cambios en otra pestaña';}
 else if(localSaveFailed){kind='err';text='No se pudo guardar aquí';}
 else if(syncConflict()){kind='err';text='Cambios por revisar';}
 else if(!syncOn()){kind='local';text='Guardado en este dispositivo';}
 else if(navigator.onLine===false){kind='pending';text=sync.pending?'Guardado aquí · Sin conexión':'Sin conexión';}
 else if(sync.pending&&kind!=='busy'&&kind!=='err'){kind='pending';text='Pendiente de sincronizar';}
 text=text.replace(/^(☁️|⚠️)\s*/,'');
 // El aviso de error complementa el indicador de Inicio y el detalle en Ajustes.
 if(kind==='err'&&b.dataset.alerted!==text&&typeof mobileLayout!=='undefined'&&mobileLayout.matches)toast('⚠ '+text+'. Revisa Ajustes.');
 b.dataset.alerted=kind==='err'?text:'';
 b.hidden=false;b.className='sync-badge '+kind;b.title=text;b.setAttribute('aria-label',text+'. Ver estado del guardado');b.innerHTML='<span class="sb-t">'+esc(text)+'</span>';
 const dot=$('#mobileHomeSync');
 const dotStatus=kind==='ok'?'Sincronizado con la nube':kind==='local'?'Guardado en este dispositivo. Sin iniciar sesión':text;
 dot.className='sync-badge '+kind;dot.title=dotStatus;dot.setAttribute('aria-label',dotStatus+'. Ver estado del guardado');
}
function updateSyncInfo(err, phase){
 if (err === null) syncIssue = null;
 else if (err) syncIssue = {scope:syncScope(), message:err, phase};
 const conflict = syncConflict();
 const status=localTabChanged?'Otra pestaña cambió los datos. Carga la copia más reciente para continuar.':localSaveFailed?'No se pudo guardar en este dispositivo. Mantén la app abierta.':conflict?'Hay cambios de dos dispositivos que necesitan revisión. Tu copia local se conserva.':!syncOn()?'Guardado solo en este dispositivo.':sync.pending?'Guardado en este dispositivo. Pendiente de confirmación en la nube.':sync.lastSync?'Datos confirmados con la nube.':'Guardado en este dispositivo. Sin confirmación de la nube.';
 const issue = syncOn() && !conflict && !localSaveFailed && !localTabChanged ? currentSyncIssue() : null;
 const detail = issue ? (issue.phase === 'save' ? ' Falló el envío a la nube. ' : ' Falló la carga desde la nube. ') + issue.message : '';
 $('#syncInfo').textContent=status+detail+(syncOn()&&sync.lastSync?' Última confirmación: '+new Date(sync.lastSync).toLocaleString('es-PE'):'');
 const button=$('#syncReview');if(button)button.hidden=!conflict;renderAccount();
}
function renderAccount(){
  const session = readSession(), active = sessionActive();
  $('#accountForm').hidden = active; $('#accountBox').hidden = !account;
  $('#syncAuto').closest('label').hidden = !account;
  const advanced = $('#settingsSyncAdvanced'); if (advanced) advanced.hidden = !account;
  $('#accountIc').innerHTML = ic('user');
  $('#accountName').textContent = session?.email || 'Tu cuenta';
  $('#accountNote').textContent = active ? 'Al cerrar sesión se borra la copia de este dispositivo. Tus datos siguen en la nube.' : 'Tu sesión terminó. Inicia sesión de nuevo para sincronizar. Tus cambios siguen en este dispositivo.';
  if (account && !active && !$('#accountEmail').value) $('#accountEmail').value = session?.email || '';
}
// Pide al navegador que no borre por su cuenta los datos de este dispositivo
async function askPersist(){
  const el = $('#persistInfo'); if (!el || !navigator.storage || !navigator.storage.persist) return;
  try {
    let p = await navigator.storage.persisted(); if (!p) p = await navigator.storage.persist();
    el.hidden = false; el.classList.toggle('ok', p);
    el.innerHTML = p ? ic('shield-check') + '<span>Datos de este dispositivo protegidos: el navegador no los borrará por su cuenta.</span>'
                     : ic('shield') + '<span>El navegador todavía puede borrar los datos guardados en este dispositivo. Instalar la app suele evitarlo.</span>';
  } catch(e){}
}
window.addEventListener('appinstalled', () => setTimeout(askPersist, 800));
async function cloudFetch(path, body, token){
  const controller = new AbortController(); let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => {
    const err = new Error('La nube tardó demasiado. Tus cambios siguen guardados en este dispositivo.');
    err.retryable = true; reject(err); controller.abort();
  }, SYNC_TIMEOUT_MS); });
  try {
    return await Promise.race([timeout, (async () => {
      let res;
      try { res = await fetch(SUPABASE_URL + path, {method:'POST', signal:controller.signal, body:JSON.stringify(body),
        headers:{apikey:SUPABASE_KEY, 'Content-Type':'application/json', ...(token ? {Authorization:'Bearer ' + token} : {})}}); }
      catch(e){ const err = new Error('Sin conexión a la nube. Tus cambios siguen en este dispositivo.'); err.retryable = true; throw err; }
      const json = await res.json().catch(() => null);
      if (!res.ok){
        const err = new Error('La nube respondió con un error (' + res.status + ').');
        err.status = res.status; err.code = json?.error_code || json?.code;
        err.retryable = res.status === 408 || res.status === 429 || res.status >= 500; throw err;
      }
      return json;
    })()]);
  } finally { clearTimeout(timer); }
}
// El token de renovación se usa una sola vez: las pestañas se turnan para leerlo y reemplazarlo.
const withSession = task => navigator.locks ? navigator.locks.request('budgetPlanner.session', task) : task();
function saveSession(j){
  if (!j?.access_token || !j.refresh_token || !/^[\da-f-]{36}$/.test(j.user?.id)) throw new Error('Respuesta inválida de la nube.');
  localData.writeText(SESSION_KEY, JSON.stringify({uid:j.user.id, email:j.user.email || '', access:j.access_token, refresh:j.refresh_token, expires:Date.now() + (Number(j.expires_in) || 3600) * 1000}));
}
// «rejected» es el token que el servidor acaba de rechazar, para no volver a usarlo.
function accessToken(rejected){
  return withSession(async () => {
    const s = readSession(), ended = () => Object.assign(new Error('Tu sesión terminó. Inicia sesión de nuevo.'), {code:'SESSION'});
    if (s?.uid !== account) throw new Error('La cuenta cambió en otra pestaña.');
    if (!s.refresh) throw ended();
    if (s.access !== rejected && s.expires > Date.now() + 60000) return s.access;
    let j;
    try { j = await cloudFetch('/auth/v1/token?grant_type=refresh_token', {refresh_token:s.refresh}); }
    catch(err){
      if (err.status !== 400 && err.status !== 403) throw err;
      // Otra pestaña pudo renovarla justo antes: lo que guardó puede tardar un instante en verse aquí.
      await new Promise(r => setTimeout(r, 500));
      const latest = readSession();
      if (latest?.uid !== account) throw new Error('La cuenta cambió en otra pestaña.');
      if (latest.refresh && latest.refresh !== s.refresh) return latest.access;
      // Solo se descartan los tokens: los datos y los cambios pendientes se conservan.
      localData.writeText(SESSION_KEY, JSON.stringify({uid:s.uid, email:s.email}));
      throw ended();
    }
    if (j?.user?.id !== account) throw new Error('Respuesta inválida de la nube.');
    saveSession(j); return j.access_token;
  });
}
async function rpc(name, body = {}){
  const path = '/rest/v1/rpc/' + name, token = await accessToken();
  let j;
  try { j = await cloudFetch(path, body, token); }
  catch(err){ if (err.status !== 401) throw err; j = await cloudFetch(path, body, await accessToken(token)); }
  if (readSession()?.uid !== account) throw new Error('La cuenta cambió en otra pestaña.');
  if (!j || typeof j !== 'object') throw new Error('Respuesta inválida de la nube.');
  if (!j.ok){ const err = new Error(j.error || 'Error del servicio'); err.code = j.code; err.remote = j.data; throw err; }
  return j;
}
// Sin «person» usa los datos propios. El servidor solo permite guardar en la cuenta de la sesión.
let circleSeq = 0;
async function callCloud({action, person, data, base}, {verifyOnly = false} = {}){
  if (data) validateStateData(data);
  const seq = circleSeq;
  const j = action === 'save' ? await rpc('save_data', {base, data}) : await rpc('load_data', person ? {person} : {});
  if (j.protocol !== 2) throw new Error('Actualiza la app para seguir sincronizando.');
  if (action === 'load' && !j.data) throw new Error('La nube devolvió datos incompletos.');
  if (j.data) validateStateData(j.data);
  // Una respuesta anterior a unirse o salir no debe restaurar el círculo viejo.
  if (!verifyOnly && j.people && seq === circleSeq) applyCircle(j);
  return j;
}
var syncCacheMemory=new Map();
function syncCacheKey(kind,profile=activeProfile){return accountKey('budgetPlanner.sync.'+kind+'.'+profile);}
function readSyncCache(kind,profile=activeProfile){const key=syncCacheKey(kind,profile);try{return JSON.parse(localData.readText(key)||'null')||syncCacheMemory.get(key)||null;}catch(e){return syncCacheMemory.get(key)||null;}}
function writeSyncCache(kind,value,profile=activeProfile){const key=syncCacheKey(kind,profile);syncCacheMemory.set(key,value);try{localData.writeText(key,JSON.stringify(value));return true;}catch(e){localSaveFailed=true;setBadge('err','No se pudo guardar aquí');return false;}}
function rememberSyncBase(data,rev,profile=activeProfile){return writeSyncCache('base',{data:SyncCore.clone(data),rev:Number(rev)||0},profile);}
function readSyncBase(profile=activeProfile){
  const base=readSyncCache('base',profile);
  if(base?.data)normalizeCategoryData(base.data);
  return base;
}
function clearSyncConflict(profile=activeProfile){syncCacheMemory.delete(syncCacheKey('conflict',profile));localData.remove(syncCacheKey('conflict',profile));}
function emptySyncData(data){
 return !data.categories.length&&!data.transactions.length&&!data.goals?.length&&!data.recurring?.length&&!Object.keys(data.budgets||{}).length;
}
function acceptSyncRemote(remote,profile=activeProfile){
 if(localTabChanged||localRecovery)return false;
 if(!remote||!Array.isArray(remote.categories)||!Array.isArray(remote.transactions))throw new Error('La nube devolvió datos incompletos. Se conserva la copia local.');
 normalizeCategoryData(validateStateData(remote));
 const base=readSyncBase(profile),local=SyncCore.clone(snapshot()),rev=Number(remote.rev)||0;
 if(rev<Math.max(Number(sync.rev)||0,Number(base?.rev)||0)){setBadge(sync.pending?'pending':'ok',sync.pending?'Pendiente de sincronizar':'Sincronizado');updateSyncInfo();return false;}
 const empty=emptySyncData(remote);
 const seedCats=seed().categories;
 const fresh=!base&&!local.transactions.length&&!local.goals.length&&!local.recurring.length&&!Object.keys(local.budgets||{}).length&&local.categories.length===seedCats.length&&local.categories.every(c=>!c.defaultBudget&&!c.archived&&!c.pay&&seedCats.some(s=>s.type===c.type&&s.name===c.name));
 const result=empty?{data:local,conflicts:[]}:fresh?{data:remote,conflicts:[]}:SyncCore.reconcile(base?.data||null,local,remote);
 if(result.conflicts.length){writeSyncCache('conflict',{remote:SyncCore.clone(remote),rev},profile);sync.pending=true;saveSync();setBadge('err','Cambios por revisar');updateSyncInfo();return false;}
 const pending=!SyncCore.same(result.data,remote);result.data.rev=rev;
 if(!applyRemote(result.data,pending)){setBadge('err','No se pudo guardar aquí');return false;}
 rememberSyncBase(remote,rev,profile);return true;
}
const syncReview=document.createElement('button');syncReview.id='syncReview';syncReview.type='button';syncReview.className='btn';syncReview.textContent='Revisar cambios entre dispositivos';syncReview.hidden=true;$('#syncInfo').insertAdjacentElement('afterend',syncReview);
const syncCheck = $('#btnSyncCheck');
let syncCheckScope;
syncCheck.onclick = async () => {
  if (!syncOn()) return;
  const scope = syncScope(), result = $('#syncCheckResult');
  syncCheckScope = scope;
  syncCheck.disabled = true;
  result.textContent = 'Comprobando la lectura de la nube…';
  try {
    await callCloud({action:'load'}, {verifyOnly:true});
    if (scope === syncScope()) {
      const writeError = currentSyncIssue()?.phase === 'save' ? currentSyncIssue().message : '';
      result.textContent = 'La nube respondió y los datos son válidos. La comprobación solo hizo una lectura; no confirma que se pueda guardar.' + (writeError ? ' El guardado requiere atención: ' + writeError : '');
    }
  } catch (err) {
    if (scope === syncScope()) result.textContent = err.message;
  } finally {
    if (scope !== syncScope()) result.textContent = '';
    syncCheck.disabled = false;
  }
};
const syncConflictDialog=document.createElement('dialog');syncConflictDialog.id='syncConflictDialog';syncConflictDialog.setAttribute('aria-labelledby','syncConflictTitle');document.body.append(syncConflictDialog);
function syncConflictLabel(item,remote){
 const [collection,id,field]=item.path,names={categories:'Categoría',transactions:'Movimiento',recurring:'Recurrente',goals:'Meta',budgets:'Presupuesto',settings:'Ajuste',methods:'Métodos de pago',categoryOrder:'Orden de categorías'};
 const fields={amount:'Importe',method:'Método de pago',desc:'Descripción',date:'Fecha',catId:'Categoría',name:'Nombre',type:'Tipo',classification:'Tipo y categoría',day:'Día',auto:'Registro automático',target:'Objetivo',initial:'Ahorro inicial',savePct:'Meta de ahorro',saveMode:'Forma de ahorro',budgetCycle:'Período',font:'Tipografía',theme:'Tema'};
 const record=(state[collection]||[]).find?.(r=>r.id===id)||(remote[collection]||[]).find?.(r=>r.id===id);
 if(collection==='budgets')return 'Presupuesto · '+id+' · '+getCat(item.path[2]?.replace(/^cycle\d+:/,'')).name;
 if(collection==='settings'&&id==='savingCategories'&&field)return 'Clasificación · '+(state.categories.find(c=>c.id===field)||remote.categories.find(c=>c.id===field)||getCat(field)).name;
 return (names[collection]||'Dato')+(record?' · '+(record.desc||record.name||getCat(record.catId).name):'')+(fields[field||id]?' · '+fields[field||id]:'');
}
function syncConflictValue(value,path=[]){
 if(typeof value==='number'&&(path[0]==='budgets'||['amount','target','initial','defaultBudget'].includes(path.at(-1))))return fmt(value);
 if(typeof value==='string'&&path.at(-1)==='catId')return (state.categories.find(c=>c.id===value)||syncConflict()?.remote?.categories?.find(c=>c.id===value)||getCat(value)).name;
 if(typeof value==='string'&&path.at(-1)==='date')return fmtDateLong(value);
 if(path[0]==='categoryOrder'&&Array.isArray(value))return value.map(id=>getCat(id).name).join(' → ');
 if(path.at(-1)==='classification'&&value)return (value.type==='income'?'Ingreso':'Gasto')+' · '+(state.categories.find(c=>c.id===value.catId)||syncConflict()?.remote?.categories?.find(c=>c.id===value.catId)||getCat(value.catId)).name;
 if(value===undefined)return 'Eliminado';if(value===null||value==='')return 'Sin especificar';
 if(typeof value==='boolean')return path[0]==='settings'&&path[1]==='savingCategories'?(value?'Ahorro':'Gasto'):(value?'Activado':'Desactivado');if(Array.isArray(value))return value.map(v=>syncConflictValue(v)).join(' · ')||'Sin elementos';
 if(typeof value==='object'){if('enabled' in value)return value.enabled?'Ciclo desde el día '+value.day:'Mes calendario';return [value.name||value.desc,value.date,value.amount!=null?fmt(value.amount):''].filter(Boolean).join(' · ')||'Configuración modificada';}return String(value);
}
function openSyncConflicts(){
 const saved=syncConflict();if(!saved)return;const result=SyncCore.reconcile(readSyncBase()?.data||null,snapshot(),saved.remote);
 if(!result.conflicts.length){clearSyncConflict();acceptSyncRemote(saved.remote);if(sync.auto)pushNow();return;}
 syncConflictDialog.innerHTML='<form id="syncConflictForm"><div class="dlg-head"><h3 id="syncConflictTitle">Revisar cambios · '+esc(profOf(activeProfile).name)+'</h3><button type="button" class="iconbtn" data-sync-conflict-close aria-label="Cerrar">'+ic('x')+'</button></div><div class="dlg-body"><p>Dos dispositivos modificaron el mismo dato. Elige qué conservar. Los cambios compatibles se combinan automáticamente.</p><div class="sync-conflict-list">'+result.conflicts.map((item,i)=>'<fieldset><legend>'+esc(syncConflictLabel(item,saved.remote))+'</legend>'+['local','remote'].map(side=>'<label><input type="radio" required name="choice'+i+'" value="'+side+'"><span><small>'+(side==='local'?'En este dispositivo':'En la nube')+'</small><b>'+esc(syncConflictValue(item[side],item.path))+'</b></span></label>').join('')+'</fieldset>').join('')+'</div></div><div class="dlg-actions dlg-foot"><button type="button" class="btn" data-sync-conflict-close>Revisar después</button><button type="submit" class="btn primary">Conservar selección</button></div></form>';
 syncConflictDialog.querySelectorAll('[data-sync-conflict-close]').forEach(b=>b.onclick=()=>syncConflictDialog.close());
 const profile=activeProfile;
 syncConflictDialog.querySelector('form').onsubmit=e=>{e.preventDefault();if(profile!==activeProfile){syncConflictDialog.close();return;}
  const form=new FormData(e.target),choices={};result.conflicts.forEach((item,i)=>choices[item.key]=form.get('choice'+i));
  const latest=SyncCore.reconcile(readSyncBase()?.data||null,snapshot(),saved.remote,choices);if(latest.conflicts.length){openSyncConflicts();return;}
  latest.data.rev=saved.rev;if(!applyRemote(latest.data,true))return;rememberSyncBase(saved.remote,saved.rev);clearSyncConflict();syncConflictDialog.close();changeSeq++;saveSync();setBadge('pending','Selección guardada aquí · Pendiente');updateSyncInfo();if(sync.auto)pushNow();
 };
 if(!syncConflictDialog.open)syncConflictDialog.showModal();
}
syncReview.onclick=openSyncConflicts;
$('#syncBadge').onclick=()=>{if(syncConflict())return openSyncConflicts();showTab('settings');openSettingsSection('data',true);updateSyncInfo();};

const snapshot = () => ({categories:state.categories, transactions:state.transactions, budgets:state.budgets,
  recurring:state.recurring, goals:state.goals, methods:state.settings.methods || [],
  settings:syncSettings(), meta:state.meta || {}, updatedAt:state.updatedAt || Date.now()});
/* MERGE:start — fusión de datos entre dispositivos (idéntica en la app y en Codigo.gs) */
/* a = una versión, b = la otra (gana en empates). Cada registro lleva u = fecha de su último cambio.
   meta.del = borrados {id: fecha}, meta.bu = fecha por presupuesto "mes|categoría",
   meta.su = fecha de los ajustes, meta.co = fecha del orden de categorías. */
function mergeData(a, b) {
  a = a || {}; b = b || {};
  var ma = a.meta || {}, mb = b.meta || {}, now = Date.now(), KEEP = 180 * 864e5;
  var num = function (v) { return Number(v) || 0; };
  var del = {};
  [ma.del || {}, mb.del || {}].forEach(function (d) {
    Object.keys(d).forEach(function (k) { var t = num(d[k]); if (now - t < KEEP && (!(k in del) || t > del[k])) del[k] = t; });
  });
  var coll = function (name) {
    var map = {}, order = [];
    (a[name] || []).forEach(function (r) { if (!r || r.id == null) return; var k = String(r.id); if (!(k in map)) order.push(k); map[k] = r; });
    (b[name] || []).forEach(function (r) {
      if (!r || r.id == null) return; var k = String(r.id), x = map[k];
      if (!x) { order.push(k); map[k] = r; } else if (num(r.u) >= num(x.u)) map[k] = r;
    });
    return order.map(function (k) { return map[k]; }).filter(function (r) { var t = del[String(r.id)]; return !(t != null && t >= num(r.u)); });
  };
  var cats = coll('categories');
  // Orden de categorías: el del lado que lo cambió más recientemente
  var first = num(mb.co) >= num(ma.co) ? (b.categories || []) : (a.categories || []), pos = {};
  first.forEach(function (c, i) { if (c && !(String(c.id) in pos)) pos[String(c.id)] = i; });
  cats = cats.map(function (c, i) { return {c: c, i: i}; }).sort(function (x, y) {
    var px = String(x.c.id) in pos ? pos[String(x.c.id)] : 1e6 + x.i, py = String(y.c.id) in pos ? pos[String(y.c.id)] : 1e6 + y.i; return px - py;
  }).map(function (x) { return x.c; });
  // Presupuestos por mes y categoría
  var flat = function (d) { var o = {}; Object.keys(d || {}).forEach(function (m) { Object.keys(d[m] || {}).forEach(function (c) { o[m + '|' + c] = d[m][c]; }); }); return o; };
  var fa = flat(a.budgets), fb = flat(b.budgets), ua = ma.bu || {}, ub = mb.bu || {}, budgets = {}, bu = {}, keys = {};
  [fa, fb, ua, ub].forEach(function (o) { Object.keys(o).forEach(function (k) { keys[k] = 1; }); });
  Object.keys(keys).forEach(function (k) {
    var ta = num(ua[k]), tb = num(ub[k]), v;
    if (tb >= ta) v = (k in fb) ? fb[k] : (tb > 0 ? undefined : fa[k]);
    else v = (k in fa) ? fa[k] : undefined;
    var t = Math.max(ta, tb), has = v !== undefined && v !== null && v !== '';
    if (t && (has || now - t < KEEP)) bu[k] = t;
    if (has) { var i = k.indexOf('|'), m = k.slice(0, i), c = k.slice(i + 1); (budgets[m] = budgets[m] || {})[c] = v; }
  });
  var sb = num(mb.su) >= num(ma.su) && b.settings ? b : a;
  return {
    categories: cats, transactions: coll('transactions'), recurring: coll('recurring'), goals: coll('goals'), budgets: budgets,
    methods: (Array.isArray(sb.methods) ? sb.methods : (Array.isArray(a.methods) ? a.methods : (Array.isArray(b.methods) ? b.methods : []))), settings: sb.settings || a.settings || b.settings || {},
    meta: {del: del, bu: bu, su: Math.max(num(ma.su), num(mb.su)), co: Math.max(num(ma.co), num(mb.co))},
    updatedAt: Math.max(num(a.updatedAt), num(b.updatedAt))
  };
}
/* MERGE:end */

function applyRemote(d, keepSync){
  if(localTabChanged||localRecovery)return false;
  const previousCycleEnabled=cycleEnabled(),previousCycleDay=cycleDay();
  validateStateData(d);
  d = cleanState(d);
  const previous = state;
  state = {...previous, settings:{...previous.settings}};
  state.meta = d.meta && typeof d.meta === 'object' ? d.meta : (state.meta || {});
  state.categories = d.categories; state.transactions = d.transactions || []; state.budgets = d.budgets || {};
  if (Array.isArray(d.methods)) state.settings.methods = d.methods;
  if (Array.isArray(d.recurring)) state.recurring = d.recurring;
  if (Array.isArray(d.goals)) state.goals = d.goals;
  if(d.settings&&typeof d.settings==='object')SYNC_SETTINGS.forEach(k=>{if(Object.prototype.hasOwnProperty.call(d.settings,k))state.settings[k]=d.settings[k];else delete state.settings[k];});
  state.updatedAt = d.updatedAt || Date.now();
  const snapshotBeforeMigration = snapState();
  const migrated = migrateVec();
  if (!saveLocal()){
    state = previous;
    _txIdx = null;
    setBadge('err','No se pudo guardar aquí');
    updateSyncInfo();
    return false;
  }
  if(['dashboard','budget'].includes(activeTab())&&(previousCycleEnabled!==cycleEnabled()||previousCycleDay!==cycleDay())){currentMonth=cycleEnabled()?cycleMonthForDate():thisMonth();monthInput.value=currentMonth;}
  if (d.rev != null) sync.rev = Number(d.rev) || 0;
  sync.pending=!!keepSync;
  if (!keepSync) sync.lastSync=Date.now();
  saveSync();
  _snapRec = snapshotBeforeMigration; _txIdx = null;
  if (migrated) setTimeout(save, 0);
  renderAll();updateSyncInfo();return true;
}
function pushNow(){
  if (pushTask) return pushTask;
  pushTask = performPush().finally(() => { pushTask = null; });
  return pushTask;
}
async function performPush(){
 if(!syncOn()||localTabChanged)return false;clearTimeout(pushTimer);const profile=activeProfile;let succeeded=false;pushing=true;
 let phase = 'load';
 const valid=()=>!localTabChanged&&!localRecovery&&profile===activeProfile;
 try{
  if(syncConflict()){setBadge('err','Cambios por revisar');updateSyncInfo();return false;}
  if(navigator.onLine===false){const err=new Error('Se enviará al recuperar la conexión.');err.retryable=true;throw err;}
  // Verifica siempre el servidor y su revisión antes de escribir, incluso al reintentar.
  const loaded=await callCloud({action:'load'});
  if(!valid())return false;
  if(!acceptSyncRemote(loaded.data,profile))return false;
  if(!sync.pending){setBadge('ok','Sincronizado');updateSyncInfo(null);return true;}
  const sent=SyncCore.clone(snapshot()),seq=changeSeq,base=Number(sync.rev)||0;setBadge('busy','Enviando a la nube…');
  phase = 'save';
  const res=await callCloud({action:'save',data:sent,base});if(!valid())return false;
  if(!Number.isInteger(res.rev)||res.rev<=base)throw new Error('La nube no confirmó el guardado. Se conserva el pendiente.');
  if(res.rev<Number(sync.rev)){setBadge(sync.pending?'pending':'ok',sync.pending?'Pendiente de sincronizar':'Sincronizado');updateSyncInfo(null);return true;}
  rememberSyncBase(sent,res.rev,profile);sync.rev=res.rev;sync.lastSync=Date.now();
  sync.pending=seq!==changeSeq||!SyncCore.same(snapshot(),sent);saveSync();
  setBadge(sync.pending?'pending':'ok',sync.pending?'Guardado aquí · Pendiente de sincronizar':'Sincronizado');updateSyncInfo(null);resetSyncRecovery();succeeded=true;return true;
 }catch(err){
  if(!valid())return false;
  sync.pending=true;saveSync();
  if(err.code==='REV_CONFLICT'&&err.remote){acceptSyncRemote(err.remote,profile);if(!syncConflict()){err.retryable=true;succeeded=true;}}
  setBadge(syncConflict()?'err':err.retryable?'pending':'err',syncConflict()?'Cambios por revisar':err.retryable?'Guardado aquí · Pendiente de sincronizar':'Sin confirmar en la nube');updateSyncInfo(err.code==='REV_CONFLICT'?null:err.message, phase);scheduleSyncRecovery(err);return false;
 }finally{pushing=false;if(valid()&&succeeded&&sync.pending&&sync.auto&&!syncConflict()){clearTimeout(pushTimer);pushTimer=setTimeout(pushNow,1200);}}
}
function schedulePush(){
 changeSeq++;if(!syncOn()){setBadge();updateSyncInfo();return;}
 sync.pending=true;saveSync();setBadge('pending','Guardado aquí · Pendiente de sincronizar');updateSyncInfo();
 if(!sync.auto||syncConflict())return;clearTimeout(pushTimer);pushTimer=setTimeout(pushNow,1200);
}
const startupTasks=new Map();
async function startupSync(){
 if(!syncOn()||localTabChanged)return false;const key=activeProfile;if(startupTasks.has(key))return startupTasks.get(key);
 const task=startupLoad().finally(()=>startupTasks.delete(key));startupTasks.set(key,task);return task;
}
async function startupLoad(){
 const profile=activeProfile;
 try{
  if(syncConflict()){setBadge('err','Cambios por revisar');updateSyncInfo();return;}
  setBadge('busy','Consultando la nube…');
  const j=await callCloud({action:'load'});
  if(localTabChanged||profile!==activeProfile)return false;
  pushProfile();
  if(!acceptSyncRemote(j.data,profile))return;
  if(sync.pending){setBadge('pending','Guardado aquí · Pendiente de sincronizar');if(sync.auto&&!await pushNow())return false;}
  else setBadge('ok','Sincronizado');
  if (currentSyncIssue()?.phase === 'load' || !sync.pending) updateSyncInfo(null);
  else updateSyncInfo();
  return true;
 }catch(err){if(localTabChanged||profile!==activeProfile)return false;setBadge('err','Sin confirmar en la nube');updateSyncInfo(err.message, 'load');scheduleSyncRecovery(err);return false;}
}

$('#accountForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('#accountEmail').value.trim(), password = $('#accountPassword').value, button = $('#btnSignIn');
  // El error queda junto a su campo y el foco va al primero que requiere corrección.
  const showErrors = errors => {
    for (const [id, msg] of errors){ $('#' + id).setAttribute('aria-invalid', String(!!msg)); $('#' + id + 'Error').textContent = msg; }
    const bad = errors.find(([, msg]) => msg); if (bad) $('#' + bad[0]).focus(); return !!bad;
  };
  if (button.disabled || showErrors([['accountEmail', /^\S+@\S+$/.test(email) ? '' : 'Escribe tu correo.'], ['accountPassword', password ? '' : 'Escribe tu contraseña.']])) return;
  button.disabled = true;
  try {
    const j = await cloudFetch('/auth/v1/token?grant_type=password', {email, password});
    await withSession(() => saveSession(j));
    $('#accountPassword').value = '';
    if (j.user.id !== account) return location.reload();
    updateSyncInfo(null); await startupSync();
  } catch(err){
    showErrors([['accountPassword', err.code === 'invalid_credentials' ? 'El correo o la contraseña no son correctos.' : err.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : err.status || err.retryable ? err.message : 'No se pudo iniciar sesión en este dispositivo.']]);
  } finally { button.disabled = false; }
};
// Borra de este dispositivo los datos de la cuenta, incluida la copia de la otra persona.
$('#btnSignOut').onclick = async () => {
  const button = $('#btnSignOut'); if (localTabChanged || button.disabled) return;
  button.disabled = true;
  try {
    clearTimeout(pushTimer);
    if (sessionActive() && navigator.onLine !== false){ await pushProfile(); if (sync.pending && !syncConflict()) await pushNow(); }
    const unsent = sync.pending || readSyncConfig().byProf?.p1?.pending || readProfiles().pending || syncConflict() || localRecovery;
    if (!(await ask(unsent ? {title:'¿Cerrar sesión y perder cambios?', msg:'Hay cambios que solo están en este dispositivo y se borrarán. Para conservarlos, cancela y sincroniza o exporta un respaldo.', ok:'Borrar y cerrar sesión'}
      : {title:'¿Cerrar sesión?', msg:'Se borrará la copia de este dispositivo. Tus datos siguen en la nube.', ok:'Cerrar sesión', danger:false, icon:'svg:user'}))) return;
    if (sessionActive()) await accessToken().then(token => cloudFetch('/auth/v1/logout?scope=local', {}, token)).catch(() => {});
    await withSession(() => {
      // Desde aquí esta pestaña ya no puede volver a escribir los datos borrados.
      localTabChanged = true;
      for (const key of Object.keys(window.localStorage)) if (key.includes('.u.' + account)) localData.remove(key);
      localData.remove(SESSION_KEY);
    });
    location.reload();
  } finally { button.disabled = false; }
};
$('#btnSyncPush').onclick = async () => {
  if (!syncOn()) return toast('Primero inicia sesión');
  changeSeq++; sync.pending=true;saveSync();
  const ok=await pushNow();toast(ok&&!sync.pending?'Datos confirmados en la nube':syncConflict()?'Revisa los cambios de ambos dispositivos':'Los cambios siguen pendientes de confirmación');
};
$('#btnSyncPull').onclick=async()=>{if(!syncOn())return toast('Primero inicia sesión');await startupSync();};
$('#syncAuto').addEventListener('change', e => { sync.auto = e.target.checked; saveSync(); resetSyncRecovery(); if (sync.auto && sync.pending) pushNow(); });
window.addEventListener('online', () => { resetSyncRecovery(); if (syncOn() && sync.auto) startupSync(); });
window.addEventListener('pagehide',()=>{if(saveLocal())saveSync();});
function markLocalTabChanged(){
 if(localTabChanged)return;
 localTabChanged=true;
 const dialog=document.createElement('dialog');dialog.className='sync-tab-dialog';dialog.innerHTML='<h3>Hay cambios en otra pestaña</h3><p>Esta pestaña quedó desactualizada y dejará de guardar. Puedes descargar su copia antes de cargar los datos nuevos.</p><div class="dlg-actions"><button type="button" class="btn" data-tab-copy>Descargar esta copia</button><button type="button" class="btn primary" data-tab-reload>Cargar datos nuevos</button></div>';document.body.append(dialog);dialog.oncancel=e=>e.preventDefault();dialog.querySelector('[data-tab-copy]').onclick=()=>download('presupuesto-pestana-'+todayISO()+'.json',JSON.stringify(state,null,2),'application/json');dialog.querySelector('[data-tab-reload]').onclick=()=>location.reload();dialog.showModal();setBadge('err','Cambios en otra pestaña');updateSyncInfo();
}
window.addEventListener('storage',e=>{
 if(e.key===SESSION_KEY){if((readSession()?.uid||'')!==account){localTabChanged=true;location.reload();}else renderAccount();return;}
 if(e.key===storeKey()&&e.newValue!==localStateRaw)markLocalTabChanged();
});
window.addEventListener('offline',()=>{setBadge('pending','Sin conexión');updateSyncInfo();});
$('#syncAuto').checked = sync.auto;
