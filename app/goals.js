// Presupuesto: goals.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Metas de ahorro ---------- */
const goalOut = g => (g.out || []).filter(w=>w.d<=todayISO()).reduce((a, w) => a + Number(w.a || 0), 0);
// Metas compartidas: la meta vive en los datos de quien la creó; ambos usuarios pueden aportar
const otherProfile = () => activeProfile === 'p1' ? 'p2' : 'p1';
let _oth = null;
function otherState(){
  if (_oth) return _oth.st;
  let st = null; try { const r = localData.readText(storeKey(otherProfile())); st = r ? cleanState(JSON.parse(r)) : null; } catch(e){}
  _oth = {st}; qMicro(() => { _oth = null; }); return st;
}
const foreignGoals = () => { const o = otherState(); return o ? (o.goals || []).filter(g => g.shared).map(g => Object.assign({}, g, {_foreign:true})) : []; };
const myGoals = () => state.goals.concat(foreignGoals());
const goalShared = g => !!g.shared && hasPartner();
const goalOwner = g => g._foreign ? otherProfile() : activeProfile;
// Aportes por persona (sin programados); el «ya ahorrado» inicial cuenta para quien creó la meta
function goalTxs(g){
  const mine = state.transactions.filter(t => t.goalId === g.id && !isPlanned(t)).map(t => ({t, who:activeProfile}));
  const o = g.shared ? otherState() : null;
  const theirs = o ? (o.transactions || []).filter(t => t.goalId === g.id && !(t.date > todayISO())).map(t => ({t, who:otherProfile()})) : [];
  return mine.concat(theirs);
}
function goalSplit(g){
  const by = {p1:0, p2:0}; goalTxs(g).forEach(x => by[x.who] += Number(x.t.amount) || 0);
  by[goalOwner(g)] += Number(g.initial || 0); return by;
}
const goalSaved = g => { const sp = goalSplit(g); return sp.p1 + sp.p2 - goalOut(g); };
const PRIO = {crit:{n:'Crítica', i:'flame', c:'var(--text)', r:0, h:'Lo primero: fondo de emergencia, deudas o pagos que no pueden esperar.'},
  high:{n:'Alta', i:'flag', c:'#f59e0b', r:1, h:'Importante; aporta apenas cubras las críticas.'},
  norm:{n:'Normal', i:'target', c:'var(--muted)', r:2, h:'Avanza a su ritmo.'},
  low:{n:'Baja', i:'clock', c:'var(--muted)', r:3, h:'Un gusto o deseo; puede esperar.'}};
