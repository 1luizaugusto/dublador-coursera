"use strict";
(() => {
  // Medido nas vozes naturais do Edge, com o silêncio final: duração = (letras / LETRAS_S + PONTAS) / ritmo
  const LETRAS_S = 17.2, PONTAS = 0.85;
  const RITMO_TETO = 2;                // acima disso o Edge ignora o pedido
  const ESPERA_VOZ = 12000;            // ms até desistir de uma frase que não começou
  const TOLERA = 1300;                 // ms esperando a voz antes de segurar o vídeo

  let cfg = { ...PADRAO };
  let video = null, trilha = null, qtdCues = 0, trechos = [], desde = 0, endereco = "", tentouBaixar = false;
  let proximo = 0, fala = null, resto = null, falhas = 0, parado = false;
  let vozPronta = false;
  const inicio = Date.now();
  let espera = 0.4;                    // segundos entre pedir e ouvir (média aprendida)
  let ritmoUsuario = 1, ritmoPosto = null;
  let mudoAntes = null, volAntes = 1, sit = { tipo: "", texto: "" };

  const ativo = () => cfg.ligado && !parado && video && trechos.length > 0;

  function situar(tipo, texto) {
    if (tipo === sit.tipo && texto === sit.texto) return;
    sit = { tipo, texto };
    chrome.runtime.sendMessage({ t: "situacao", tipo }).catch(() => {});
  }

  // ---------- velocidade e volume do vídeo ----------
  function porRitmo(r) {
    if (!video || Math.abs(video.playbackRate - r) < 0.005) return;
    ritmoPosto = r;
    video.playbackRate = r;
  }
  function abaixar() {
    if (mudoAntes === null) { mudoAntes = video.muted; volAntes = video.volume; }
    if (cfg.original === 0) { if (!video.muted) video.muted = true; }
    else { video.muted = mudoAntes; video.volume = volAntes * cfg.original; }
  }
  function devolver() {
    if (!video) return;
    if (mudoAntes !== null) { video.muted = mudoAntes; video.volume = volAntes; mudoAntes = null; }
    porRitmo(ritmoUsuario);
  }
  // Os ajustes que nós fazemos não chegam ao player: sem isso ele os salvaria como preferência.
  window.addEventListener("ratechange", e => {
    if (e.target !== video) return;
    if (ritmoPosto !== null && Math.abs(video.playbackRate - ritmoPosto) < 0.005) {
      if (Math.abs(video.playbackRate - ritmoUsuario) > 0.005) e.stopImmediatePropagation();
      return;
    }
    ritmoPosto = null;
    if (video.playbackRate > 0) ritmoUsuario = video.playbackRate;
  }, true);
  window.addEventListener("volumechange", e => {
    if (e.target === video && mudoAntes !== null) e.stopImmediatePropagation();
  }, true);

  // ---------- legendas ----------
  function acharVideo() {
    let melhor = null, area = 0;
    for (const v of document.querySelectorAll("video")) {
      const r = v.getBoundingClientRect(), a = r.width * r.height + (v.textTracks.length ? 1 : 0);
      if (a > area) { melhor = v; area = a; }
    }
    return melhor;
  }
  function acharTrilha(v) {
    const pts = [...v.textTracks].filter(t => /^(captions|subtitles)$/.test(t.kind) && (/^pt/i.test(t.language) || /portugu/i.test(t.label)));
    return pts.find(t => /br/i.test(t.language) || /brasil|brazil/i.test(t.label)) || pts[0] || null;
  }
  async function baixarLegenda(v, t) {
    const el = [...v.querySelectorAll("track")].find(x => x.track === t || x.srclang === t.language);
    if (!el || !el.src) return;
    try {
      const txt = await (await fetch(el.src)).text();
      if (v === video && t === trilha && !trechos.length) usarCues(Trechos.lerVtt(txt));
    } catch (_) { /* a situação no painel já diz que a legenda não carregou */ }
  }
  function usarCues(cues) {
    // Frases mais longas que na versão do Firefox: cada fala nova custa uma pequena espera.
    trechos = Trechos.montar(cues, 130);
    calar();
    posicionar();
    aquecer();
  }
  // A primeira fala demora mais; uma palavra muda acorda o serviço antes do play.
  function aquecer() {
    const voz = Vozes.achar(cfg.voz);
    if (!voz || !cfg.ligado || !video.paused) return;
    const u = aquecer.u = new SpeechSynthesisUtterance("Olá.");
    u.voice = voz; u.volume = 0;
    speechSynthesis.speak(u);
  }
  function posicionar() {
    resto = null;
    const t = video.currentTime;
    proximo = trechos.findIndex(s => s.fim > t);
    if (proximo < 0) proximo = trechos.length;
    else {
      // Caiu depois da metade de uma frase: começa na seguinte.
      const s = trechos[proximo];
      if (t > s.ini + (s.fim - s.ini) * 0.5) proximo++;
    }
  }
  function trocarVideo(v) {
    calar();
    devolver();
    video = v; trilha = null; qtdCues = 0; trechos = []; resto = null; desde = Date.now();
    tentouBaixar = false; ritmoPosto = null; falhas = 0; parado = false;
    endereco = v ? v.currentSrc : "";
    if (v) ritmoUsuario = v.playbackRate || 1;
  }

  function vigiar() {
    const v = acharVideo();
    if (v !== video || (v && v.currentSrc !== endereco)) trocarVideo(v);
    if (!video || parado) return;
    if (!cfg.ligado) return situar("", "Dublagem desligada.");

    const t = acharTrilha(video);
    if (t && t !== trilha) { trilha = t; qtdCues = 0; desde = Date.now(); tentouBaixar = false; }
    if (!trilha) {
      if (Date.now() - desde > 5000) situar("erro", video.textTracks.length ? "Esta aula não tem legenda em português." : "O player não mostrou nenhuma legenda.");
      else situar("espera", "Procurando a legenda…");
      return;
    }
    const n = trilha.cues ? trilha.cues.length : 0;
    // Legenda que chega aos poucos só é remontada entre falas, para não cortar a frase no meio.
    if (n && n !== qtdCues && (!fala || !trechos.length)) {
      qtdCues = n;
      usarCues([...trilha.cues].map(c => ({ ini: c.startTime, fim: c.endTime, texto: c.text })));
    } else if (!n && !trechos.length) {
      const passou = Date.now() - desde;
      if (trilha.mode === "disabled") trilha.mode = "hidden";
      if (passou > 3000 && !tentouBaixar) { tentouBaixar = true; baixarLegenda(video, trilha); }
      if (passou > 6000) trilha.mode = "showing";   // há player que só carrega a legenda visível
      situar(passou > 15000 ? "erro" : "espera", passou > 15000 ? "A legenda em português não carregou. Ligue-a no player." : "Carregando a legenda…");
    }
    if (!ativo()) return;
    const voz = Vozes.achar(cfg.voz);
    // As vozes naturais entram na lista depois das locais: espera um pouco antes de aceitar outra.
    vozPronta ||= !!voz && (Vozes.natural(voz) || cfg.voz === "maria") || Date.now() - inicio > 6000;
    if (!vozPronta) return situar("espera", "Procurando a voz…");
    if (!voz) return falhou("O navegador não tem voz em português.", true);
    abaixar();
    if (sit.tipo !== "ok" && !falhas && !fala) situar("ok", Vozes.natural(voz) ? "Pronto para dublar." : "Sem voz natural: use o Edge com internet.");
    tique();
  }

  // ---------- fala ----------
  const duracao = letras => letras / LETRAS_S + PONTAS;   // em ritmo 1

  function calar() {
    if (!fala) return;
    clearTimeout(fala.guarda);
    fala = null;
    speechSynthesis.cancel();
  }
  function falhou(texto, definitivo) {
    situar("erro", texto);
    // Sem voz não adianta deixar a aula muda: devolve o som original.
    if (definitivo || ++falhas >= 3) { calar(); parado = true; devolver(); }
  }
  function falar(texto, s, i, base) {
    const t = video.currentTime;
    const resta = Math.max(0.3, s.limite - t) / ritmoUsuario;
    // Média com as próximas frases, para a voz não acelerar e frear a cada uma.
    let letras = 0, tempo = 0;
    for (let k = i; k <= Math.min(trechos.length - 1, i + 3); k++) {
      letras += duracao(trechos[k].texto.length);
      tempo += (trechos[k].limite - trechos[k].ini) / ritmoUsuario - espera;
    }
    const dur = duracao(texto.length), teto = Math.min(cfg.maxVoz, RITMO_TETO);
    const proprio = dur / Math.max(0.2, resta - espera), vizinhos = letras / Math.max(0.2, tempo);
    const ritmo = Math.min(teto, Math.max(1, proprio, Math.min(vizinhos, proprio * 1.15)));
    // Se nem no teto a frase cabe, o vídeo cede um pouco em vez de a fala ser cortada.
    const gasta = dur / ritmo + espera;
    const minimo = t - s.ini > 3 * ritmoUsuario ? 0.25 : ritmoUsuario * 0.6;
    const ritmoVideo = gasta > resta * 1.02 ? Math.max(minimo, ritmoUsuario * resta / gasta) : ritmoUsuario;
    porRitmo(ritmoVideo);

    const u = new SpeechSynthesisUtterance(texto);
    const f = fala = { u, i, texto, base, letra: 0, pedido: performance.now(), comecou: false };
    u.voice = Vozes.achar(cfg.voz); u.lang = u.voice.lang; u.rate = ritmo; u.volume = cfg.volume;
    u.onstart = () => {
      if (fala !== f) return;
      espera = espera * 0.7 + Math.min(1.5, (performance.now() - f.pedido) / 1000) * 0.3;
      f.comecou = true;
      falhas = 0;
      porRitmo(ritmoVideo);
      situar("ok", Vozes.natural(u.voice) ? "Dublando em português." : "Dublando com voz simples: a natural só existe no Edge.");
      clearTimeout(f.guarda);
      f.guarda = setTimeout(() => acabou(f), (dur / ritmo) * 2000 + 4000);   // caso o fim nunca seja avisado
    };
    u.onboundary = e => { if (fala === f) f.letra = e.charIndex; };
    // Não corte o silêncio do fim com cancel(): medido, a fala seguinte passa de 0,3 s para 1,1 s de espera.
    u.onend = () => acabou(f);
    u.onerror = e => {
      if (fala !== f) return;
      calar();
      if (e.error === "not-allowed") { resto = { texto, i, base }; return situar("espera", "Clique na página para liberar a voz."); }
      resto = { texto, i, base };
      falhou("A voz do Edge falhou. Verifique a internet.");
    };
    f.guarda = setTimeout(() => { if (fala === f) { calar(); resto = { texto, i, base }; falhou("A voz do Edge não respondeu. Verifique a internet."); } }, ESPERA_VOZ);
    speechSynthesis.speak(u);
  }
  function acabou(f) {
    if (fala !== f) return;
    calar();
    tique();
  }

  function tique() {
    if (fala && !fala.comecou && ativo() && !video.paused && performance.now() - fala.pedido > TOLERA && trechos[fala.i].ini <= video.currentTime) {
      porRitmo(0);
      situar("espera", "Preparando a voz…");
    }
    if (!ativo() || !vozPronta || fala || video.paused || video.seeking || video.ended) return;
    if (resto) { const r = resto; resto = null; return falar(r.texto, trechos[r.i], r.i, r.base); }
    if (proximo >= trechos.length) return porRitmo(ritmoUsuario);
    const s = trechos[proximo];
    // Pede a fala um pouco antes, para o som sair na hora certa.
    if (video.currentTime < s.ini - espera * ritmoUsuario) return porRitmo(ritmoUsuario);
    falar(s.texto, s, proximo++, 0);
  }

  // Pausar cancela a fala e guarda a palavra: a pausa do navegador trava com vozes da internet.
  function pausar() {
    if (!fala) return;
    const { i, texto, letra, base } = fala;
    calar();
    resto = { i, texto: texto.slice(letra), base: base + letra };
  }

  const doVideo = (nome, f) => document.addEventListener(nome, e => { if (e.target === video && ativo()) f(); }, true);
  doVideo("pause", () => { if (!video.ended) pausar(); });
  doVideo("waiting", pausar);
  doVideo("playing", tique);
  doVideo("timeupdate", tique);        // continua valendo com a aba em segundo plano
  doVideo("seeking", () => { calar(); porRitmo(ritmoUsuario); });
  doVideo("seeked", () => { posicionar(); tique(); });
  window.addEventListener("pagehide", calar);

  window.addEventListener("keydown", e => {
    if (e.altKey && !e.ctrlKey && !e.shiftKey && e.code === "KeyD" && video) {
      e.preventDefault(); e.stopPropagation();
      chrome.storage.local.set({ ligado: !cfg.ligado });
    }
  }, true);
  chrome.storage.onChanged.addListener(m => {
    for (const k in m) cfg[k] = m[k].newValue ?? PADRAO[k];
    parado = false; falhas = 0;
    if (!video) return;
    if (m.ligado) { calar(); if (cfg.ligado) posicionar(); else devolver(); }
    if (!trechos.length) { qtdCues = 0; desde = Date.now(); tentouBaixar = false; }
    vigiar();
  });
  chrome.runtime.onMessage.addListener((m, _, responder) => {
    if (m.t === "ver" && video) responder(sit);     // só responde o quadro que tem o vídeo
  });

  chrome.storage.local.get().then(c => {
    cfg = { ...PADRAO, ...c };
    setInterval(vigiar, 700);
    setInterval(tique, 50);
  });
})();
