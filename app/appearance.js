// Presupuesto: appearance.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Temas de color ---------- */
// Cada categoría recibe un "rol" según su nombre o ícono, y cada tema define un color por rol
const ROLES = ['home','food','transport','bills','health','fun','shop','edu','debt','save','other','income','bonus','pet','travel','tech'];
// h = color por rol (en el orden de ROLES), accent = color del logo
// Paletas inspiradas en esquemas conocidos por su armonía (Catppuccin, Nord, Rosé Pine, Dracula, Tokyo Night,
// Gruvbox, Solarized, Everforest, Kanagawa) y en paletas de finanzas.
// R(): un color por ROL → home, food, transport, bills, health, fun, shop, edu, debt, save, other, income, bonus, pet, travel, tech
// inc / exp / sav: colores del tema para gráficos, barras de ingresos/alertas y calendario
const R = (...c) => c;
// Historial: seis temas desde 1.10.86, con Vercel como base. Desde 1.10.138 solo se exponen Claro y Oscuro.
function neutralPalette(dark){
 const bg=dark?'#09090b':'#ffffff',surface=dark?'#121214':'#ffffff',text=dark?'#ededef':'#18181b',muted=dark?'#a1a1aa':'#52525b',secondary=dark?'#1f1f23':'#f3f3f5',border=dark?'#27272a':'#e4e4e7';
 return {background:bg,foreground:text,card:surface,primary:text,'primary-foreground':bg,muted:secondary,'muted-foreground':muted,accent:secondary,destructive:dark?'#ff8a6e':'#c3351b',border,ring:muted,'chart-3':dark?'#93cafb':'#4f95d7','chart-5':dark?'#bb9cee':'#8d63c0',radius:'0.5rem','shadow-opacity':'.08','shadow-blur':'3px','shadow-spread':'0px','shadow-offset-x':'0px','shadow-offset-y':'1px'};
}
// Pares de ingresos (chart-2) y gastos (chart-1) que se eligen en Ajustes → Apariencia; el primero es el predeterminado.
// Con daltonismo rojo-verde, ingresos y gastos quedan a ΔE OKLab 9 o más. Un par puede ajustar ahorro (chart-5), saldo (chart-3), borrar y excesos (alert; si falta, llevan el color de gastos).
const FINANCE_PAIRS=[
 {id:'azul',name:'Azul y rosa',light:{'chart-1':'#e0447c','chart-2':'#2f6fe4','chart-3':'#52525b','chart-5':'#6a3da8'},dark:{'chart-1':'#ff8ab0','chart-2':'#7fb0ff','chart-3':'#85858f','chart-5':'#dccbfb'}},
 {id:'menta',name:'Menta y tomate',light:{'chart-1':'#e8402c','chart-2':'#12a874',destructive:'#b8165e'},dark:{'chart-1':'#ff7d6b','chart-2':'#4fe0a6',destructive:'#ee6c98'}},
 {id:'lima',name:'Lima y fucsia',light:{'chart-1':'#d42f7f','chart-2':'#6d9f12'},dark:{'chart-1':'#ff7cb6','chart-2':'#bce553'}},
 {id:'grafito',name:'Verde y grafito',light:{'chart-1':'#3f3f46','chart-2':'#1f9d63',alert:'#c3351b'},dark:{'chart-1':'#9d9da7','chart-2':'#5bd69b',alert:'#ff8a6e'}}
];
const THEMES=['light','dark'].map(mode=>({id:mode,name:mode==='dark'?'Oscuro':'Claro',mode,accent:mode==='dark'?'#ededef':'#18181b',c:R('#8b829c','#b67a65','#6398a6','#ad4056','#698a73','#b0966b','#8f819d','#82755f','#b44c60','#6d7d91','#8b8b8b','#5b8c71','#9b875d','#8a7994','#688898','#798595'),palette:{light:neutralPalette(false),dark:neutralPalette(true)}}));
function themeName(t){return t.name;}
function themePalette(t, dark = isDarkUI()){
  const mode = dark ? 'dark' : 'light', pair = FINANCE_PAIRS.find(p => p.id === financeColors.pair) || FINANCE_PAIRS[0];
  return t.palette && {...t.palette[mode], ...pair[mode]};
}
function themeUi(t, dark){
  const p = themePalette(t, dark);
  return p ? {bg:p.background, surface:p.card, s2:p.muted, border:p.border, text:p.foreground, muted:p['muted-foreground']} : dark ? t.ui : t.uiLight;
}
// Temas retirados en 1.10.72: cada elección guardada se lee como el tema vigente más parecido (sin reescribir datos).
const LEGACY_DARK_THEMES=['mono','charcoal','obsidian','midnight','dracula','tokyo','wine','nightforest'];
const themeById=id=>THEMES.find(t=>t.id===id)||THEMES[LEGACY_DARK_THEMES.includes(id)||matchMedia('(prefers-color-scheme: dark)').matches?1:0];
const colorSchemeKey='budgetPlanner.colorScheme';
let colorSchemePreference='system';
try {
 const stored=localData.readText(colorSchemeKey);
 if(['system','light','dark'].includes(stored))colorSchemePreference=stored;
} catch(error) { /* Sin preferencia local, se sigue el equipo. */ }
function appearanceModeName(){
 return colorSchemePreference==='system'?'Sistema · '+themeName(curTheme()):themeName(curTheme());
}
function themeColors(t){
  if (t.uniform) return ROLES.map(() => t.uniform);
  return t.c;
}
// Colores del tema para cada categoría (si dos comparten rol, la segunda varía un poco el tono)
function themeMap(t){
  const cols = themeColors(t), used = {}, out = {};
  state.categories.forEach(c => { const r = roleOf(c), n = used[r] = (used[r] || 0) + 1, base = cols[ROLES.indexOf(r)];
    if (t.uniform){ out[c.id] = base; return; }
    out[c.id] = n === 1 ? base : toneHex(base, Math.min(.9, Math.max(.22, hexLight(base) + (n % 2 ? -1 : 1) * .07 * Math.ceil((n - 1) / 2))), 0); });
  return out;
}
const goalThemeColor = (t, i) => { const cols = themeColors(t); return cols[[9, 12, 14, 5, 0, 3, 7, 1][i % 8]]; }; // (en temas de un solo color todas las metas comparten el tono)
const hexLight = hex => { const [r,g,b] = [1,3,5].map(i => parseInt(hex.substr(i,2),16) / 255); return (Math.max(r,g,b) + Math.min(r,g,b)) / 2; };
function applyTheme(id){
 if(!['system','light','dark'].includes(id))return;
 try { localData.writeText(colorSchemeKey,id); }
 catch(error){toast('⚠️ No se pudo guardar el modo. Vuelve a intentarlo.');return;}
 colorSchemePreference=id;
 const root=document.documentElement;
 root.dataset.switching='';
 renderAll();
 requestAnimationFrame(()=>requestAnimationFrame(()=>delete root.dataset.switching));toast(id==='system'?'Se sigue el modo del equipo':'Modo '+themeName(curTheme()).toLowerCase()+' aplicado');
}
// ---- Tipografía ----
// Desde 1.10.156: Geist Sans en títulos; Inter en texto, cifras y etiquetas pequeñas (mejor lectura a 11–14 px).
// Desde 1.10.224 se puede cambiar Inter por JetBrains Mono; la preferencia es de este dispositivo.
// Desde 1.10.233 la opción por defecto usa solo Inter: Geist e Inter son sans casi iguales y juntas parecían un error; Geist queda para contrastar con la mono. El id se conserva por las preferencias guardadas.
// Desde 1.10.247 la predeterminada es Geist: nítida y compacta, con cifras firmes. Manrope (1.10.245) se retiró por pedido del usuario;
// una preferencia guardada «manrope» cae a la predeterminada.
const APP_FONTS=[
 {id:'geist',name:'Geist',note:'Geist en títulos, texto, importes y etiquetas.',body:'Geist',head:'Geist'},
 {id:'geist-inter',name:'Inter',note:'Inter en títulos, texto, importes y etiquetas.',body:'Inter',head:'Inter'},
 {id:'geist-mono',name:'Geist · JetBrains Mono',note:'Geist en títulos; JetBrains Mono en texto, importes y etiquetas.',body:'JetBrains Mono',head:'Geist'}
];
const fontKey='budgetPlanner.font';
let fontPreference='geist';
try{const stored=localData.readText(fontKey);if(APP_FONTS.some(f=>f.id===stored))fontPreference=stored;}catch(error){/* Sin preferencia local, se usa la fuente por defecto. */}
function currentFont(){return APP_FONTS.find(f=>f.id===fontPreference)||APP_FONTS[0];}
function setAppFont(id){
 if(!APP_FONTS.some(f=>f.id===id)||id===fontPreference)return;
 fontPreference=id;
 try{localData.writeText(fontKey,id);}catch(error){/* La fuente se aplica aunque no se pueda recordar. */}
 applyAppFont();if(typeof renderSettingsFont==='function')renderSettingsFont();
 toast('Fuente '+currentFont().name+' aplicada');
}
function refreshFontLayout(){
  fitMetricValues();
  moveTabInd();
  if (typeof Chart === 'undefined') return;
  const family = cssVar('--font-body');
  Chart.defaults.font.family = family;
  for (const chart of Object.values(Chart.instances)){
    chart.options.font = {...chart.options.font, family};
    if (chart.canvas.getBoundingClientRect().width){ chart.resize(); chart.update('none'); }
  }
}
async function setIconPack(id){
 const info=ICON_PACKS_INFO.find(p=>p.id===id);if(!info||id===iconPack)return;
 try{await loadIconPack(id);}catch(error){toast('⚠️ No se pudieron cargar los íconos. Revisa tu conexión.');return;}
 iconPack=id;
 try{localData.writeText(iconPackKey,id);}catch(error){/* Se aplican aunque no se puedan recordar. */}
 paintIcons();if(typeof renderSettingsIcons==='function')renderSettingsIcons();
 toast('Íconos '+info.name+' aplicados');
}
let activeFontId;
function applyAppFont(){
 const root=document.documentElement,font=currentFont();
 root.dataset.appFont=font.id;
 root.style.setProperty('--font-body','"'+font.body+'", system-ui, sans-serif');
 root.style.setProperty('--font-head','"'+font.head+'", "'+font.body+'", system-ui, sans-serif');
 if(activeFontId===font.id)return;
 activeFontId=font.id;requestAnimationFrame(refreshFontLayout);
 if(document.fonts)Promise.all([document.fonts.load('400 14px "'+font.body+'"','Presupuesto Áéñ S/ 1,250.90'),document.fonts.load('600 24px "'+font.body+'"'),document.fonts.load('600 24px "'+font.head+'"')]).then(()=>requestAnimationFrame(refreshFontLayout)).catch(()=>toast('⚠️ No se pudieron cargar las fuentes. Se usa temporalmente la fuente del dispositivo.'));
}

