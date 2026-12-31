// Presupuesto: data.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Datos ---------- */
function download(name, content, type){
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], {type})); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('#btnExport').onclick = () => download(`presupuesto-respaldo-${todayISO()}.json`, JSON.stringify(state, null, 2), 'application/json');
function validateBackup(d){
  validateStateData(d);return cleanState(JSON.parse(JSON.stringify(d)));
}
function importBackup(d){
  if(localTabChanged)throw new Error('Recarga antes de importar: otra pestaña cambió los datos');
  const candidate=validateBackup(d),previous=state,previousSnap=_snapRec,previousDone=_doneSet,normalSave=save;
  candidate.budgets??={};candidate.settings??={methods:[]};candidate.recurring??=[];candidate.goals??=[];
  // Un respaldo anterior a 1.10.255 no trae la lista de compras: se conserva la actual en lugar de vaciarla.
  candidate.shopping??=previous.shopping;candidate.shopLists??=previous.shopLists;
  try{
    state=candidate;_txIdx=null;_doneSet=null;
    // Comprobar todas las vistas antes de persistir o programar una subida.
    save=()=>true;
    migrateVec();for(const view of Object.values(VIEWS))view();renderAll();
    save=normalSave;_snapRec=previousSnap;stampChanges();state.updatedAt=Date.now();
    localData.writeText(storeKey()+'.beforeImport',JSON.stringify(previous));
    if(!saveLocal())throw new Error('No se pudo guardar el respaldo en este dispositivo');
  }catch(err){
    save=normalSave;state=previous;_snapRec=previousSnap;_doneSet=previousDone;_txIdx=null;
    try{renderAll();}catch(renderError){reportBootError(renderError.message);}
    throw err;
  }
  schedulePush();return true;
}
// El aviso ofrece volver a los datos de antes mientras no haya cambios posteriores que se perderían.
function offerUndo(message,previous){
  const profile=activeProfile,stamp=state.updatedAt;
  toast(message,{icon:'undo-2',action:'Deshacer',onAction:()=>{
    if(activeProfile!==profile||localTabChanged||state.updatedAt!==stamp)return toast('⚠️ No se pudo deshacer: los datos cambiaron después.');
    try{importBackup(previous);toast('Datos recuperados');}
    catch(err){toast('⚠️ No se pudo deshacer: '+err.message);}
  }});
}
// Borrado con «Deshacer»: `restore` repone solo lo quitado (false si ya está) y respeta lo hecho después.
function offerRestore(message, restored, restore){
  const profile=activeProfile;
  toast(message,{icon:'trash-2',action:'Deshacer',onAction:()=>{
    if(activeProfile!==profile||!saveChange(restore))return;
    renderAll();toast(restored,{icon:'undo-2'});
  }});
}
$('#btnImport').onclick = () => $('#fileImport').click();
$('#fileImport').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async () => {
    try{
      const d = validateBackup(JSON.parse(r.result));
      if (!(await ask({title:'¿Importar este respaldo?', msg:`Reemplazará los datos actuales por los del archivo (${d.transactions.length} movimientos).`, ok:'Importar', danger:false, icon:'📥'}))){ e.target.value = ''; return; }
      const previous=SyncCore.clone(state);importBackup(d);offerUndo('Respaldo importado',previous);
    }catch(err){ toast('⚠️ No se pudo importar el archivo: '+err.message+'. Elige un respaldo .json exportado desde esta app.'); }
    e.target.value = '';
  };
  r.readAsText(f);
});
$('#btnCsv').onclick = () => {
  // Un texto que empieza con = + - @ se abriría como fórmula en Excel/Sheets.
  const q = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g,'""')}"`; };
  const rows = [['Fecha','Tipo','Categoría','Descripción','Método','Monto'].map(tr)].concat(
    [...state.transactions].sort((a,b) => a.date.localeCompare(b.date)).map(t => [t.date, tr(t.type==='income'?'Ingreso':isSavingTx(t)?'Ahorro':'Gasto'), tr(getCat(t.catId).name), t.desc, t.method, t.amount]));
  download(`movimientos-${todayISO()}.csv`, '\ufeff' + rows.map(r => r.map(q).join(';')).join('\n'), 'text/csv');
};
$('#btnWipe').onclick = async () => {
  const profile = activeProfile;
  if (!(await ask({title:'¿Eliminar movimientos y presupuestos?', msg:'Se borrarán también en la nube si está conectada. Se conservan tus categorías, metas, lista de compras y ajustes. Te recomiendo exportar un respaldo antes.', ok:'Eliminar', icon:'🧹'}))) return;
  const previous = SyncCore.clone(state);
  if (activeProfile !== profile || !saveChange(() => {
    state.transactions = []; state.budgets = {};
    for (const c of state.categories) delete c.defaultBudget;
    if (state.settings.budgetCycle) delete state.settings.budgetCycle.defaults;
    // Sin sus aportes, un retiro dejaría la meta en negativo.
    for (const g of state.goals) delete g.out;
  })) return;
  renderAll(); offerUndo('Datos borrados', previous);
};
/* ---------- Versiones anteriores de la nube ---------- */
const versionsDialog = $('#versionsDialog'), versionsBody = $('#versionsBody');
const VERSIONS_PAGE = 10;
const versionDate = at => new Date(at).toLocaleString(LOCALE, {weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const versionCount = n => n === 1 ? L('1 movimiento', '1 transaction') : L(`${n} movimientos`, `${n} transactions`);
let versions = [], versionsShown = VERSIONS_PAGE;
function renderVersions(){
  versionsBody.innerHTML = `<ul class="version-list">${versions.slice(0, versionsShown).map((v, i) => `<li><span><b>${esc(versionDate(v.savedAt))}</b><small>${esc(versionCount(v.count))}</small></span>${i ? `<button type="button" class="btn sm" data-version="${i}" aria-label="${esc(L('Restaurar la versión del ', 'Restore the version from ') + versionDate(v.savedAt))}">Restaurar</button>` : '<span class="muted small">Actual</span>'}</li>`).join('')}</ul>${versions.length > versionsShown ? '<button type="button" class="btn" data-versions-more>Ver más</button>' : ''}`;
}
$('#btnVersions').onclick = async () => {
  versions = []; versionsShown = VERSIONS_PAGE;
  versionsBody.innerHTML = '<p class="muted" role="status">Consultando la nube…</p>';
  versionsDialog.showModal();
  let message = 'Todavía no hay versiones guardadas en la nube.';
  try { versions = (await rpc('list_versions')).versions; }
  catch(err){ message = err.status === 404 ? 'Esta función todavía no está disponible en la nube.' : err.message; }
  if (versions.length) renderVersions(); else versionsBody.innerHTML = `<p class="muted" role="status">${esc(message)}</p>`;
};
versionsBody.addEventListener('click', async e => {
  if (e.target.closest('[data-versions-more]')){
    const next = versionsShown; versionsShown += VERSIONS_PAGE; renderVersions();
    versionsBody.querySelector(`[data-version="${next}"]`)?.focus(); return;
  }
  const button = e.target.closest('[data-version]'); if (!button || button.disabled) return;
  const version = versions[button.dataset.version];
  if (!(await ask({title:'¿Restaurar esta versión?', msg:L(`Tus datos volverán a como estaban el ${versionDate(version.savedAt)} (${versionCount(version.count)}). Podrás deshacerlo.`, `Your data will go back to how it was on ${versionDate(version.savedAt)} (${versionCount(version.count)}). You can undo it.`), ok:'Restaurar', danger:false, icon:'svg:undo-2'}))) return;
  button.disabled = true;
  try {
    const {data} = await rpc('load_version', {version:version.rev});
    const previous = SyncCore.clone(state), restored = otherStateFromRemote('p1', data, state);
    // Se conserva el registro de cambios vigente: la restauración se sincroniza como una edición más.
    Object.assign(restored, {rev:state.rev, meta:previous.meta, shopping:data.shopping || state.shopping, shopLists:data.shopLists || state.shopLists});
    importBackup(restored); versionsDialog.close(); offerUndo('Versión restaurada', previous);
  } catch(err){ toast('⚠️ No se pudo restaurar la versión: ' + err.message); }
  finally { button.disabled = false; }
});
