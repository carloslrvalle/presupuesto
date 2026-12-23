// Presupuesto: dates.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Fechas ---------- */
const ym = BudgetFinance.ym;
const shiftMonth = BudgetFinance.shiftMonth;
const monthLongFormat = new Intl.DateTimeFormat(LOCALE,{month:'long',year:'numeric'});
const dateLongFormat = new Intl.DateTimeFormat(LOCALE,{day:'numeric',month:'short',year:'numeric'});
const dayMonthFormat = new Intl.DateTimeFormat(LOCALE,{day:'numeric',month:'short'});
const monthLong = m => { const [y,mo] = m.split('-').map(Number); const date = new Date(y,mo-1,1), s = (Number.isNaN(+date) ? 'Invalid Date' : monthLongFormat.format(date)).replace(' de ', ' '); return s[0].toUpperCase()+s.slice(1); };
const monthShort = m => MONTHS_SHORT[Number(m.slice(5,7)) - 1] + ' ' + m.slice(2,4);
const todayISO = () => { const d = new Date(); return ym(d) + '-' + String(d.getDate()).padStart(2,'0'); };
const fmtDate = s => { const [y,m,d] = s.split('-'); return `${d}/${m}/${y.slice(2)}`; };
const MONTH_ABBR = LANG === 'en' ? MONTHS_SHORT : MONTHS_SHORT.map(m => m.toLowerCase()); // En inglés los meses van en mayúscula.
const monthAbbr = m => MONTH_ABBR[Number(m.split('-')[1]) - 1];
const daysIn = BudgetFinance.daysIn;
const dateFor = BudgetFinance.dateFor;
const thisMonth = () => ym(new Date());
const fmtDayMonth = s => { const [y,m,d] = s.split('-').map(Number); return dayMonthFormat.format(new Date(y,m-1,d)).replace('.',''); };
const fmtDateLong = s => { const [y,m,d] = s.split('-').map(Number), date = new Date(y,m-1,d); return Number.isNaN(+date) ? 'Invalid Date' : dateLongFormat.format(date).replace('.',''); };