// ---- Temas ----
function renderThemes(){
 const el=$('#themeGrid');if(!el)return;
 el.innerHTML=[['system','Sistema','monitor'],['light','Claro','sun'],['dark','Oscuro','moon']].map(([id,name,icon])=>'<button type="button" class="btn'+(id===colorSchemePreference?' primary':'')+'" data-theme="'+id+'" aria-pressed="'+(id===colorSchemePreference)+'">'+ic(icon)+name+'</button>').join('');
 $('#themeNote').textContent='«Sistema» usa el modo claro u oscuro de tu dispositivo.';
}
$('#themeGrid').addEventListener('click',e=>{const button=e.target.closest('[data-theme]');if(button)applyTheme(button.dataset.theme);});

const curTheme = () => themeById(colorSchemePreference==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):colorSchemePreference);
const curThemeColorCat = c => { const t = curTheme(); return t ? themeMap(t)[c.id] : null; };
const curThemeColorGoal = id => { const t = curTheme(); if (!t) return null; const i = id ? state.goals.findIndex(g => g.id === id) : state.goals.length; return goalThemeColor(t, Math.max(0, i)); };
/* ---------- Selector de colores ---------- */
const colorDialog = $('#colorDialog'); let colorCb = null,colorDraft='#6366f1',colorOpener=null;
function normalizeColor(value){const s=String(value).trim().replace(/^#/,'');return /^[a-f\d]{6}$/i.test(s)?'#'+s.toLowerCase():/^[a-f\d]{3}$/i.test(s)?'#'+[...s].map(c=>c+c).join('').toLowerCase():null;}
function previewColor(color,fromSliders=false,keepInput=false){
 colorDraft=color;if(!keepInput)$('#colorHex').value=color.toUpperCase();$('#colorHex').setAttribute('aria-invalid','false');$('#colorError').textContent='';$('#applyColor').disabled=false;
 const hsl=hueOf(color);
 if(!fromSliders){$('#colorHue').value=hsl.h;$('#colorSaturation').value=hsl.s*100;$('#colorLightness').value=hexLight(color)*100;}
 const hue=Number($('#colorHue').value),sat=Number($('#colorSaturation').value),light=Number($('#colorLightness').value),preview=$('#colorPreview');
 preview.style.background=color;preview.style.color=themeForeground('#ffffff',color);$('#colorPreviewValue').textContent=color.toUpperCase();
 $('#colorSaturation').style.background=`linear-gradient(90deg,${hslHex(hue,0,light/100)},${hslHex(hue,1,light/100)})`;
 $('#colorLightness').style.background=`linear-gradient(90deg,#000000,${hslHex(hue,sat/100,.5)},#ffffff)`;
 $('#paletteGrid').querySelectorAll('[data-color]').forEach(b=>{const on=b.dataset.color.toLowerCase()===color;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
}
function openColor(current, cb, options={}){
  colorCb = cb;
  colorOpener=document.activeElement;
  $('#colorDialogTitle').textContent=options.title||'Elegir color';
  const cur = String(current).toLowerCase();
  const items = list => list.map(([hex, name]) => `<div class="sw-item"><button type="button" class="swatch lg${hex.toLowerCase() === cur ? ' active' : ''}" data-color="${hex}" style="background:${hex}" title="${name}"></button>${name}</div>`).join('');
  $('#paletteGrid').innerHTML = `<div class="pal-title">Pastel</div>${items(COLORS_PASTEL)}<div class="pal-title">Intensos</div>${items(COLORS_MAIN)}`;
  $('#colorPreviewIcon').innerHTML=ic(options.icon||'palette');previewColor(normalizeColor(current)||'#6366f1');
  colorDialog.showModal();
}
colorDialog.addEventListener('close',()=>{
  if(colorOpener?.isConnected)colorOpener.focus({preventScroll:true});
  colorOpener=null;
});
$('#paletteGrid').addEventListener('click', e => { const b = e.target.closest('[data-color]'); if(b)previewColor(b.dataset.color.toLowerCase()); });
$('#colorHex').addEventListener('input',()=>{const color=normalizeColor($('#colorHex').value);if(color)previewColor(color,false,true);else{$('#colorHex').setAttribute('aria-invalid','true');$('#colorError').textContent='Usa 3 o 6 caracteres HEX (0–9, A–F).';$('#applyColor').disabled=true;}});
for(const id of ['colorHue','colorSaturation','colorLightness'])$('#'+id).addEventListener('input',()=>previewColor(hslHex(Number($('#colorHue').value),Number($('#colorSaturation').value)/100,Number($('#colorLightness').value)/100),true));
$('#applyColor').onclick=()=>{if($('#applyColor').disabled)return;const cb=colorCb;colorDialog.close();if(cb)cb(colorDraft);};
$('#colorHex').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#applyColor').click();}});

/* ---------- Nombre de la app ---------- */
const nameEl = $('#appName'), nameInput = $('#appNameInput');
// Historial 1.10.135: adopción de Tiesen (tema base, acento índigo y Geist). Desde 1.10.138 se aplica el modo sin migrar ni recolorear los datos del perfil.
function applyBrand(){
  const mode = curTheme().mode;
  document.documentElement.dataset.theme = curTheme().id;
  if (mode) document.documentElement.dataset.mode = mode; else delete document.documentElement.dataset.mode;
  const n = state.settings.appName || 'Presupuesto';
  nameEl.textContent = n;
  if (document.activeElement !== nameInput) nameInput.value = n;
  document.title = n;
  applyUiIcons(); applyThemeVars(); applyAccent(); applyAppFont(); applyBrowserChrome();cacheBootAppearance();
}
// Caché derivada y local por perfil; no contiene finanzas ni cambia el estado sincronizado.
function cacheBootAppearance(){
  try{
    const root=document.documentElement,css=getComputedStyle(root),hex=v=>/^#[a-f\d]{6}$/i.test(v),data={mode:root.dataset.mode||'',systemDark:matchMedia('(prefers-color-scheme: dark)').matches,mobile:mobileLayout.matches};
    for(const key of ['bg','text','muted']){const value=oklchHex(css.getPropertyValue('--'+key).trim());if(!hex(value))return;data[key]=value;}
    const key='budgetPlanner.appearance.'+activeProfile,value=JSON.stringify(data);if(localData.readText(key)!==value)localData.writeText(key,value);
  }catch(e){/* La caché visual es opcional; su fallo no altera el guardado financiero. */}
}
// El favicon identifica la app y permanece fijo; el símbolo del perfil solo personaliza la interfaz.
function applyBrowserChrome(){
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = (cssVar('--bg') || '#f4f5f9').trim();
}
// Tono de acento (pestaña activa, desplegables) tomado del color del logo
// Variables de color del tema activo (gráficos, barras de ingresos y alertas, calendario)
function colorContrast(a,b){ const x=hexLum(a), y=hexLum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
function themeForeground(color, background){
  if (colorContrast(color,background) >= 4.5) return color;
  return colorContrast('#000000',background) > colorContrast('#ffffff',background) ? '#000000' : '#ffffff';
}
function fitThemeColor(color, background, minimum=3){
  const surfaces=Array.isArray(background)?background:[background];
  const target=hexLum(surfaces[0])<.25?'#ffffff':'#111113';
  for(let step=0;step<=40;step++){
    const candidate=mixHex(color,target,step/40);
    if(surfaces.every(surface=>colorContrast(candidate,surface)>=minimum))return candidate;
  }
  return target;
}
const FINANCE_COLOR_ROLES = [
  ['income','Ingresos','chart-2'], ['expense','Gastos','chart-1'],
  ['savings','Ahorro','chart-5'], ['balance','Saldo acumulado','chart-3']
];
const FINANCE_TONES = {soft:3, standard:3, strong:5};
const financeColorKey = 'budgetPlanner.financeColors';
let financeColors = {pair:FINANCE_PAIRS[0].id, tone:'standard', colors:{}};
try {
  const stored = JSON.parse(localData.readText(financeColorKey));
  if (Object.hasOwn(FINANCE_TONES, stored?.tone)) financeColors.tone = stored.tone;
  if (FINANCE_PAIRS.some(p => p.id === stored?.pair)) financeColors.pair = stored.pair;
  for (const [role] of FINANCE_COLOR_ROLES){
    const color = stored?.colors?.[role];
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) financeColors.colors[role] = color;
  }
} catch (error) { /* Una preferencia ilegible usa la paleta original. */ }

function financialChartColor(color, surface = cssVar('--surface'), tone = financeColors.tone){
  const ink = hexLum(surface)<.25 ? '#ffffff' : '#111113';
  const seed = tone === 'soft' ? mixHex(color,surface,.17) : tone === 'strong' ? mixHex(color,ink,.18) : color;
  return fitThemeColor(seed,surface,FINANCE_TONES[tone]);
}

function saveFinanceColors(preference){
  preference = {pair:financeColors.pair, ...preference};
  try {
    localData.writeText(financeColorKey, JSON.stringify(preference));
  } catch (error) {
    return false;
  }
  financeColors = preference;
  renderAll();
  return true;
}

// Un par reemplaza los colores propios de ingresos y gastos; ahorro y saldo personalizados se conservan.
const activeFinancePair = () => financeColors.colors.income || financeColors.colors.expense ? '' : financeColors.pair;
function setFinancePair(id){
  const pair = FINANCE_PAIRS.find(p => p.id === id);
  if (!pair || id === activeFinancePair()) return;
  const {income, expense, ...colors} = financeColors.colors;
  toast(saveFinanceColors({pair:id, tone:financeColors.tone, colors}) ? 'Colores aplicados' : 'No se pudieron guardar los colores. Vuelve a intentarlo.');
}

// Con «más contraste» en el sistema, las tintas suben de 4,65:1 a 7:1.
const moreContrast=matchMedia('(prefers-contrast:more)');
moreContrast.addEventListener('change',()=>renderAll());
function applyThemeVars(){
  const r=oklchStyle(document.documentElement.style), t=curTheme(), dark=isDarkUI();
  // Superficies propias del tema: ui en oscuro, uiLight en claro; texto y texto secundario son opcionales.
  const ui=themeUi(t,dark),uiMap=[['--bg','bg'],['--surface','surface'],['--surface-2','s2'],['--border','border'],['--text','text'],['--muted','muted']];
  for(const [key,field] of uiMap){if(ui?.[field])r.setProperty(key,ui[field]);else r.removeProperty(key);}
  const palette = themePalette(t, dark), textMin = moreContrast.matches ? 7 : 4.65;
  for (const key of ['--ring','--radius','--shadow-sm','--destructive-ink']) r.removeProperty(key);
  if (palette){
    r.setProperty('--ring', palette.ring);
    r.setProperty('--radius', palette.radius);
    r.setProperty('--muted',fitThemeColor(palette['muted-foreground'],[palette.background,palette.card,palette.muted],textMin));
    if (palette['shadow-blur']) r.setProperty('--shadow-sm', palette['shadow-offset-x']+' '+palette['shadow-offset-y']+' '+palette['shadow-blur']+' '+palette['shadow-spread']+' oklch(0 0 0 / '+palette['shadow-opacity']+')');
  }
  const surface=ui.surface, textSurfaces=[surface,ui.s2,ui.bg];
  // Texto terciario (rótulos de gráficos, ejemplos en campos): el gris más suave que aún se lee sobre la tarjeta.
  r.setProperty('--subtle',fitThemeColor(mixHex(palette['muted-foreground'],surface,.5),surface,textMin));
  // Excesos y saldos en contra (alert): el color de gastos, salvo que el par traiga uno propio.
  for(const [role,,key] of [...FINANCE_COLOR_ROLES,['alert','',palette.alert?'alert':'chart-1']]){
    const base = fitThemeColor(palette[key], surface);
    const soft = mixHex(base, surface, dark ? .84 : .88);
    const ink = fitThemeColor(base, [...textSurfaces, soft], textMin);
    const series = financialChartColor(financeColors.colors[key==='chart-1'?'expense':role] || palette[key], surface);
    const tint = mixHex(series, surface, dark ? .84 : .88);
    r.setProperty('--'+role+'-chart',series);
    r.setProperty('--'+role+'-soft',soft);
    r.setProperty('--'+role,ink);
    r.setProperty('--'+role+'-figure',fitThemeColor(series,[...textSurfaces,tint],Math.max(textMin,financeColors.tone==='strong'?5.5:0)));
    r.setProperty('--'+role+'-figure-soft',tint);
  }
  // Destructivo y errores: tono propio, a más de 15° del gasto, con la misma regla de contraste.
  const dangerBase=fitThemeColor(palette.destructive,surface), dangerSoft=mixHex(dangerBase,surface,dark?.84:.88), danger=fitThemeColor(dangerBase,[...textSurfaces,dangerSoft],textMin);
  r.setProperty('--destructive',danger);
  r.setProperty('--destructive-soft',dangerSoft);
  r.setProperty('--destructive-ink',themeForeground('#ffffff',danger));
}

function applyAccent(){
 const r=oklchStyle(document.documentElement.style),p=themePalette(curTheme());
 for(const [key,value] of Object.entries({'--primary':p.primary,'--primary-soft':p.accent,'--on-primary':p['primary-foreground']}))r.setProperty(key,value);
}
// El nombre se edita en Ajustes: en la cabecera era fácil cambiarlo por accidente.
nameInput.addEventListener('keydown', e => {
  if (e.key === 'Enter'){ e.preventDefault(); nameInput.blur(); }
  if (e.key === 'Escape'){ nameInput.value = state.settings.appName || 'Presupuesto'; nameInput.blur(); }
});
nameInput.addEventListener('change', () => {
  const v = nameInput.value.replace(/\s+/g, ' ').trim().slice(0, 40) || 'Presupuesto';
  if (v !== (state.settings.appName || 'Presupuesto')){ state.settings.appName = v; save(); toast('Nombre actualizado'); }
  applyBrand();
});

/* ---------- Selector de período y fecha ---------- */
const DP_M = MONTHS_SHORT;
const DP_W = L(['L','M','M','J','V','S','D'], ['M','T','W','T','F','S','S']);
const dpEl = document.createElement('div'); dpEl.id = 'budgetDatePicker'; dpEl.className = 'dp'; dpEl.setAttribute('role', 'dialog');
if ('popover' in HTMLElement.prototype) dpEl.setAttribute('popover', 'manual');
document.body.appendChild(dpEl);
let dpS = null;
const pad2 = n => String(n).padStart(2, '0');
function dpOpen(anchor, o){
  if (dpS && dpS.anchor === anchor){ dpClose(); return; }
  dpClose();
  clearTimeout(dpEl._hideTimer);
  const v = o.value || '';
  // Los días con movimientos llevan un punto bajo el número.
  dpS = {anchor, ...o, view: o.mode === 'month' ? 'months' : 'days', events: new Set(state.transactions.map(t => o.mode === 'month' ? t.date.slice(0,7) : t.date)),
    y: Number((v || todayISO()).slice(0, 4)), m: Number((v || todayISO()).slice(5, 7))};
  anchor.classList.add('open');
  if (anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'true');
  dpEl.toggleAttribute('data-cycle-picker', Boolean(o.cycle));
  dpEl.setAttribute('aria-label', o.cycle ? 'Elegir ciclo' : o.mode === 'month' ? 'Elegir mes' : 'Elegir fecha');
  // dentro de un diálogo modal el selector debe vivir en él (lo de afuera queda inactivo)
  const host = anchor.closest('dialog') || document.body; if (dpEl.parentNode !== host) host.appendChild(dpEl);
  dpRender();
  dpEl.inert=false;
  if (dpEl.showPopover){ try{ if (!dpEl.matches(':popover-open')) dpEl.showPopover(); }catch(e){} }
  dpPlace();
  const opened=dpS;
  requestAnimationFrame(() => {if(dpS===opened)dpEl.classList.add('show');});
  (dpEl.querySelector('.dp-c.sel:not(:disabled)')||dpEl.querySelector('.dp-c.now:not(:disabled)')||dpEl.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
}
function dpClose(restoreFocus=false){
  if (!dpS) return;
  const anchor=dpS.anchor;
  anchor.classList.remove('open'); dpS = null;
  if (anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'false');
  dpEl.classList.remove('show');
  if(restoreFocus&&anchor.isConnected)anchor.focus({preventScroll:true});
  dpEl.inert=true;
  dpEl._hideTimer=setTimeout(() => { if (!dpS && dpEl.hidePopover){ try{ dpEl.hidePopover(); }catch(e){} } }, reduceMotion()?0:MOTION.popup);
}
function dpPlace(){
  if (!dpS) return;
  const vv=window.visualViewport, zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
  const x=vv?.offsetLeft||0, y=vv?.offsetTop||0, width=vv?.width||innerWidth, height=vv?.height||innerHeight;
  dpEl.style.maxHeight=Math.max(0,(height-16)/zoom)+'px';
  const r = dpS.anchor.getBoundingClientRect(), w = dpEl.offsetWidth*zoom, h = dpEl.offsetHeight*zoom;
  const gutter = (dpS.cycle || dpS.anchor.closest('.month-nav')) && mobileLayout.matches ? parseFloat(getComputedStyle(document.body).getPropertyValue('--page-gutter'))*zoom : 8;
  let left = dpS.align === 'center' ? r.left + r.width / 2 - w / 2 : r.left;
  // El mes de la cabecera no pasa del borde derecho de su selector (antes centrado, sobresalía de la página).
  const nav=dpS.anchor.closest('.month-nav');
  if(nav&&dpS.align==='center')left=Math.min(left,nav.getBoundingClientRect().right-w);
  left = Math.max(x+gutter, Math.min(left, x+width-w-gutter));
  const up = r.bottom+8+h>y+height-8 && r.top-y>y+height-r.bottom;
  const top=Math.max(y+8,Math.min(up?r.top-8-h:r.bottom+8,y+height-h-8));
  dpEl.classList.toggle('up', up);
  dpEl.style.left = left/zoom + 'px';
  dpEl.style.top = top/zoom + 'px';
  dpEl.style.transformOrigin = Math.max(0,Math.min(w,r.left+r.width/2-left))/zoom+'px '+(up?'bottom':'top');
}
function dpRender(){
  const S = dpS, now = todayISO(), cur = S.value || '';
  const currentPeriod = S.cycle ? cycleMonthForDate(now) : thisMonth();
  let head, body;
  if (S.view === 'months'){
    head = `<button class="dp-nav" data-dp="py" aria-label="Año anterior, ${S.y-1}">${ic('chevron-left')}</button><span class="dp-t">${S.y}</span><button class="dp-nav" data-dp="ny" aria-label="Año siguiente, ${S.y+1}">${ic('chevron-right')}</button>`;
    body = `<div class="dp-g months">${DP_M.map((n, i) => { const k = S.y + '-' + pad2(i + 1);
      const selected = k === cur.slice(0,7), current = k === currentPeriod;
      const label = S.cycle ? `Ciclo con cierre en ${monthLong(k)}, ${cycleLabel(k)}` : monthLong(k);
      const period = S.cycle ? cyclePeriod(k) : null;
      return `<button class="dp-c${selected ? ' sel' : ''}${current ? ' now' : ''}${!S.cycle && S.events.has(k) ? ' ev' : ''}" data-dp="m" data-v="${i + 1}" aria-label="${esc(label)}" aria-pressed="${selected}"${current?' aria-current="date"':''}>
        ${n}${period ? `<small><span>${fmtDayMonth(period.start)}</span> <span>– ${fmtDayMonth(period.end)}</span></small>` : ''}
      </button>`; }).join('')}</div>`;
  } else {
    const first = new Date(S.y, S.m - 1, 1), off = (first.getDay() + 6) % 7, dim = new Date(S.y, S.m, 0).getDate();
    const cells = [];
    for (let i = 0; i < 42; i++){
      const d = new Date(S.y, S.m - 1, 1 - off + i), iso = ym(d) + '-' + pad2(d.getDate());
      cells.push(`<button class="dp-c${d.getMonth() !== S.m - 1 ? ' out' : ''}${iso === cur ? ' sel' : ''}${iso === now ? ' now' : ''}${S.events.has(iso) ? ' ev' : ''}" data-dp="d" data-v="${iso}" aria-label="${esc(fmtDateLong(iso))}${S.events.has(iso) ? ', con movimientos' : ''}"${iso === cur ? ' aria-pressed="true"' : ''}${iso === now ? ' aria-current="date"' : ''}${S.max && iso > S.max ? ' disabled' : ''}>${d.getDate()}</button>`);
    }
    head = `<button class="dp-nav" data-dp="pm" aria-label="Mes anterior">${ic('chevron-left')}</button><button class="dp-t" data-dp="tomonths" title="Elegir mes">${monthLong(S.y + '-' + pad2(S.m))}</button><button class="dp-nav" data-dp="nm" aria-label="Mes siguiente">${ic('chevron-right')}</button>`;
    body = `<div class="dp-g days">${DP_W.map(w => `<div class="dp-wd">${w}</div>`).join('')}${cells.join('')}</div>`;
  }
  const foot = S.mode === 'month' ? `<button data-dp="today">${S.cycle ? 'Este ciclo' : 'Este mes'}</button>${S.editPeriod ? `<button class="dp-period-edit" data-dp="period" aria-haspopup="dialog" aria-controls="periodDialog">Mes o ciclo ${ic('chevron-right')}</button>` : ''}`
    : `${S.clearable ? '<button class="muted-b" data-dp="clear">Quitar fecha</button>' : '<span></span>'}<button data-dp="today">Hoy</button>`;
  dpEl.innerHTML = `<div class="dp-h">${head}</div><div class="dp-body">${body}</div><div class="dp-f">${foot}</div>`;
  const grid = dpEl.querySelector('.dp-g');
  if (grid) requestAnimationFrame(() => placeCalendarDisc(grid, 'ink', grid.querySelector('.dp-c.sel'), false));
}
// Al elegir un día, el disco de tinta salta hasta él y el selector se cierra al terminar.
function dpPick(v, cell){
  const S = dpS; if(S.max && v > S.max)return;
  shieldTaps(dpEl);
  const days = cell?.closest('.dp-g');
  if (!days || reduceMotion()){ dpClose(true); S.onPick(v); return; }
  days.querySelectorAll('.dp-c.sel').forEach(c => c.classList.remove('sel')); cell.classList.add('sel');
  placeCalendarDisc(days, 'ink', cell);
  dpEl.inert = true;
  setTimeout(() => { if (dpS !== S) return; dpClose(true); S.onPick(v); }, MOTION.panel);
}
dpEl.addEventListener('click', e => {
  const b = e.target.closest('[data-dp]'); if (!b || !dpS) return;
  const a = b.dataset.dp, S = dpS, direction = {py:-1, pm:-1, ny:1, nm:1}[a] || 0;
  if (a === 'py') S.y--; else if (a === 'ny') S.y++;
  else if (a === 'pm'){ if (--S.m < 1){ S.m = 12; S.y--; } }
  else if (a === 'nm'){ if (++S.m > 12){ S.m = 1; S.y++; } }
  else if (a === 'tomonths') S.view = 'months';
  else if (a === 'm'){ if (S.mode === 'month') return dpPick(S.y + '-' + pad2(b.dataset.v), b); S.m = Number(b.dataset.v); S.view = 'days'; }
  else if (a === 'd') return dpPick(b.dataset.v, b);
  else if (a === 'today') return dpPick(S.cycle ? cycleMonthForDate() : S.mode === 'month' ? thisMonth() : todayISO());
  else if (a === 'period'){
    // El diálogo del período reemplaza al selector en su sitio: el selector se retira sin fundido para no ver dos paneles a la vez.
    dpClose(true); clearTimeout(dpEl._hideTimer); dpEl.style.transition = 'none';
    if (dpEl.hidePopover){ try{ dpEl.hidePopover(); }catch(e){} }
    requestAnimationFrame(() => { dpEl.style.transition = ''; });
    return openPeriodEditor(true);
  }
  else if (a === 'clear') return dpPick('');
  else return;
  dpRender(); dpPlace();
  slideCalendar([dpEl.querySelector('.dp-g'), dpEl.querySelector('.dp-t')], direction);
  (dpEl.querySelector('[data-dp="'+a+'"]')||dpEl.querySelector('.dp-c.sel:not(:disabled),.dp-c:not(:disabled)'))?.focus({preventScroll:true});
});
dpEl.addEventListener('keydown', e => {
  const cell=e.target.closest('.dp-c');
  if(!cell||!dpS)return;
  if(dpS.view==='days'){
    // Flechas, Re Pág/Av Pág (mes) e Inicio/Fin (semana); al salir del mes, el calendario lo cambia.
    const iso=cell.dataset.v,weekday=(new Date(iso+'T00:00:00Z').getUTCDay()+6)%7,S=dpS;
    const month=n=>{const m=shiftMonth(iso.slice(0,7),n);return dateFor(m,Math.min(Number(iso.slice(8)),daysIn(m)));};
    const next={ArrowLeft:()=>dateOffset(iso,-1),ArrowRight:()=>dateOffset(iso,1),ArrowUp:()=>dateOffset(iso,-7),ArrowDown:()=>dateOffset(iso,7),
      Home:()=>dateOffset(iso,-weekday),End:()=>dateOffset(iso,6-weekday),PageUp:()=>month(-1),PageDown:()=>month(1)}[e.key]?.();
    if(!next)return;
    e.preventDefault();
    if(S.max&&next>S.max)return;
    const target=S.y+'-'+pad2(S.m),landing=next.slice(0,7);
    if(landing!==target){S.y=Number(landing.slice(0,4));S.m=Number(landing.slice(5,7));dpRender();dpPlace();slideCalendar([dpEl.querySelector('.dp-g'),dpEl.querySelector('.dp-t')],landing>target?1:-1);}
    dpEl.querySelector('[data-v="'+next+'"]')?.focus();
    return;
  }
  const columns=dpS.view==='months'?(dpS.cycle?2:3):7;
  if(dpS.view==='months'&&['PageUp','PageDown','Home','End'].includes(e.key)){
    // Re Pág y Av Pág cambian de año sin perder el mes; Inicio y Fin van a los extremos de la fila.
    e.preventDefault();
    const cells=[...dpEl.querySelectorAll('.dp-c')],at=cells.indexOf(cell);
    if(e.key==='Home'||e.key==='End'){cells[e.key==='Home'?at-at%columns:Math.min(cells.length-1,at-at%columns+columns-1)]?.focus();return;}
    const direction=e.key==='PageUp'?-1:1;dpS.y+=direction;dpRender();dpPlace();
    slideCalendar([dpEl.querySelector('.dp-g'),dpEl.querySelector('.dp-t')],direction);
    dpEl.querySelectorAll('.dp-c')[at]?.focus();return;
  }
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
  if(!step)return;
  e.preventDefault();
  const cells=[...dpEl.querySelectorAll('.dp-c')];
  const next=cells[cells.indexOf(cell)+step];
  if(next&&!next.disabled)next.focus();
});
dpEl.addEventListener('pointerover', e => {
  const cell = e.target.closest('.dp-g .dp-c');
  if (cell && e.pointerType !== 'touch' && !cell.disabled) placeCalendarDisc(cell.parentElement, 'hover', cell);
});
dpEl.addEventListener('pointerleave', () => { const days = dpEl.querySelector('.dp-g'); if (days) calendarDisc(days, 'hover').classList.remove('show'); });
document.addEventListener('pointerdown', e => { if (dpS && !dpEl.contains(e.target) && !dpS.anchor.contains(e.target)) dpClose(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && dpS){ e.preventDefault(); e.stopPropagation(); dpClose(true); } }, true);
// El alto cambia al ocultarse el teclado o la barra del navegador: el selector se recoloca; solo se cierra si su botón ya no está.
addEventListener('resize', () => dpS?.anchor.getClientRects().length ? dpPlace() : dpClose());
window.visualViewport?.addEventListener('resize',dpPlace);
window.visualViewport?.addEventListener('scroll',dpPlace);
document.addEventListener('scroll', e => { if (dpS && !dpEl.contains(e.target)) dpPlace(); }, true);
// Convierte un <input type="date"> en un botón con el selector propio (el input sigue guardando el valor)
function dpField(input, opts = {}){
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dp-trigger';
  input.classList.add('dp-native'); input.tabIndex = -1; input.after(btn);
  const label = () => { const v = input.value;
    btn.innerHTML = `${ic('calendar')}<span class="dp-l${v ? '' : ' ph'}">${v ? (() => { const [y, m, d] = v.split('-').map(Number); if (opts.short && v === todayISO()) return L('Hoy', 'Today'); if (opts.short && v === BudgetFinance.dateOffset(todayISO(), -1)) return L('Ayer', 'Yesterday');
      const s = new Date(y, m - 1, d).toLocaleDateString(LOCALE, opts.short ? {day:'numeric', month:'short', ...(y === new Date().getFullYear() ? {} : {year:'numeric'})} : {weekday:'short', day:'numeric', month:'short', year:'numeric'}).replace(/\./g, ''); return s[0].toUpperCase() + s.slice(1); })() : (opts.placeholder || 'Elegir fecha')}</span>`; };
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  Object.defineProperty(input, 'value', {get(){ return desc.get.call(this); }, set(v){ desc.set.call(this, v); label(); }, configurable:true});
  btn.addEventListener('click', () => dpOpen(btn, {mode:'date', value:input.value, max:input.max, clearable:opts.clearable,
    onPick: v => { input.value = v; input.dispatchEvent(new Event('change', {bubbles:true})); btn.focus(); }}));
  label();
}
dpField($('#fDate'), {short:true});
dpField($('#gDeadline'), {clearable:true, placeholder:'Sin fecha límite'});
dpField($('#wdDate'));
$('#monthLabel').onclick = () => dpOpen($('#monthLabel'), {
  mode:'month', value:currentMonth, align:'center', cycle:displayedCycle(),
  editPeriod:mobileLayout.matches && ['dashboard','budget'].includes(activeTab()),
  onPick:goMonth
});
