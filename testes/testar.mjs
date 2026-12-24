// Teste de ponta a ponta no Edge de verdade, sem janela, sem som e com perfil temporário.
// Uso: node testar.mjs 1x | 2x | dificil | semvoz | controle (sem a extensão) | painel [saida.png]
import http from "node:http"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawn, spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const AQUI = path.dirname(fileURLToPath(import.meta.url)), CEN = process.argv[2], dorme = ms => new Promise(r => setTimeout(r, ms));
const falas = [], TIPO = { ".html": "text/html; charset=utf-8", ".vtt": "text/vtt", ".webm": "video/webm", ".js": "text/javascript" };
const srv = http.createServer((q, r) => {
  const f = path.join(AQUI, path.basename(q.url.split("?")[0]));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const d = fs.readFileSync(f), m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ""), a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : d.length - 1;
  const h = { "Content-Type": TIPO[path.extname(f)], "Accept-Ranges": "bytes", "Content-Length": b - a + 1 };
  if (m) h["Content-Range"] = `bytes ${a}-${b}/${d.length}`;
  if (f.includes("dificil")) h["Content-Security-Policy"] = "default-src 'self'; connect-src 'none'";
  r.writeHead(m ? 206 : 200, h); r.end(d.subarray(a, b + 1));
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${srv.address().port}`, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dubedge_")), ext = path.join(tmp, "ext");
fs.cpSync(path.join(AQUI, "../extensao"), ext, { recursive: true });
const man = JSON.parse(fs.readFileSync(ext + "/manifest.json", "utf8")); if (CEN !== "controle") man.content_scripts[0].matches.push("http://127.0.0.1/*"); fs.writeFileSync(ext + "/manifest.json", JSON.stringify(man));
let c = fs.readFileSync(ext + "/comum.js", "utf8").replace("volume: 1", "volume: 0");
if (CEN === "semvoz") c = c.replace("return br.find", "return null; return br.find");
fs.writeFileSync(ext + "/comum.js", c + `
;{const f0=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{const L=(e,x)=>console.log("DUB"+JSON.stringify({e,t:document.querySelector("video")?.currentTime,x:document.querySelector("video")?.playbackRate,...x}));
for(const[n,e]of[["onstart","toca"],["onend","fim"],["onerror","erro"]]){const h=u[n];u[n]=ev=>{if(u.text!="Olá.")L(e,{r:u.rate,voz:u.voice?.name.slice(10,20),txt:u.text.slice(0,38),err:ev.error});h&&h(ev)}}f0(u)}}`);
const pag = fs.readFileSync(ext + "/pagina.js", "utf8").replace("sit = { tipo, texto };", 'sit = { tipo, texto }; console.log("DUB" + JSON.stringify({ e: `   situação [${tipo}] ${texto}` }));');
fs.writeFileSync(ext + "/pagina.js", pag);
const p = spawn("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", ["--headless=new", "--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--enable-unsafe-extension-debugging", "--remote-debugging-pipe", "--user-data-dir=" + path.join(tmp, "perfil"), "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
let n = 0, buf = ""; const esp = new Map(), erros = [];
p.stdio[4].on("data", d => { buf += d; let i; while ((i = buf.indexOf("\0")) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
  if (m.id) { const [ok, no] = esp.get(m.id); esp.delete(m.id); m.error ? no(new Error(JSON.stringify(m.error))) : ok(m.result); }
  else if (m.method === "Runtime.consoleAPICalled") { const x = m.params.args[0]?.value; if (String(x).startsWith("DUB")) falas.push(JSON.parse(x.slice(3))); }
  else if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); } });
const cmd = (method, params = {}, sessionId) => new Promise((ok, no) => { esp.set(++n, [ok, no]); p.stdio[3].write(JSON.stringify({ id: n, method, params, sessionId }) + "\0"); });
try {
  const { id } = await cmd("Extensions.loadUnpacked", { path: ext });
  const { targetId } = await cmd("Target.createTarget", { url: "about:blank" }), { sessionId: S } = await cmd("Target.attachToTarget", { targetId, flatten: true });
  await cmd("Runtime.enable", {}, S); await cmd("Page.enable", {}, S);
  const js = async e => (await cmd("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }, S)).result.value;
  const painel = CEN === "painel";
  await cmd("Page.navigate", { url: painel ? `chrome-extension://${id}/painel.html` : base + (CEN === "dificil" ? "/aula_dificil.html" : "/aula.html") }, S); await dorme(2500);
  if (painel) {
    await cmd("Emulation.setDeviceMetricsOverride", { width: 300, height: 440, deviceScaleFactor: 1.5, mobile: false }, S);
    await js(`document.querySelector("#testar").click()`); await dorme(6000);
    const w = await js(`(async()=>{const s=document.querySelector("#voz");s.value="antonio";s.dispatchEvent(new Event("change"));await new Promise(r=>setTimeout(r,300));return JSON.stringify(await chrome.storage.local.get())})()`);
    console.log("salvou:", w); fs.writeFileSync(process.argv[3], Buffer.from((await cmd("Page.captureScreenshot", {}, S)).data, "base64"));
  } else {
    if (CEN === "2x") await js("v.playbackRate=2"); await js("v.play().then(()=>1)");
    const t0 = Date.now(), lim = { "1x": 52, "2x": 42, dificil: 24, semvoz: 14, controle: 14 }[CEN] * 1000, ritmos = new Set(); let soma = 0, qt = 0, salto = false, pausa = false, e;
    while (Date.now() - t0 < lim) {
      e = JSON.parse(await js("JSON.stringify([v.currentTime,v.playbackRate,v.muted,v.ended,vazou])")); ritmos.add(e[1].toFixed(2)); if (e[0] > 0 && !e[3]) { soma += e[1]; qt++; }
      if (CEN === "2x" && !salto && e[0] > 38) { salto = true; await js("v.currentTime=24"); falas.push({ e: "== SALTO para 24 s" }); }
      if (CEN === "2x" && salto && !pausa && e[0] > 28 && e[0] < 34) { pausa = true; await js("v.pause()"); falas.push({ e: "== PAUSA de 2 s" }); await dorme(2000); await js("v.play().then(()=>1)"); }
      if (e[3]) { await dorme(2500); break; } await dorme(100);
    }
    console.log("ritmos do vídeo:", [...ritmos].join(" "), "| médio", (soma / qt).toFixed(2), "| final [t, ritmo, mudo, fim, ratechange vistos]:", JSON.stringify(e));
  }
  for (const f of falas) console.log(f.e.padEnd(5), f.t === undefined ? "" : `vídeo=${f.t?.toFixed(2)}s x${f.x?.toFixed(2)} voz=${f.voz} x${f.r?.toFixed(2)} ${f.err || ""} «${f.txt}»`);
  console.log("exceções:", erros.length, erros.slice(0, 3).join("\n"));
} catch (e) { console.log("FALHOU", e.message); }
finally { spawnSync("taskkill", ["/T", "/F", "/PID", String(p.pid)]); srv.close(); await dorme(800); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} process.exit(); }
