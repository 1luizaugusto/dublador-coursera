"use strict";
// Só mostra a situação no ícone; a dublagem acontece na própria página.
const SELO = { ok: ["PT", "#137333"], espera: ["…", "#8a6100"], erro: ["!", "#b3261e"] };
chrome.runtime.onMessage.addListener((m, quem) => {
  if (m.t !== "situacao" || !quem.tab) return;
  const [text, color] = SELO[m.tipo] || ["", "#555555"], tabId = quem.tab.id;
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
});
