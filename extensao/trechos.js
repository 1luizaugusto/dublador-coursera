"use strict";
// Transforma as legendas (pedaços soltos) em frases inteiras: é isso que dá entonação à voz.
var Trechos = (() => {
  const FIM = /[.!?…]["”')\]]*$/;

  function limpar(t) {
    return t
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
      .replace(/\[[^\]]*\]/g, " ")               // [MÚSICA], [RISOS]
      .replace(/^\s*(>>|-)\s*/gm, "")
      .replace(/[♪♫]/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  // cues: [{ini, fim, texto}] em segundos -> [{ini, fim, limite, texto}]
  function montar(cues, minimo = 45) {
    const partes = [];
    for (const c of [...cues].sort((a, b) => a.ini - b.ini)) {
      const texto = limpar(c.texto);
      if (!/[\p{L}\p{N}]/u.test(texto)) continue;
      const frases = texto.split(/(?<=[.!?…]["”']?)\s+(?=["“']?[\p{Lu}\p{N}])/u);
      const total = frases.reduce((s, f) => s + f.length, 0);
      let t = c.ini;
      for (const f of frases) {
        const d = (c.fim - c.ini) * f.length / total;
        partes.push({ ini: t, fim: t + d, texto: f });
        t += d;
      }
    }
    const saida = [];
    let a = null;
    for (const p of partes) {
      const n = a ? a.texto.length : 0;
      const fecha = !a || p.ini - a.fim > 1.0 || (FIM.test(a.texto) && n >= minimo) ||
        (n > 150 && /[,;:]$/.test(a.texto)) || n + p.texto.length > 260;
      if (fecha) { a = { ...p }; saida.push(a); }
      else { a.texto += " " + p.texto; a.fim = Math.max(a.fim, p.fim); }
    }
    // limite = até quando a fala pode ir sem atropelar a próxima
    saida.forEach((s, i) => {
      const prox = saida[i + 1];
      s.limite = prox ? Math.max(s.ini + 0.3, Math.min(prox.ini, s.fim + 1.5)) : s.fim + 1.0;
    });
    return saida;
  }

  // Leitor de .vtt, usado quando o player não entrega as legendas prontas.
  function lerVtt(txt) {
    const seg = h => h.replace(",", ".").split(":").reduce((s, x) => s * 60 + parseFloat(x), 0);
    const cues = [];
    for (const bloco of txt.replace(/\r/g, "").split(/\n\n+/)) {
      const m = bloco.match(/([\d:.,]+)\s+-->\s+([\d:.,]+)[^\n]*\n([\s\S]+)/);
      if (m) cues.push({ ini: seg(m[1]), fim: seg(m[2]), texto: m[3] });
    }
    return cues;
  }
  return { montar, limpar, lerVtt };
})();
if (typeof module !== "undefined") module.exports = Trechos;
