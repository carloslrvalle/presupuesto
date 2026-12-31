// Presupuesto: analysis.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Análisis ---------- */
let chYear, analysisData, analysisSelectedMonth='', analysisDetailPeriod='', analysisChartMode='month', analysisMetric='income';
const mobileAnalysis=()=>matchMedia('(max-width:700px)').matches;
const MONTHS_ES = MONTHS_SHORT;
const tableAmount = new Intl.NumberFormat('es-PE',{maximumFractionDigits:2});
const fmt0 = n => n ? tableAmount.format(n) : '–';
const ANALYSIS_METRICS={
  income:{className:'k-inc',label:'Ingresos',title:'Ingresos mes a mes',color:'--income-chart',help:'Ingresos registrados; no incluye cobros programados.'},
  expense:{className:'k-exp',label:'Gastos',title:'Gastos mes a mes',color:'--expense-chart',help:'Gastos registrados, sin contar lo que separas como ahorro; no incluye pagos programados.'},
  savings:{className:'k-save',label:'Ahorro',title:'Ahorro mes a mes',color:'--savings-chart',help:'Ahorro de cada mes según la forma de ahorro que elegiste.'},
  rate:{className:'k-save',label:'Tasa de ahorro',title:'Tasa de ahorro mes a mes',color:'--savings-chart',help:'Ahorro sobre los ingresos del mes. Sin ingresos, no hay tasa.'}
};
const ANALYSIS_ACCUMULATED = {
  income:{title:'Ingresos acumulados',help:'Suma de los ingresos registrados desde enero hasta el mes seleccionado.'},
  expense:{title:'Gastos acumulados',help:'Suma de los gastos registrados desde enero hasta el mes seleccionado.'},
  savings:{title:'Ahorro acumulado',help:'Suma del ahorro desde enero hasta el mes seleccionado, según la forma de ahorro elegida.'},
  rate:{title:'Tasa de ahorro acumulada',help:'Ahorro acumulado dividido entre ingresos acumulados desde enero hasta el mes seleccionado. Sin ingresos acumulados, no hay tasa.'}
};
const analysisPercent=value=>value==null?'—':Number(value).toLocaleString('es-PE',{maximumFractionDigits:1,minimumFractionDigits:1})+'%';
const analysisFormat=value=>value==null?(analysisMetric==='rate'?'Sin ingresos':'Sin datos'):analysisMetric==='rate'?analysisPercent(value):fmt(value);
function analysisValues(){
  const data = analysisData;
  if (analysisChartMode === 'total') return data.cumulative[analysisMetric];
  if (analysisMetric === 'income') return data.tot.map(month => month.inc);
  if (analysisMetric === 'expense') return data.tot.map(month => month.exp);
  return analysisMetric === 'rate' ? data.rates : data.bal;
}
function analysisMonthlyValue(month){
  const d=analysisData,index=d?.months.indexOf(month)??-1;
  if(index>=0)return analysisMetric==='income'?d.tot[index].inc:analysisMetric==='expense'?d.tot[index].exp:analysisMetric==='rate'?d.rates[index]:d.bal[index];
  const tx=txOfMonth(month),income=sum(tx.filter(t=>t.type==='income'));
  return analysisMetric==='income'?income:analysisMetric==='expense'?spendSum(tx):analysisMetric==='rate'?(income?savingsOf(month).saved/income*100:null):savingsOf(month).saved;
}
function analysisDisplayValue(month){
  if (analysisChartMode !== 'total') return analysisMonthlyValue(month);
  const index = analysisData.months.indexOf(month);
  if (index < 0) return analysisMetric === 'rate' ? null : 0;
  return analysisData.cumulative[analysisMetric][index];
}
function analysisPreviousLabel(month){
  // En el teléfono «Mes anterior · Noviembre 2025» ocupa dos líneas; debajo ya dice «vs. mes anterior».
  if (analysisChartMode !== 'total') return (mobileLayout.matches ? '' : 'Mes anterior · ')+monthLong(shiftMonth(month,-1));
  return month.endsWith('-01') ? 'Inicio de '+month.slice(0,4) : 'Hasta '+monthLong(shiftMonth(month,-1));
}
function analysisCumulativeSeries(totals, savings, available){
  let income = 0, expense = 0, saved = 0;
  const series = {income:[], expense:[], savings:[], rate:[]};
  totals.forEach((month, index) => {
    income += month.inc;
    expense += month.exp;
    saved += savings[index];
    const hasData = available[index] != null;
    series.income.push(hasData ? income : null);
    series.expense.push(hasData ? expense : null);
    series.savings.push(hasData ? saved : null);
    series.rate.push(hasData && income > 0 ? saved / income * 100 : null);
  });
  return series;
}
function analysisChange(current,previous){
  if(current==null||previous==null)return 'Sin base comparable';
  const difference=current-previous;if(Math.abs(difference)<.005)return 'Sin cambio';
  if(analysisMetric==='rate')return (difference>0?'↑ ':'↓ ')+Math.abs(difference).toFixed(0)+' pts';
  if(Math.abs(previous)<.005)return 'Sin base previa';
  const ratio=Math.abs(difference)/Math.abs(previous)*100;
  return (difference>0?'↑ ':'↓ ')+deltaPct(ratio);
}
function analysisThrough(month,day){
  const end=dateFor(month,day), tx=txOfMonth(month).filter(t=>t.date<=end);
  if(analysisMetric==='income')return sum(tx.filter(t=>t.type==='income'));
  if(analysisMetric==='expense')return spendSum(tx);
  const savings=BudgetFinance.savings(tx,{
    savingIds:savingCategoryIds(),
    mode:saveMode(),pct:savePctOf(month)
  });
  return analysisMetric==='rate'?savings.rate:savings.saved;
}
function renderYearReadout(){
  const el=$('#yearReadout'),data=analysisData;if(!data||data.first<0){el.innerHTML='';return;}
  const month=analysisSelectedMonth, previousMonth=shiftMonth(month,-1), inProgress=month===thisMonth();
  el.dataset.metric = analysisMetric;
  const matched=inProgress&&analysisChartMode==='month', today=Number(todayISO().slice(8)), day=matched?Math.min(today,daysIn(previousMonth)):null;
  const months=data.months.filter((value,j)=>value===month||data.cum[j]!=null);
  // El mes en curso llega hasta hoy, como en el gráfico; solo el anterior se corta al mismo día.
  const current=analysisDisplayValue(month);
  const previous=matched?analysisThrough(previousMonth,day):analysisDisplayValue(previousMonth);
  const range=matched?day<today?L(`Hasta el ${today}; ${monthLong(previousMonth).toLowerCase()} completo`,`Through day ${today}; all of ${monthLong(previousMonth)}`):`Del 1 al ${day} de cada mes`:inProgress?`Hasta el ${fmtDateLong(todayISO())}`:'';
  const change=analysisChange(current,previous),difference=current!=null&&previous!=null?current-previous:0,tone=Math.abs(difference)<.005?'neutral':((difference>0)===(analysisMetric==='expense')?'bad':'good');
  const cumulative = analysisChartMode==='total', label = ANALYSIS_METRICS[analysisMetric].label;
  const currentLabel = cumulative ? (analysisMetric==='rate'?'Tasa acumulada':'Acumulado') : label;
  const changeHelp = analysisMetric==='rate'
    ? 'Diferencia en puntos porcentuales entre ambas tasas.'
    : 'Diferencia relativa respecto al período anterior.';
  const changeContext = /^[↑↓]/.test(change)
    ? (cumulative ? ' vs. acumulado anterior' : matched ? ' vs. mismo tramo anterior' : ' vs. mes anterior')
    : '';
  el.innerHTML = `
    <div class="year-readout-month">
      <div class="analysis-month-caption" id="analysisMonthCaption">Mes seleccionado${inProgress?'<span class="analysis-period-state">En curso</span>':''}</div>
      <details class="analysis-month-picker">
        <summary id="analysisMonthTrigger" aria-labelledby="analysisMonthCaption analysisMonthName"><span id="analysisMonthName">${esc(monthLong(month))}</span>${CHEV}</summary>
        <div class="analysis-month-menu">
          <div class="analysis-month-year">${month.slice(0,4)}<span>Elegir mes</span></div>
          <div class="analysis-month-options">${months.map(m=>`<button type="button" data-analysis-month="${m}" aria-pressed="${m===month}"><span>${esc(monthLong(m).replace(/ \d{4}$/,''))}</span>${m===month?CHECK:''}</button>`).join('')}</div>
        </div>
      </details>
      <select id="yearReadoutMonth" hidden aria-hidden="true" tabindex="-1">${months.map(m=>`<option value="${m}"${m===month?' selected':''}>${esc(monthLong(m))}</option>`).join('')}</select>
    </div>
    <div class="analysis-readout-values">
      <dl>
        <div><dt>${currentLabel}</dt><dd data-analysis-value="current" class="${current<0?'neg':''}">${analysisFormat(current)}</dd></div>
        <div><dt>${analysisPreviousLabel(month)}</dt><dd data-analysis-value="previous">${analysisFormat(previous)}</dd></div>
      </dl>
      <div class="analysis-readout-notes">
        <span class="analysis-change" data-tone="${tone}" data-analysis-value="change" title="${changeHelp}">${change}</span>${changeContext?`<span>${changeContext.trim()}</span>`:''}
        ${range?`<p class="analysis-range">${range}</p>`:''}
        ${cumulative?`<span class="analysis-accumulated">${label} del mes <b>${analysisFormat(analysisMonthlyValue(month))}</b></span>`:''}
      </div>
    </div>`;
}
function selectAnalysisMonth(month){
  if (!month) return;
  if (month !== currentMonth) goMonth(month);
  else renderAnalysisSelection();
}
function finishAnalysisTrace(chart){
  const trace=chart.$analysisTrace;
  if(!trace)return;
  cancelAnimationFrame(trace.raf);
  trace.raf=0;
  trace.progress=1;
}
function replayAnalysisTrace(){
  if(!chYear)return;
  chYear.resize();
  chYear.update('none');
  if(reduceMotion())return;
  Object.assign(chYear.$analysisTrace,{progress:0,start:null,head:null});
  chYear.draw();
}
function renderAnalysisChart(){
  const data=analysisData,phone=mobileAnalysis(),metric=ANALYSIS_METRICS[analysisMetric],cumulative=analysisChartMode==='total',percentage=analysisMetric==='rate';
  const last=data.months.findLastIndex((_,i)=>data.cum[i]!=null),indices=data.months.map((_,i)=>i).slice(data.first,last+1);
  const values=analysisValues(),color=cssVar(metric.color);
  const background=cssVar('--bg');
  const seriesKey=JSON.stringify([activeProfile,data.months[0],analysisMetric,analysisChartMode]);
  const chartKey=JSON.stringify([seriesKey,phone,reduceMotion(),indices,values,color,isDarkUI(),...['--surface','--text','--subtle','--bg','--border'].map(cssVar)]);
  if (chYear?.$analysisKey === chartKey){
    if(chYear.$analysisMonth !== analysisSelectedMonth){
      chYear.$analysisMonth=analysisSelectedMonth;
      chYear.update('analysisSelection');
    }
    return;
  }
  const empty = values.every(v=>v==null) ? 'Registra ingresos para calcular la tasa de ahorro.'
    : ['income','expense'].includes(analysisMetric) && values.every(v=>v===0) ? 'No hay '+metric.label.toLowerCase()+' registrados en este año.' : '';
  if(empty){
    chYear?.destroy();
    chYear=null;
    $('#yearWrap').innerHTML=emptyBox('chart-line',empty);
    return;
  }
  const animate=!reduceMotion() && chYear?.$analysisSeries !== seriesKey;
  if (!loadChartFor($('#yearWrap'))) return;
  chartTheme();
  const dataset={
    label:tr(cumulative?ANALYSIS_ACCUMULATED[analysisMetric].title:metric.label),
    unit:percentage?'pct':'money',
    data:indices.map(i=>values[i]),
    borderColor:color,
    fill:false, // El área la dibuja softEdges.
    borderWidth:2,borderCapStyle:'round',borderJoinStyle:'round',cubicInterpolationMode:'monotone',spanGaps:false,
    pointRadius:({dataIndex:i,dataset})=>{
      if(data.months[indices[i]]===analysisSelectedMonth)return 5;
      const points=dataset.data;
      return points[i]!=null&&points[i-1]==null&&points[i+1]==null?4:0;
    },
    pointHoverRadius:6,pointHitRadius:14,pointBackgroundColor:color,pointBorderColor:background,pointHoverBorderColor:background,pointBorderWidth:2,pointHoverBorderWidth:2
  };
  const valid=dataset.data.filter(v=>v!=null),lower=Math.min(0,...valid),upper=Math.max(0,...valid),span=upper-lower||1;
  const step=10**Math.floor(Math.log10(span));
  // Importes: los extremos caen en múltiplos de 1, 2, 2.5 o 5 para que el eje termine en un valor redondo (S/ 10k, no S/ 9.5k).
  const rawUnit=span/(phone?2:4),unitBase=10**Math.floor(Math.log10(rawUnit)),unitRatio=rawUnit/unitBase,moneyUnit=(unitRatio<=1?1:unitRatio<=2?2:unitRatio<=2.5?2.5:unitRatio<=5?5:10)*unitBase;
  const domainMin=lower<0?(percentage?Math.floor((lower-span*.1)/step)*step:Math.floor((lower-span*.08)/moneyUnit)*moneyUnit):0,domainMax=upper>0?(percentage?Math.ceil((upper+span*.1)/step)*step:Math.ceil((upper+span*.08)/moneyUnit)*moneyUnit):(lower<0?0:1);
  // Revela el trazo real y desplaza su punta sobre cada segmento, sin mover los datos.
  const trace={id:'analysisLineTrace',
    afterInit(chart){chart.$analysisTrace={progress:animate?0:1,start:null,raf:0,head:null};},
    beforeUpdate(chart,args){if(args.mode==='none')finishAnalysisTrace(chart);},
    resize(chart){if(chart.$analysisTrace?.start!=null)finishAnalysisTrace(chart);},
    beforeDatasetsDraw(chart){
      const t=chart.$analysisTrace;if(!t||t.progress>=1)return;
      if(reduceMotion()){t.progress=1;return;}
      const data=chart.getDatasetMeta(0).data,area=chart.chartArea,valid=data.filter(p=>!p.skip),segments=[];
      // El recorrido incluye los tramos que se difuminan en los bordes.
      const points=[...(data[0]?.skip===false?[{x:area.left,y:data[0].y}]:[]),...data,...(data.at(-1)?.skip===false?[{x:area.right,y:data.at(-1).y}]:[])];
      let length=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(a.skip||b.skip)continue;const distance=Math.hypot(b.x-a.x,b.y-a.y);segments.push({a,b,distance});length+=distance;}
      if(!valid.length){t.progress=1;return;}
      const start=points.find(p=>!p.skip);
      let remaining=length*motionTraceEase(t.progress),head={x:start.x,y:start.y};
      for(const {a,b,distance} of segments){const fraction=distance?Math.min(1,remaining/distance):1;head={x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction};if(remaining<=distance)break;remaining-=distance;}
      // El punto sigue la curva dibujada, no la recta entre dos meses.
      const onCurve=chart.getDatasetMeta(0).dataset.interpolate({x:head.x},'x');
      if(Number.isFinite(onCurve?.y))head=onCurve;
      t.head=head;chart.ctx.save();chart.ctx.beginPath();chart.ctx.rect(chart.chartArea.left-8,chart.chartArea.top-8,Math.max(0,head.x-chart.chartArea.left+8),chart.chartArea.height+16);chart.ctx.clip();t.clipped=true;
    },
    afterDatasetsDraw(chart){const t=chart.$analysisTrace;if(!t?.clipped)return;chart.ctx.restore();t.clipped=false;const {ctx}=chart,{x,y}=t.head;ctx.save();ctx.beginPath();ctx.arc(x,y,4.5,0,Math.PI*2);ctx.fillStyle=chart.data.datasets[0].borderColor;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=cssVar('--bg');ctx.stroke();ctx.restore();},
    afterDraw(chart){
      const t=chart.$analysisTrace;
      if(!t||t.progress>=1||t.raf||activeTab()!=='analysis')return;
      t.raf=requestAnimationFrame(now=>{
        t.raf=0;
        if(!chart.canvas?.isConnected||activeTab()!=='analysis'){finishAnalysisTrace(chart);return;}
        t.start??=now;
        t.progress=reduceMotion()?1:Math.max(0,Math.min(1,(now-t.start)/MOTION.trace));
        chart.draw();
      });
    },
    afterDestroy:finishAnalysisTrace
  };
  const selectedGuide={id:'analysisSelectedGuide',beforeDatasetsDraw(chart){
    const selected=analysisSelectedMonth.slice(5);
    const index=chart.data.labels.indexOf(MONTHS_ES[Number(selected)-1]);
    const point=chart.getDatasetMeta(0).data[index];
    if(!point||point.skip||chart.$analysisTrace?.progress<1)return;
    const {ctx,chartArea:area}=chart;
    ctx.save();ctx.strokeStyle=cssVar('--muted');ctx.globalAlpha=.53;ctx.setLineDash([3,5]);
    ctx.beginPath();ctx.moveTo(point.x,area.top);ctx.lineTo(point.x,area.bottom);ctx.stroke();ctx.restore();
  }};
  const labels=indices.map(i=>MONTHS_ES[i]);
  const options={maintainAspectRatio:false,
      animation:reduceMotion()?false:{
        duration:MOTION.data,easing:MOTION.dataEasing,
        onComplete:({chart})=>{if(chart.$analysisUpdating){chart.$analysisUpdating=false;chart.draw();}}
      },
      transitions:{active:{animation:{duration:0}},resize:{animation:{duration:0}},analysisSelection:{animation:{duration:0}}},
      interaction:{mode:'index',intersect:false},layout:{padding:{top:22,bottom:8}},
      onClick:(event,items)=>{const item=items[0];if(item)selectAnalysisMonth(data.months[indices[item.index]]);},
      plugins:{softEdges:{extend:false},legend:{display:false},tooltip:{enabled:!phone,callbacks:{title:items=>items.length?monthLong(data.months[indices[items[0].dataIndex]]):'',label:ctx=>' '+dataset.label+': '+analysisFormat(ctx.parsed.y)}}},
      scales:{x:{offset:true,grid:{display:false},border:{display:false},ticks:{maxRotation:0,autoSkip:false,maxTicksLimit:12,callback:function(value){
        const selectedIndex=indices.findIndex(index=>data.months[index]===analysisSelectedMonth);
        if(phone&&labels.length>8&&value!==selectedIndex&&(value%2||Math.abs(value-selectedIndex)===1))return '';
        return this.getLabelForValue(value);
      },color:ctx=>data.months[indices[ctx.index]]===analysisSelectedMonth?cssVar('--text'):cssVar('--subtle'),font:ctx=>({size:phone?11:12,weight:data.months[indices[ctx.index]]===analysisSelectedMonth?600:400}),padding:10}},
        y:{min:domainMin,max:domainMax,afterBuildTicks:trimTicks,grid:chartGrid('--bg'),border:{display:false},ticks:{precision:2,callback:value=>percentage?Number(value).toLocaleString('es-PE',{maximumFractionDigits:1})+'%':value&&Math.abs(value)<1?fmt(value):compactS(value),...(percentage?{maxTicksLimit:phone?4:5}:{stepSize:moneyUnit,maxTicksLimit:9}),font:{size:phone?11:12},padding:8}}}
  };
  if(chYear){
    if(!animate)finishAnalysisTrace(chYear);
    chYear.setActiveElements([]);
    chYear.tooltip?.setActiveElements([],{x:0,y:0});
    chYear.data.labels=labels;
    Object.assign(chYear.data.datasets[0],dataset);
    chYear.options=options;
    chYear.$analysisUpdating=animate;
    chYear.update(animate?undefined:'none');
  } else {
    if(!$('#chYear'))$('#yearWrap').innerHTML='<canvas id="chYear"></canvas>';
    chYear=new Chart($('#chYear'),{
      type:'line',plugins:[trace,selectedGuide,softEdges], data:{labels,datasets:[dataset]},
      options:{...options,animation:false}
    });
    chYear.options.animation=options.animation;
  }
  chYear.$analysisKey=chartKey;
  chYear.$analysisSeries=seriesKey;
  chYear.$analysisMonth=analysisSelectedMonth;
}
function renderMobileYearDetail(){
  const d=analysisData,{grid,tot,months}=d,y=months[0].slice(0,4),el=$('#yearMobileDetail');
  if(d.first<0){el.innerHTML=emptyBox('list',`Aún no hay registros en ${y}.`,null,'',true);return;}
  if(analysisDetailPeriod!=='year'&&!months.includes(analysisDetailPeriod))analysisDetailPeriod=analysisSelectedMonth;
  const all=analysisDetailPeriod==='year',index=months.indexOf(analysisDetailPeriod),amount=values=>all?values.reduce((a,b)=>a+(b||0),0):values[index];
  const selector=`<label class="analysis-period-label" for="analysisDetailPeriod">Ver importes de</label><select id="analysisDetailPeriod" aria-label="Ver importes de"><option value="year"${all?' selected':''}>Todo ${y}</option>${months.map(m=>`<option value="${m}"${m===analysisDetailPeriod?' selected':''}>${esc(monthLong(m))}</option>`).join('')}</select>`;
  const type=analysisMetric,total=amount(tot.map(t=>type==='income'?t.inc:t.exp));
  const list=catsOf(type).map(c=>({c,values:grid[type+':'+c.id]})).concat([{c:getCat(null),values:grid[type+':@none']}]).filter(x=>x.values&&amount(x.values));
  el.innerHTML=selector+`<div class="mobile-year-section"><h4>${ANALYSIS_METRICS[type].label}<span data-year-detail="${type}">${fmt(total)}</span></h4>${list.sort((a,b)=>amount(b.values)-amount(a.values)).map(({c,values})=>`<div class="mobile-year-item${Math.abs(amount(values))>=100000?' large-value':''}"><span class="ico" style="background:${soft(c.color)}">${iconHTML(c.icon,c.color)}</span><span>${esc(c.name)}</span><b data-category-amount="${esc(c.id)}">${fmt(amount(values))}</b></div>`).join('')||'<p class="small muted">Sin movimientos registrados.</p>'}</div>`;
  enhanceSelect(el.querySelector('#analysisDetailPeriod'));
}
function renderAnalysisDetails(){
  const d=analysisData;if(!d)return;const {grid,tot,months}=d,y=months[0].slice(0,4),metric=ANALYSIS_METRICS[analysisMetric];
  const detail = $('#analysisCategoryDetail');
  detail.hidden = analysisMetric !== 'income' && analysisMetric !== 'expense';
  if (detail.hidden) return;
  // En PC el detalle empieza abierto: cerrado dejaba medio panel en blanco. Luego respeta lo que elija la persona.
  if (!detail.dataset.started) { detail.dataset.started = '1'; detail.open = !mobileAnalysis(); }
  $('#analysisDetailHint').textContent=metric.label+' · '+y;
  $('#analysisMovementsAction').innerHTML=`<button type="button" class="btn sm" data-analysis-movements="${analysisMetric}">${ic('list')} Ver movimientos del año</button>`;
  if (mobileAnalysis()){renderMobileYearDetail();return;}
  const selectedIndex=months.indexOf(analysisSelectedMonth),head=`<thead><tr><th>Categoría</th>${MONTHS_ES.map((name,i)=>`<th class="num${i===selectedIndex?' cur':''}">${name}</th>`).join('')}<th class="num">Total</th></tr></thead>`;
  const sum=values=>values.reduce((a,v)=>a+(v||0),0),row=(label,values,total)=>`<tr><td>${label}</td>${values.map(v=>`<td class="num">${fmt0(v)}</td>`).join('')}<td class="num"><b>${fmt0(total)}</b></td></tr>`;
  const type=analysisMetric,keys=catsOf(type).map(c=>({c,values:grid[type+':'+c.id]})).concat([{c:getCat(null),values:grid[type+':@none']}]).filter(x=>x.values);
  let rows=keys.sort((a,b)=>sum(b.values)-sum(a.values)).map(({c,values})=>row(`<div class="catcell"><div class="ico" style="background:${soft(c.color)}">${iconHTML(c.icon,c.color)}</div><span class="yn">${esc(c.name)}</span></div>`,values,sum(values))).join('');
  const values=tot.map(t=>type==='income'?t.inc:t.exp);rows+=row('Total '+metric.label.toLowerCase(),values,sum(values));
  $('#yearTable').innerHTML=d.first<0?emptyBox('list',`Sin registros en ${y}.`,null,'',true):`<table class="year-table">${head}<tbody>${rows}</tbody></table>`;

}
$('#anKpis').addEventListener('click', e => {
  const button = e.target.closest('[data-analysis-metric]');
  if (!button || button.dataset.analysisMetric === analysisMetric) return;
  analysisMetric = button.dataset.analysisMetric;
  for (const metric of $('#anKpis').children){
    const selected = metric === button;
    metric.classList.toggle('selected', selected);
    metric.setAttribute('aria-pressed', String(selected));
  }
  renderAnalysisSelection();
  enhanceAccessibility();
});
document.addEventListener('click',e=>{const link=e.target.closest('[data-analysis-movements]');if(link)openMovs({scope:'year',type:link.dataset.analysisMovements,month:currentMonth});});
$('#yearChartModes').addEventListener('click', e => {
  const button = e.target.closest('[data-year-mode]');
  if (!button || button.dataset.yearMode === analysisChartMode) return;
  analysisChartMode = button.dataset.yearMode;
  renderAnalysisSelection();
  enhanceAccessibility();
});
document.addEventListener('change',e=>{
  if(e.target.id==='yearReadoutMonth'){const focused=document.activeElement===e.target||!!document.activeElement?.closest('.analysis-month-picker');selectAnalysisMonth(e.target.value);if(focused)$('#analysisMonthTrigger').focus({preventScroll:true});revealContent($('#yearReadout'));return;}
  if(e.target.id==='analysisDetailPeriod'){
    const focused=!!document.activeElement?.closest('.fsel')?.contains(e.target);
    analysisDetailPeriod=e.target.value;
    if(analysisDetailPeriod==='year') renderAnalysisDetails();
    else selectAnalysisMonth(analysisDetailPeriod);
    if(focused)$('#analysisDetailPeriod')?.closest('.fsel')?.querySelector('.fsel-btn').focus({preventScroll:true});
  }
});

