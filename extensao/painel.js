"use strict";
const $ = i => document.getElementById(i);
const cfg = { ...PADRAO };
const pct = v => Math.round(v * 100) + "%";
function mostrar() {
  $("ligado").setAttribute("aria-pressed", cfg.ligado);
  $("ligado").textContent = cfg.ligado ? "Dublagem ligada" : "Dublagem desligada";
  for (const k of ["voz", "maxVoz", "volume", "original"]) $(k).value = cfg[k];
  $("oMax").textContent = cfg.maxVoz.toFixed(1).replace(".", ",") + "x";
  $("oVol").textContent = pct(cfg.volume);
  $("oOri").textContent = cfg.original ? pct(cfg.original) : "muda";
}
function salvar(k, v) { cfg[k] = v; mostrar(); chrome.storage.local.set({ [k]: v }); }
$("ligado").onclick = () => salvar("ligado", !cfg.ligado);
$("voz").onchange = e => salvar("voz", e.target.value);
for (const k of ["maxVoz", "volume", "original"]) {
  $(k).oninput = e => { cfg[k] = +e.target.value; mostrar(); };
  $(k).onchange = e => salvar(k, +e.target.value);
}
let erroTeste = "";
$("testar").onclick = () => {
  const u = window.falaTeste = new SpeechSynthesisUtterance("Olá! É assim que eu vou narrar as suas aulas. Que tal, ficou bom?");
  u.voice = Vozes.achar(cfg.voz); u.lang = "pt-BR"; u.volume = cfg.volume;
  erroTeste = "";
  u.onerror = e => { if (!/cancel|interrupt/.test(e.error)) { erroTeste = "A voz falhou. Verifique a internet."; situar(); } };
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
};
async function situar() {
  let s = null;
  try {
    const [aba] = await chrome.tabs.query({ active: true, currentWindow: true });
    s = await chrome.tabs.sendMessage(aba.id, { t: "ver" });
  } catch (_) { /* a aba não é uma aula do Coursera */ }
  $("situacao").textContent = erroTeste || (s && s.texto) || "Abra uma aula em vídeo do Coursera.";
  $("situacao").className = erroTeste || (s && s.tipo === "erro") ? "erro" : "";
}
chrome.storage.local.get().then(c => { Object.assign(cfg, c); mostrar(); situar(); setInterval(situar, 700); });
