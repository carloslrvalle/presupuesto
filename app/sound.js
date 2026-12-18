// Presupuesto: sound.js — sonidos de confirmación breves y apagados, sintetizados con Web Audio (sin archivos).
// Se oyen solo tras un gesto de la persona y se apagan en Ajustes → Apariencia; la preferencia es de este dispositivo.
const SOUND_KEY = 'budgetPlanner.sound';
let soundOn = true, soundCtx = null, soundNoise = null;
try { soundOn = localData.readText(SOUND_KEY) !== 'off'; } catch(e) { /* Sin preferencia guardada: sonidos activos. */ }
// Clic: un roce de ruido filtrado de 20 ms, sin tono. Agregar: un golpe sordo que sube apenas, bajo un filtro de paso bajo. Editar un monto: el mismo, a la mitad.
const SOUNDS = {
  on: {tick:[2400, .09]},
  off: {tick:[1500, .06]},
  add: {tick:[2000, .05], thud:[330, 440, .08]},
  edit: {tick:[2200, .03], thud:[440, 520, .04]}
};
function soundTick(t, [freq, volume]){
  soundNoise ||= (() => { const b = soundCtx.createBuffer(1, soundCtx.sampleRate * .03, soundCtx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const src = soundCtx.createBufferSource(), band = soundCtx.createBiquadFilter(), gain = soundCtx.createGain();
  src.buffer = soundNoise; band.type = 'bandpass'; band.frequency.value = freq; band.Q.value = 1.4;
  gain.gain.setValueAtTime(volume, t); gain.gain.exponentialRampToValueAtTime(.0001, t + .02);
  src.connect(band).connect(gain).connect(soundCtx.destination); src.start(t); src.stop(t + .03);
}
function soundThud(t, [from, to, volume]){
  const osc = soundCtx.createOscillator(), low = soundCtx.createBiquadFilter(), gain = soundCtx.createGain();
  osc.type = 'triangle'; osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(to, t + .04);
  low.type = 'lowpass'; low.frequency.value = 900;
  gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(volume, t + .006); gain.gain.exponentialRampToValueAtTime(.0001, t + .11);
  osc.connect(low).connect(gain).connect(soundCtx.destination); osc.start(t); osc.stop(t + .12);
}
function playSound(name){
  const s = SOUNDS[name];
  if (!soundOn || !s || !navigator.userActivation?.hasBeenActive) return;
  try {
    soundCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (soundCtx.state === 'suspended') soundCtx.resume();
    const t = soundCtx.currentTime + .005;
    if (s.tick) soundTick(t, s.tick);
    if (s.thud) soundThud(t, s.thud);
  } catch(e) { /* Sin audio disponible: la acción sigue sin sonido. */ }
}
function setSound(on){
  soundOn = on;
  try { localData.writeText(SOUND_KEY, on ? 'on' : 'off'); } catch(e) { /* Se aplica aunque no se pueda recordar. */ }
}
// Toda casilla de la app suena al marcarla o desmarcarla.
document.addEventListener('change', e => {
  const box = e.target;
  if (!(box instanceof HTMLInputElement) || box.type !== 'checkbox') return;
  if (box.id === 'soundToggle') setSound(box.checked);
  playSound(box.checked ? 'on' : 'off');
});