// El menú se abre hacia el lado con espacio y conserva su desplazamiento interno.
document.addEventListener('toggle',e=>{
 const picker=e.target;if(!picker.matches?.('.analysis-month-picker')||!picker.open)return;
 const rect=picker.getBoundingClientRect(), header=$('.topbar').getBoundingClientRect(), dock=$('#mobileNav')?.getBoundingClientRect();
 const zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
 const top=Math.max(12,header.bottom+12),bottom=(dock?.height?dock.top:innerHeight)-16;
 const above=rect.top-top,below=bottom-rect.bottom,up=below<340&&above>below;
 picker.classList.toggle('opens-up',up);
 picker.style.setProperty('--month-menu-space',Math.max(88,Math.min(280,(up?above:below)/zoom-68))+'px');
 const list=picker.querySelector('.analysis-month-options'),selected=list.querySelector('[aria-pressed=true]');
 if(selected)list.scrollTop=selected.offsetTop-list.offsetTop-list.clientHeight/2+selected.offsetHeight/2;
},true);
// Delegación única: el panel se vuelve a dibujar al seleccionar una barra o un mes.
document.addEventListener('click',e=>{
 const option=e.target.closest('[data-analysis-month]');
 if(option){selectAnalysisMonth(option.dataset.analysisMonth);$('#analysisMonthTrigger')?.focus({preventScroll:true});return;}
 const picker=$('.analysis-month-picker');if(picker?.open&&!picker.contains(e.target))setMenuDisclosure(picker,false);
});
document.addEventListener('keydown',e=>{
 const picker=e.target.closest?.('.analysis-month-picker');if(!picker)return;
 if(e.key==='Escape'&&menuDisclosureOpen(picker)){e.preventDefault();setMenuDisclosure(picker,false);$('#analysisMonthTrigger').focus();return;}
 if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();setMenuDisclosure(picker,true);
 const options=[...picker.querySelectorAll('[data-analysis-month]')];
 let i=options.indexOf(document.activeElement);
 if(i<0)i=options.findIndex(b=>b.getAttribute('aria-pressed')==='true');
 else i=Math.max(0,Math.min(options.length-1,i+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)));
 if(e.key==='Home')i=0;if(e.key==='End')i=options.length-1;
 const option=options[i], list=picker.querySelector('.analysis-month-options');
 if(!option)return;
 option.focus({preventScroll:true});
 const top=option.offsetTop-list.offsetTop, bottom=top+option.offsetHeight;
 if(top<list.scrollTop)list.scrollTop=top;
 else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
});

