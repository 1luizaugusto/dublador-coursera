"use strict";
// Usado pela página e pelo painel.
var PADRAO = { ligado: true, voz: "francisca", original: 0, volume: 1, maxVoz: 2 };
var Vozes = {
  simples: t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(),
  // A voz escolhida; se faltar, outra natural; por último, qualquer uma em português.
  achar(nome) {
    const pt = speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang));
    const br = pt.filter(v => /^pt[-_]br/i.test(v.lang));
    return br.find(v => this.simples(v.name).includes(nome)) || br.find(v => !v.localService) || br[0] || pt[0] || null;
  },
  natural: v => /natural/i.test(v.name)
};
speechSynthesis.getVoices();   // a lista chega depois; esta chamada a pede
