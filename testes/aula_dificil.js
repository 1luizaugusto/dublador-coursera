// Imita um player que cria a trilha por código e só busca as frases quando ela é ligada; depois as entrega em duas levas.
window.vazou = 0; v.addEventListener("ratechange", () => vazou++);
v.addTextTrack("subtitles", "English", "en"); const t = v.addTextTrack("subtitles", "Portuguese (Brazilian)", "pt-BR"); t.mode = "disabled";
let foi = false;
setInterval(() => { if (t.mode === "disabled" || foi) return; foi = true;
  const f = [[1, 5, "Esta é a primeira frase da aula difícil."], [5, 9, "Ela chegou só depois que a trilha foi ligada."], [9, 13, "E esta terceira frase chegou na segunda leva."]];
  const p = x => t.addCue(new VTTCue(...x)); p(f[0]); p(f[1]); setTimeout(() => p(f[2]), 2500); }, 300);