const prioOf = g => PRIO[g.prio] ? g.prio : 'norm';
const goalsSorted = () => myGoals().map((g, i) => ({g, i})).sort((a, b) => (goalDone(a.g) - goalDone(b.g)) || (PRIO[prioOf(a.g)].r - PRIO[prioOf(b.g)].r) || a.i - b.i).map(x => x.g);
// Retiros de la meta, del más reciente al más antiguo. Los antiguos no tienen id: se identifican por su posición.
const goalOuts = g => `<ul class="goal-outs">${(g.out || []).map((w, i) => ({w, i})).sort((a, b) => b.w.d.localeCompare(a.w.d) || b.i - a.i).map(({w, i}) => `<li><span>${fmtDateLong(w.d)}${w.n ? ` · ${esc(w.n)}` : ''}</span><b>${fmt(w.a)}</b><button type="button" class="iconbtn" data-goal-out-del="${esc(g.id)}" data-out="${i}" title="Eliminar retiro" aria-label="${esc(L(`Eliminar retiro de ${fmt(w.a)} del ${fmtDateLong(w.d)}`, `Delete withdrawal of ${fmt(w.a)} from ${fmtDateLong(w.d)}`))}">${ic('trash-2')}</button></li>`).join('')}</ul>`;
const prioBadge = g => { const p = prioOf(g); return p === 'norm' || goalDone(g) ? '' : `<span class="prio" style="--pc:${PRIO[p].c}">${ic(PRIO[p].i)}${PRIO[p].n}</span>`; };
// Redondeado hacia abajo: 99.6 % no se muestra como 100 % si todavía falta dinero.
const goalPct = (saved, target) => Math.round(saved * 100) >= Math.round(target * 100) ? 100 : Math.max(0, Math.floor(saved / target * 100));
function goalDone(g){ return Number(g.target)>0&&Math.round(goalSaved(g)*100)>=Math.round(Number(g.target)*100); }
// «4 meses» del 21 dic al 15 abr: los que faltan de verdad, no cuántos meses toca el calendario.
const goalMonths = date => BudgetFinance.monthsUntil(todayISO(), date).months;
const goalTimeLeft = date => { const {days, months} = BudgetFinance.monthsUntil(todayISO(), date); return days < 0 ? '' : days < 30 ? (days === 0 ? L('vence hoy', 'due today') : L(`${days} ${days === 1 ? 'día' : 'días'}`, `${days} day${days === 1 ? '' : 's'}`)) : L(`${months} ${months === 1 ? 'mes' : 'meses'}`, `${months} month${months === 1 ? '' : 's'}`); };
const monthsBetween = (a, b) => { const [y1,m1] = a.split('-').map(Number), [y2,m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
// Categoría de gasto de ahorro (por nombre o ícono): sus gastos pueden ir a una meta
function renderGoals(){
  const grid = $('#goalsGrid');
  if (!myGoals().length){
    grid.innerHTML = `<div class="card" style="grid-column:1/-1"><div class="empty es"><div class="empty-ic">${ic('piggy-bank')}</div><div class="es-t">Crea tu primera meta: fondo de emergencia, viaje, laptop…</div><button class="btn sm" data-goal-new>${ic('plus')} Nueva meta</button></div></div>`;
    if (activeTab() === 'goals') updateCreationControls();
    return;
  }
  const tm = thisMonth(), sorted = goalsSorted(), doneOpen = grid.querySelector('.goal-done-group')?.open;
  const openDetails = new Set([...grid.querySelectorAll('.goal-card[open]')]
    .filter(card => card._disclosure?.open !== false).map(card => card.dataset.goalDetail));
  const cards = sorted.map((g, index) => {
    const saved = goalSaved(g), target = Number(g.target) || 0, pct = target > 0 ? Math.max(0, Math.min(saved / target * 100, 100)) : 0, rem = Math.max(0, target - saved);
    const completed=goalDone(g);
    const gx = goalTxs(g), monthAmt = sum(gx.filter(x => x.t.date.slice(0, 7) === tm).map(x => x.t));
    // Los datos de planificación quedan disponibles en el detalle de la meta.
    const stat = (k, v, cls = '') => `<div class="gs"><span>${k}</span><b class="${cls}">${v}</b></div>`;
    let stats = '';
    if (!completed) {
      const expired=g.deadline&&g.deadline<todayISO(),ml=g.deadline&&!expired?goalMonths(g.deadline):0;
      // Ritmo: promedio mensual de los últimos 3 meses (incluye este), o desde el primer aporte si es más reciente.
      const first = gx.reduce((m, x) => x.t.date < m ? x.t.date : m, todayISO()).slice(0, 7), span = Math.min(3, monthsBetween(first, tm) + 1);
      const pace = sum(gx.filter(x => x.t.date.slice(0, 7) > shiftMonth(tm, -span)).map(x => x.t)) / span;
      let eta = '';
      if (pace > 0 && rem <= pace) eta = `<div class="goal-eta ok">${ic('check')} Casi lista: con un aporte de ${fmt(rem)} la completas</div>`;
      else if (pace > 0){
        const n = Math.ceil(rem / pace), when = shiftMonth(tm, n), w = L(monthLong(when).toLowerCase(), monthLong(when));
        const late = g.deadline && when > g.deadline.slice(0, 7) ? monthsBetween(g.deadline.slice(0, 7), when) : 0;
        eta = late ? `<div class="goal-eta warn">${ic('clock')} Si mantienes tu promedio, llegarías en ${w}, después de la fecha objetivo</div>`
                   : `<div class="goal-eta ok">${ic('trending-up')} Si mantienes tu promedio, llegarías en ${w}</div>`;
      } else eta = `<div class="goal-eta">${ic('clock')} Sin aportes en los últimos 3 meses</div>`;
      stats = eta + `<div class="goal-stats">${g.deadline ? (ml > 0 ? stat('Ahorra al mes', fmt(rem / ml)) : stat('Plazo', 'Vencido', 'neg')) : ''}${stat('Este mes', fmt(monthAmt))}</div>`;
    }
    // Compartida: quién la creó y cuánto aportó cada uno
    const owner = profOf(goalOwner(g)), other = profOf(goalOwner(g) === 'p1' ? 'p2' : 'p1'), sp = goalSplit(g), spT = sp.p1 + sp.p2;
    const share = goalShared(g) ? `<div class="goal-split"><div class="small muted">Aportes por persona</div><div class="gsp-leg">${profiles.list.map(pr => `<span>${avatarBox(pr, 'xs')}${esc(pr.name)} <b>${fmt(sp[pr.id])}</b>${spT > 0 ? ` <em>${Math.round(sp[pr.id] / spT * 100)}%</em>` : ''}</span>`).join('')}</div></div>` : '';
    const shareTag = goalShared(g) ? `<span class="share-tag">${ic('users')}${g._foreign ? L('De ','From ') + esc(owner.name) : L('Con ','With ') + esc(other.name)}</span>` : '';
    const withdrawn=goalOut(g),withdrawal=withdrawn?`<div class="goal-out">${ic('hand-coins')} ${g._foreign?esc(owner.name)+' retiró':'Retiraste'} ${fmt(withdrawn)} en total</div>`+(g._foreign?'':goalOuts(g)):'';
    const timeLeft = g.deadline && !completed ? goalTimeLeft(g.deadline) : '';
    const deadline = g.deadline ? `Hasta el ${fmtDateLong(g.deadline)}${timeLeft ? ` · ${timeLeft}` : ''}` : 'Sin fecha límite';
    const segments = goalShared(g) && spT > 0
      ? profiles.list.map((pr, i) => sp[pr.id] > 0 ? `<i style="width:${pct * sp[pr.id] / spT}%${i ? ';background:color-mix(in srgb,var(--savings-chart) 50%,var(--surface))' : ''}"></i>` : '').join('')
      : `<i style="width:${pct}%"></i>`;
    const detailKey = goalOwner(g) + ':' + g.id;
    return `<details class="card goal-card${completed ? ' completed' : ''}" data-goal-detail="${esc(detailKey)}"${openDetails.has(detailKey) ? ' open' : ''}>
      <summary>
        <span class="ico" style="background:${soft(g.color)}">${iconHTML(g.icon, g.color)}</span>
        <span class="goal-summary-copy"><b>${esc(g.name)}${goalShared(g) ? ic('users') : ''}</b><span class="goal-amt"><strong>${fmt(saved)}</strong> <span class="muted">de ${fmt(target)}</span></span></span>
        <span class="goal-pct">${target > 0 ? goalPct(saved, target) : 0}%</span>${ic('chevron-down')}
        <span class="goal-progress" aria-hidden="true"><span>${segments}</span></span>
        ${completed ? '' : `<span class="goal-foot"><span>Faltan <b>${fmt(rem)}</b></span><span>${deadline}</span></span><button type="button" class="btn goal-add" data-goal-add="${esc(g.id)}" aria-label="${esc(L('Aportar a ', 'Contribute to ') + g.name)}">${ic('plus')} Aportar</button>`}
      </summary>
      <div class="goal-detail">
        <div class="goal-meta small muted">${shareTag}${prioBadge(g)}<span class="goal-deadline">${deadline}</span></div>
        ${completed ? `<p class="goal-done">${ic('check')} Meta cumplida</p>` : `<p class="goal-remaining">Faltan <b>${fmt(rem)}</b></p>`}
        ${stats}${share}${withdrawal}
        <div class="goal-btns">${saved > 0 && !g._foreign ? `<button class="btn ghost" data-goal-out="${esc(g.id)}">${ic('hand-coins')} Retirar</button>` : ''}
          ${g._foreign ? '' : `<button class="iconbtn" data-goal-edit="${esc(g.id)}" aria-label="Editar meta" title="Editar meta">${ic('pencil')}</button>`}</div>
      </div>
    </details>`;
  });
  const activeCount = sorted.findIndex(goalDone), split = activeCount < 0 ? sorted.length : activeCount;
  if (activeTab() === 'goals') updateCreationControls();
  grid.innerHTML = (split ? `<div class="goals-grid">${cards.slice(0, split).join('')}</div>` : '')
    + (split < cards.length ? `<details class="goal-done-group"${doneOpen?' open':''}><summary>${ic('check')} ${split===0?'Todas tus metas están cumplidas':'Metas cumplidas'} <span>${cards.length-split}</span>${ic('chevron-down')}</summary><div class="goals-grid">${cards.slice(split).join('')}</div></details>` : '');
}
const goalDialog = $('#goalDialog'); let goalEdit = null, gIcon = 'svg:target', gColor = '#10b981', gPrio = 'norm';
function paintPrio(){ $('#gPrio').innerHTML = Object.entries(PRIO).map(([k, v]) => `<button type="button" data-prio="${k}" class="${k === gPrio ? 'active' : ''}" style="--pc:${v.c}">${ic(v.i)}${v.n}</button>`).join(''); $('#gPrioHint').textContent = PRIO[gPrio].h; }
$('#gPrio').addEventListener('click', e => { const b = e.target.closest('[data-prio]'); if (!b) return; gPrio = b.dataset.prio; paintPrio(); });
function paintGoalIcon(){ const b = $('#gIcon'); b.innerHTML = iconHTML(gIcon, gColor); b.style.background = soft(gColor); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
// Cuánto ahorrar al mes con los datos del formulario; el mismo cálculo que «Ahorra al mes» en la tarjeta.
function paintGoalPlan(){
  const target = parseAmount($('#gTarget').value) || 0, initial = parseAmount($('#gInitial').value) || 0, date = $('#gDeadline').value, g = goalEdit && state.goals.find(x => x.id === goalEdit);
  const left = target - initial - (g ? goalSaved(g) - (Number(g.initial) || 0) : 0), months = date && date >= todayISO() ? goalMonths(date) : 0;
  $('#gPlan').textContent = date && !months ? 'La fecha ya pasó.' : !(target > 0) || !date ? 'Con un monto y una fecha verás cuánto ahorrar al mes.'
    : left <= 0 ? 'Ya tienes el monto completo.' : months === 1 ? `Ahorra ${fmt(left)} este mes.` : `Ahorra ${fmt(left / months)} al mes durante ${months} meses.`;
}
for (const type of ['input', 'change']) $('#goalForm').addEventListener(type, paintGoalPlan);
function openGoal(id){
  const g = id ? state.goals.find(x => x.id === id) : null; goalEdit = g ? g.id : null;
  gIcon = g ? g.icon : 'svg:target'; gColor = g ? g.color : PALETTE[(state.goals.length + 2) % PALETTE.length];
  $('#goalTitle').textContent = g ? 'Editar meta' : 'Nueva meta';
  $('#gName').value = g ? g.name : ''; $('#gTarget').value = amountGrouped(g?.target);
  $('#gInitial').value = amountGrouped(g?.initial); $('#gDeadline').value = (g && g.deadline) || '';
  $('#goalDelete').style.display = g ? '' : 'none';
  gPrio = g ? prioOf(g) : 'norm'; paintPrio(); $('#gMore').open = !!g?.initial || gPrio !== 'norm'; paintGoalPlan();
  $('#gShared').checked = !!(g && g.shared); $('#gShared').closest('.share-field').hidden = !hasPartner(); $('#gSharedLbl').textContent = 'Compartir con ' + profOf(otherProfile()).name;
  paintGoalIcon(); goalDialog.showModal(); setTimeout(() => $('#gName').focus(), 50);
}
$('#gIcon').onclick = () => openIcon(ic => { gIcon = ic; paintGoalIcon(); }, {color:gColor, soft:true, themeColor: curThemeColorGoal(goalEdit), onColor: col => { gColor = col; paintGoalIcon(); }}, gIcon);
$('#goalForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#gName').value.trim(), target = parseAmount($('#gTarget').value);
  if (!name) return fieldError($('#gName'), 'Ponle un nombre a la meta');
  const targetIssue = amountError($('#gTarget'), 'Ingresa el monto objetivo'), initialIssue = amountError($('#gInitial'), '');
  if (targetIssue) return fieldError($('#gTarget'), targetIssue);
  if (initialIssue) return fieldError($('#gInitial'), initialIssue);
  const data = {name, target, initial: parseAmount($('#gInitial').value) || 0, deadline: $('#gDeadline').value || '', icon:gIcon, color:gColor, prio:gPrio, shared:$('#gShared').checked || undefined};
  const previous = goalEdit && state.goals.find(g => g.id === goalEdit);
  if (goalEdit && !previous) return toast('⚠️ La meta ya no está disponible.');
  const otherContribution = previous?.shared && !data.shared ? goalSplit(previous)[otherProfile()] : 0;
  const otherName = profOf(otherProfile()).name;
  let createdId = '';
  if (!saveChange(() => {
    if (previous) Object.assign(previous, data);
    else { createdId = uid(); state.goals.push({id:createdId, created:Date.now(), ...data}); }
  }, goalDialog)) return;
  goalDialog.close(); renderAll(); toast(goalEdit ? 'Meta actualizada' : 'Meta creada');
  const card = createdId && [...document.querySelectorAll('#tab-goals [data-goal-detail]')].find(el => el.dataset.goalDetail.endsWith(':' + createdId));
  if (card){ markSaved(card); if (document.documentElement.dataset.motionInput !== 'keyboard' && card.getBoundingClientRect().top > innerHeight - 80) card.scrollIntoView({block:'center', behavior:reduceMotion()?'instant':'smooth'}); }
  if (otherContribution > 0) setTimeout(() => toast(`Los aportes de ${otherName} (${fmt(otherContribution)}) dejan de sumarse a esta meta`, {icon:'users'}), 400);
});
$('#goalDelete').onclick = async () => {
  const g = state.goals.find(x => x.id === goalEdit), profile = activeProfile; if (!g) return;
  if (!(await ask({title:`¿Eliminar «${g.name}»?`, msg:'Los aportes registrados se mantienen como movimientos, pero ya no estarán asociados a la meta.', icon:g.icon, iconColor:g.color}))) return;
  const index = state.goals.findIndex(x => x.id === g.id), linked = new Set(state.transactions.filter(t => t.goalId === g.id).map(t => t.id));
  if (activeProfile !== profile || !saveChange(() => {
    state.goals = state.goals.filter(x => x.id !== g.id);
    state.transactions.forEach(t => { if (t.goalId === g.id) delete t.goalId; });
  }, goalDialog)) return;
  goalDialog.close(); renderAll();
  offerRestore('Meta eliminada', 'Meta restaurada', () => {
    if (state.goals.some(x => x.id === g.id)) return false;
    state.goals.splice(index, 0, g);
    state.transactions.forEach(t => { if (linked.has(t.id) && !t.goalId) t.goalId = g.id; });
  });
};
$('#btnNewGoal').onclick = () => openGoal();
$('#goalsGrid').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-goal-new')) openGoal();
  if (b.dataset.goalEdit) openGoal(b.dataset.goalEdit);
  if (b.dataset.goalOut) openWithdraw(b.dataset.goalOut);
  if (b.dataset.goalOutDel) deleteWithdrawal(b.dataset.goalOutDel, Number(b.dataset.out));
  if (b.dataset.goalAdd){
    const g = myGoals().find(x => x.id === b.dataset.goalAdd);
    if (g) openTx(null, {type:'expense', goalId:g.id, desc:'Aporte: ' + g.name, contribution:true});
  }
});