matchMedia('(max-width:700px)').addEventListener('change',()=>{
  dirty.add('analysis');
  dirty.add('dashboard');
  if(activeTab()==='analysis') renderView('analysis');
  else if(activeTab()==='dashboard'&&!mobileLayout.matches) renderView('dashboard');
});

function renderAnalysis(){
  const y = currentMonth.slice(0,4), tm = thisMonth();
  const months = MONTHS_ES.map((_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
  $('#yearLabel').textContent = y;
  const yearTx = months.flatMap(txOfMonth);
  const grid = {};
  yearTx.forEach(t => {
    if (isSavingTx(t)) return; // el ahorro separado no es gasto: queda en la métrica Ahorro
    const known = categoryOfTx(t).id;
    const k = t.type + ':' + (known || '@none');
    (grid[k] = grid[k] || Array(12).fill(0))[Number(t.date.slice(5,7)) - 1] += Number(t.amount) || 0;
  });
  const tot = months.map((_, i) => ({
    inc: Object.keys(grid).filter(k => k.startsWith('income:')).reduce((a,k) => a + grid[k][i], 0),
    exp: Object.keys(grid).filter(k => k.startsWith('expense:')).reduce((a,k) => a + grid[k][i], 0)}));
  const nData = tot.filter(t => t.inc || t.exp).length, withData = nData || 1;
  const yInc = tot.reduce((a,t) => a + t.inc, 0), yExp = tot.reduce((a,t) => a + t.exp, 0);
  $('#analysisAvailable').textContent = fmt(yInc - yExp);
  $('#analysisAvailable').classList.toggle('neg', yInc < yExp); fitMetricValue($('#analysisAvailable'));

  // KPIs del año (el ahorro se mide igual que en el Resumen: lo que separo o lo que sobra)
  const savings = months.map(savingsOf);
  const ySv = savings.reduce((a, v, i) => { a.saved += v.saved; if (v.pct && v.inc && months[i] <= tm){ a.goalMonths++; if (v.saved >= v.target-.005) a.hit++; } return a; }, {saved:0, goalMonths:0, hit:0});
  const kpi=(id,value,sub,cls='')=>{const metric=ANALYSIS_METRICS[id],on=analysisMetric===id;return `<button type="button" class="kpi analysis-metric ${metric.className}${on?' selected':''}" data-analysis-metric="${id}" aria-pressed="${on}" aria-controls="yearChartCard"><span class="label">${metric.label}</span><span class="value ${cls}" data-k="an:${id}" data-num="${typeof value==='number'?value:''}" data-kind="${id==='rate'?'pct':'money'}">${typeof value==='number'?'':value}</span><span class="small muted">${sub}</span></button>`;};
  const savingsCaption = saveMode() === 'set' ? 'Dinero apartado' : 'Incluye aportes';
  $('#anKpis').innerHTML =
    kpi('income',yInc,`${fmt(yInc/withData)} al mes`) +
    kpi('expense',yExp,`${fmt(yExp/withData)} al mes`) +
    kpi('savings',ySv.saved,savingsCaption,ySv.saved<0?'neg':'') +
    kpi('rate',yInc?ySv.saved/yInc*100:'—',ySv.goalMonths?`Meta cumplida en ${ySv.hit} de ${ySv.goalMonths} meses`:yInc?'Sin meta de ahorro':'Sin ingresos registrados');
  $('#anKpis').querySelectorAll('[data-num]').forEach(el => { if (el.dataset.num !== '') countUp(el, Number(el.dataset.num), el.dataset.kind); });

  // Gráfico: ahorro mensual + acumulado
  const bal = savings.map(v => v.saved);
  const firstData = savings.findIndex(v => v.inc || v.cons || v.sep);
  let acc = 0; const cum = months.map((m, i) => firstData >= 0 && i >= firstData && m <= tm ? (acc += bal[i]) : null);
  analysisData={months,bal,cum,tot,grid,rates:tot.map((t,i)=>t.inc?bal[i]/t.inc*100:null),first:firstData,cumulative:analysisCumulativeSeries(tot,bal,cum)};
  analysisSelectedMonth=currentMonth;
  if(analysisDetailPeriod!=='year')analysisDetailPeriod=currentMonth;
  renderAnalysisSelection();
}

function renderAnalysisSelection(){
  const hasData = analysisData.first >= 0;
  const metric=analysisChartMode==='total'?ANALYSIS_ACCUMULATED[analysisMetric]:ANALYSIS_METRICS[analysisMetric];
  $('#analysisChartTitle').textContent=metric.title;
  $('#yearChartModes').querySelectorAll('[data-year-mode]').forEach(b=>{
    const selected=b.dataset.yearMode===analysisChartMode;
    b.classList.toggle('active',selected);
    b.setAttribute('aria-pressed',String(selected));
  });
  $('#yearChartModes').hidden=!hasData;
  const readout=$('#yearReadout'), pickerFocused=readout.contains(document.activeElement);
  renderYearReadout();
  if(pickerFocused)$('#analysisMonthTrigger')?.focus({preventScroll:true});
  if (chYear && !hasData){ chYear.destroy(); chYear = null; }
  if (!hasData){ $('#yearWrap').innerHTML = emptyBox('chart-line', `Aún no hay movimientos registrados en ${currentMonth.slice(0,4)}. Los programados aparecerán aquí cuando llegue su fecha.`); }
  else renderAnalysisChart();
  renderAnalysisDetails();
}
$('#yearPrev').onclick = () => goMonth(shiftMonth(currentMonth, -12));
$('#yearNext').onclick = () => goMonth(shiftMonth(currentMonth, 12));