function deleteWithdrawal(id, index){
  const g = state.goals.find(x => x.id === id), w = g?.out?.[index];
  if (!w || !saveChange(() => { g.out = g.out.toSpliced(index, 1); })) return;
  renderAll(); $(`[data-goal-out="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
  offerRestore('Retiro eliminado', 'Retiro restaurado', () => {
    const goal = state.goals.find(x => x.id === id); if (!goal) return false;
    goal.out = (goal.out || []).toSpliced(index, 0, w);
  });
}
// Retirar dinero de una meta: se descuenta de lo ahorrado (no cuenta como ingreso ni gasto del mes)
let wdGoalId = null;
function openWithdraw(id){
  const g = state.goals.find(x => x.id === id); if (!g) return; wdGoalId = id;
  $('#wdTitle').textContent = 'Retirar de «' + g.name + '»';
  $('#wdHint').textContent = `Tienes ${fmt(goalSaved(g))} ahorrados en esta meta. Lo que retires se descuenta de su avance.`;
  $('#wdAmount').value = ''; $('#wdAmount').max = (Math.round(goalSaved(g) * 100) / 100).toFixed(2); $('#wdDate').max = todayISO(); $('#wdDate').value = todayISO(); $('#wdNote').value = '';
  $('#wdDialog').showModal(); setTimeout(() => $('#wdAmount').focus(), 50);
}
$('#wdForm').addEventListener('submit', e => {
  e.preventDefault();
  const g = state.goals.find(x => x.id === wdGoalId), profile = activeProfile;
  if (!g) return toast('⚠️ La meta ya no está disponible.');
  const date = $('#wdDate').value || todayISO();
  if (date > todayISO()) return fieldError($('#wdDate'), 'El retiro debe tener fecha de hoy o anterior');
  // Céntimos enteros: el saldo mostrado, el máximo del campo y esta validación coinciden.
  const cents = Math.round(parseAmount($('#wdAmount').value) * 100), haveCents = Math.round(goalSaved(g) * 100), a = cents / 100;
  const issue = cents > haveCents ? '' : amountError($('#wdAmount'));
  if (issue) return fieldError($('#wdAmount'), issue);
  if (cents > haveCents) return fieldError($('#wdAmount'), `Solo tienes ${fmt(haveCents / 100)} en esta meta`);
  const w = {id:uid(), d:date, a, n:$('#wdNote').value.trim()};
  if (!saveChange(() => { g.out = [...(g.out || []), w]; }, $('#wdDialog'))) return;
  $('#wdDialog').close(); renderAll();
  toast(`Retiraste ${fmt(a)} de «${g.name}»`, {icon:'hand-coins', action:'Deshacer', onAction: () => {
    if (activeProfile !== profile) return;
    const goal = state.goals.find(x => x.id === g.id);
    if (goal && saveChange(() => { goal.out = (goal.out || []).filter(x => x.id !== w.id); })) renderAll();
  }});
});
// Tras el redibujo, el foco vuelve a la tarjeta de la meta.
$('#wdDialog').addEventListener('close', () => {
  const id = CSS.escape(wdGoalId || '');
  if (id) requestAnimationFrame(() => {
    if (document.activeElement !== document.body) return;
    const button = $(`[data-goal-out="${id}"]`) || $(`[data-goal-add="${id}"]`) || $(`[data-goal-edit="${id}"]`);
    (button?.closest('details:not([open])')?.querySelector('summary') || button)?.focus({preventScroll:true});
  });
});

// ---------- Cierre de mes: al empezar un mes nuevo, cómo te fue en el anterior ----------
function maybeMonthClose(){
  const cy=cycleEnabled(),tm = cy?cycleMonthForDate():thisMonth(), pm = shiftMonth(tm, -1), dialog = $('#closeDialog'),closeKey=cy?cycleBudgetKey(tm):tm;
  if (bothMode || document.querySelector('dialog[open]') || state.settings.lastClose === closeKey || !state.settings.onboarded && !state.transactions.length) return;
  const txs = cy?cycleTx(pm):txOfMonth(pm); if (!txs.length){ state.settings.lastClose = closeKey; return save(); }
  const inc = sum(txs.filter(t => t.type === 'income')), exp = spendSum(txs), bExp = planSpendTotal(pm, cy), sv = cy?cycleSavings(pm):savingsOf(pm), cash = cy?cycleBalance(pm):balanceOfMonth(pm);
  const result = cash.result, positive = result > .005;
  $('#clTitle').textContent = cy?'Cierre del ciclo':'Cierre de ' + monthLong(pm).toLowerCase();
  const row = (l,v,neg) => `<li><span>${l}</span><b${neg ? ' class="neg"' : ''}>${v}</b></li>`;
  $('#clBody').innerHTML = `<p class="cl-context">${esc(profOf(activeProfile).name)} · ${cy?cycleLabel(pm):"Movimientos registrados de "+monthLong(pm).toLowerCase()}</p>
    <div class="cl-hero"><span>Resultado ${cy?"del ciclo":"del mes"}</span><b${result < -.005 ? ' class="neg"' : ''}>${fmt(result)}</b><span>${result < -.005 ? 'Los gastos superaron los ingresos del período.' : positive ? 'Ingresos menos gastos registrados.' : 'Ingresos y gastos en equilibrio.'}</span></div>
    <ul class="cl-summary" aria-label="Balance del mes">
      ${row('Ingresos',fmt(inc))}${row('Gastos',fmt(exp))}${row(saveMode() === 'set' ? 'Ahorro separado' : 'Ahorro del mes',fmt(sv.saved),sv.saved < 0)}
      ${row('Saldo anterior',fmt(cash.previous),cash.previous < 0)}${row('Saldo al cierre',fmt(cash.total),cash.total < 0)}
      ${row('Presupuesto',bExp <= 0 ? 'Sin definir' : Math.abs(exp-bExp)<.005 ? 'Completo' : exp > bExp ? fmt(exp-bExp) + ' de exceso' : fmt(bExp-exp) + ' disponibles',bExp > 0 && exp > bExp + .005)}
      ${sv.pct ? row(`Meta de ahorro · ${sv.pct}%`,sv.base <= 0 ? 'Sin ingresos' : sv.saved >= sv.target-.005 ? 'Cumplida' : 'Faltan ' + fmt(sv.target-sv.saved)) : ''}
    </ul>`;
  dialog.dataset.month = pm;dialog.dataset.cycle=String(cy);dialog.querySelector('[data-cl=an]').textContent=cy?'Ver presupuesto':'Ver análisis';
  dialog.showModal();
  state.settings.lastClose = closeKey; save();
}
$('#closeDialog').addEventListener('click', e => { if (e.target.closest('[data-cl=an]')){ const m = $('#closeDialog').dataset.month; $('#closeDialog').close(); showTab($('#closeDialog').dataset.cycle==='true'?'budget':'analysis'); goMonth(m); } });
// Si había otro formulario abierto al iniciar, mostrar el resumen cuando termine.
document.addEventListener('close', e => { if (e.target instanceof HTMLDialogElement && e.target.id !== 'closeDialog') setTimeout(maybeMonthClose, 250); }, true);
