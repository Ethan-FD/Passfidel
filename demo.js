/* PassFidel – simulateur de démonstration. Tout reste dans le navigateur : rien n'est envoyé ni enregistré. */
(function () {
"use strict";
var EMAIL = "contact@passfidel.fr";
var COLORS = ["#2563eb", "#059669", "#8b5cf6", "#ea580c", "#be185d", "#0f172a"];
var EMOJIS = ["🥐", "☕", "✂️", "💐", "🍷", "🛒"];
var PRESETS = [
  { k: "🥐 Boulangerie", shop: "Boulangerie Lambert", reward: "1 viennoiserie offerte", color: 0, emoji: "🥐", goal: 10 },
  { k: "✂️ Coiffeur", shop: "Salon L’Atelier", reward: "-20 % sur votre coupe", color: 2, emoji: "✂️", goal: 8 },
  { k: "☕ Café", shop: "Café du Beffroi", reward: "1 café offert", color: 3, emoji: "☕", goal: 10 },
  { k: "💐 Fleuriste", shop: "Fleurs de Cambrai", reward: "1 bouquet de saison", color: 4, emoji: "💐", goal: 6 },
  { k: "🍷 Caviste", shop: "Cave des Halles", reward: "1 bouteille offerte", color: 5, emoji: "🍷", goal: 12 }
];
var TPL = [
  { t: "Client inactif", d: "Clients absents depuis 30 jours ou plus", m: "Bonjour {prénom}, vous nous manquez chez {commerce} ! Plus que {reste} avant : {récompense}.", f: function (c) { return c.j && c.last >= 30; } },
  { t: "Palier presque atteint", d: "Clients à 2 passages ou moins de la récompense", m: "Bravo {prénom} ! Plus que {reste} chez {commerce} pour obtenir : {récompense}.", f: function (c) { var r = goal() - cur(c); return c.j && r > 0 && r <= 2; } },
  { t: "Récompense à utiliser", d: "Clients dont la récompense est disponible", m: "{prénom}, votre récompense vous attend chez {commerce} : {récompense}. Passez nous voir cette semaine !", f: function (c) { return c.j && cur(c) >= goal(); } },
  { t: "Demande d’avis Google", d: "Clients passés aujourd’hui, le soir même", m: "Merci pour votre visite chez {commerce}, {prénom} ! Un avis Google nous aiderait beaucoup, 30 secondes suffisent.", f: function (c) { return c.j && c.last === 0; } },
  { t: "Offre du jour", d: "Tous les clients ayant la carte", m: "Aujourd’hui chez {commerce} : -10 % sur présentation de votre carte, {prénom}.", f: function (c) { return c.j; } }
];
var WHEN = ["maintenant", "ce soir à 18 h", "demain à 9 h"];
var CAPS = {
  1: "Aperçu de la carte de Camille, mise à jour en direct.",
  2: "Le client scanne le QR code du chevalet de caisse.",
  3: "Chaque scan met la carte du client à jour sur son téléphone.",
  4: "Les relances arrivent sur l’écran de verrouillage.",
  5: "La carte de Camille, alimentée par vos simulations."
};

function $(id) { return document.getElementById(id); }
function each(s, f) { Array.prototype.forEach.call(document.querySelectorAll(s), f); }
function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* thème et menu */
var root = document.documentElement, themeBtn = $("theme-toggle");
function applyTheme(t) { root.setAttribute("data-theme", t); try { localStorage.setItem("pf-theme", t); } catch (e) {} if (themeBtn) themeBtn.textContent = t === "dark" ? "☀️" : "🌙"; }
var st = null; try { st = localStorage.getItem("pf-theme"); } catch (e) {}
applyTheme(st || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
themeBtn.addEventListener("click", function () { applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark"); });
var burger = $("burger-btn"), mm = $("mobile-menu");
burger.addEventListener("click", function () { var o = mm.hidden; mm.hidden = !o; burger.setAttribute("aria-expanded", o); });
$("year").textContent = new Date().getFullYear();
each("[data-email]", function (a) { a.textContent = EMAIL; a.href = "mailto:" + EMAIL; });

/* données */
function seed(wallet) {
  return {
    shop: "Boulangerie Lambert", reward: "1 viennoiserie offerte", color: 0, bg: "gradient", emoji: "🥐",
    type: "stamps", goal: 10, pts: 100, wallet: wallet || "apple", welcome: true, added: false,
    notifs: 0, rewards: 0, clock: 581, day: [5, 7, 6, 9, 8, 13, 6], tpl: 0, when: 0, msg: TPL[0].m, log: [],
    clients: [
      { id: 0, n: "Camille", tel: "06 12 ·· ·· 34", st: 0, pt: 0, v: 0, last: 0, me: true, j: false },
      { id: 1, n: "Lucas", tel: "06 55 ·· ·· 21", st: 7, pt: 70, v: 11, last: 3, j: true },
      { id: 2, n: "Inès", tel: "07 61 ·· ·· 08", st: 9, pt: 92, v: 14, last: 1, j: true },
      { id: 3, n: "Hugo", tel: "06 20 ·· ·· 77", st: 1, pt: 12, v: 1, last: 41, j: true },
      { id: 4, n: "Léa", tel: "06 98 ·· ·· 45", st: 5, pt: 55, v: 6, last: 12, j: true },
      { id: 5, n: "Nadia", tel: "07 33 ·· ·· 19", st: 2, pt: 20, v: 2, last: 36, j: true }
    ]
  };
}
var S = seed(), scr = "wallet", busy = false, timers = [], step = 1, seen = { 1: true };
function cur(c) { return S.type === "stamps" ? c.st : c.pt; }
function goal() { return S.type === "stamps" ? S.goal : S.pts; }
function me() { return S.clients[0]; }
function joined() { return S.clients.filter(function (c) { return c.j; }); }
function later(ms, f) { timers.push(setTimeout(f, ms)); }
function clearT() { timers.forEach(clearTimeout); timers = []; }

/* QR code décoratif (motif stable, pas un vrai code) */
function qr(seedv) {
  var s = seedv * 9301 + 49297, out = "";
  function fi(x, y, ox, oy) { var dx = x - ox, dy = y - oy; if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null; return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4); }
  function on(x, y) {
    var a = fi(x, y, 0, 0), b = fi(x, y, 14, 0), c = fi(x, y, 0, 14);
    if (a !== null) return a; if (b !== null) return b; if (c !== null) return c;
    if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) return false;
    s = (s * 1103515245 + 12345) % 2147483648; return ((s >> 16) % 2) === 0;
  }
  for (var y = 0; y < 21; y++) for (var x = 0; x < 21; x++) if (on(x, y)) out += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
  return '<svg viewBox="-1 -1 23 23" aria-hidden="true"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/><g fill="#0f172a">' + out + "</g></svg>";
}
function shade(h) { var n = parseInt(h.slice(1), 16); function f(v) { return Math.round(v * 0.62); } return "rgb(" + f(n >> 16) + "," + f((n >> 8) & 255) + "," + f(n & 255) + ")"; }

/* téléphone */
var phone = $("d-phone");
function setScreen(s) { scr = s; phone.dataset.screen = s; }
function setCap(t) { $("d-cap").textContent = t; }
var toastT;
function toast(m) { var t = $("d-toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 2300); }
function burst() {
  var b = $("d-confetti"), cs = ["#2563eb", "#ea580c", "#059669", "#f59e0b", "#8b5cf6"]; b.innerHTML = "";
  if (reduce) return;
  for (var i = 0; i < 22; i++) { var e = document.createElement("i"), a = Math.random() * 6.28, d = 80 + Math.random() * 120; e.style.cssText = "--x:" + Math.cos(a) * d + "px;--y:" + (Math.sin(a) * d + 60) + "px;--r:" + Math.random() * 540 + "deg;background:" + cs[i % 5]; b.appendChild(e); }
  setTimeout(function () { b.innerHTML = ""; }, 1500);
}
function passHTML(c) {
  var col = COLORS[S.color], dk = shade(col), g = goal(), v = cur(c), body = "";
  var grad = "linear-gradient(135deg," + col + "," + dk + ")";
  var bg = S.bg === "uni" ? col : S.bg === "motif" ? "radial-gradient(circle at 20% 20%,rgba(255,255,255,.16) 0 2px,transparent 3px) 0 0/18px 18px," + grad : grad;
  if (S.type === "stamps") {
    var cols = g <= 6 ? 3 : g === 8 ? 4 : g === 12 ? 6 : 5;
    body = '<div class="d-stamps" style="grid-template-columns:repeat(' + cols + ',1fr)">';
    for (var i = 0; i < g; i++) body += '<i class="' + (i < v ? "on" : "") + '">' + (i < v ? S.emoji : "") + "</i>";
    body += "</div>";
  } else body = '<div class="d-pts"><b>' + v + "</b><span>/ " + g + ' points</span></div><div class="d-bar"><i style="width:' + Math.min(100, v / g * 100) + '%"></i></div>';
  var foot = S.type === "stamps" ? v + " / " + g + " tampons" : (g - v > 0 ? "Plus que " + (g - v) + " pts" : "Objectif atteint");
  return '<div class="d-pass" style="background:' + bg + '"><div class="d-pass-top"><span class="d-logo">' + S.emoji + "</span><b>" + esc(S.shop) + "</b></div>" + body +
    '<div class="d-pass-foot"><span>' + foot + "</span><span>" + esc(S.reward) + "</span></div>" + (v >= g ? '<div class="d-ready">🎁 Récompense disponible</div>' : "") +
    '<div class="d-pass-qr">' + qr(c.id + 7) + '<div class="d-beam"></div></div></div>';
}
function renderPhone() {
  phone.dataset.wallet = S.wallet;
  $("d-wname").textContent = "5G ▮▮▮"; $("d-wtitle").textContent = S.wallet === "apple" ? "Wallet" : "Google Wallet";
  $("d-pass").innerHTML = S.added ? passHTML(me()) : '<div class="d-empty"><b>Aucune carte pour l’instant</b>À l’étape 2, Camille scanne le QR code pour ajouter la carte de votre commerce.</div>';
  $("d-sheet-shop").textContent = S.shop; $("d-sheet-logo").textContent = S.emoji;
}
function flash() { var p = document.querySelector(".d-pass"); if (p) { p.classList.remove("flash"); void p.offsetWidth; p.classList.add("flash"); } }

/* rendu global */
function fillMsg(t) {
  var r = Math.max(0, goal() - cur(me())), unit = S.type === "stamps" ? "tampon" : "point";
  return t.replace(/\{prénom\}/g, "Camille").replace(/\{commerce\}/g, S.shop).replace(/\{récompense\}/g, S.reward).replace(/\{reste\}/g, r + " " + unit + (r > 1 ? "s" : ""));
}
function renderAll() {
  renderPhone();
  $("d-easel-shop").textContent = S.shop; $("d-tab-shop").textContent = "Caisse · " + S.shop;
  $("d-amount-box").hidden = S.type !== "points";
  renderClients(); renderLog(); renderCampaign(); renderDash();
}
function syncControls() {
  $("d-shop").value = S.shop; $("d-reward").value = S.reward; $("d-welcome").checked = S.welcome;
  function pr(id, v) { each("#" + id + " button", function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === String(v))); }); }
  pr("d-type", S.type); pr("d-goal", S.goal); pr("d-bg", S.bg); pr("d-wallet", S.wallet);
  $("d-goalbox").hidden = S.type !== "stamps";
  each("#d-colors button", function (b, i) { b.setAttribute("aria-pressed", String(i === S.color)); });
  each("#d-emojis button", function (b, i) { b.setAttribute("aria-pressed", String(EMOJIS[i] === S.emoji)); });
}

/* étape 1 : configuration */
PRESETS.forEach(function (p) {
  var b = document.createElement("button"); b.type = "button"; b.className = "d-chip"; b.textContent = p.k;
  b.addEventListener("click", function () { S.shop = p.shop; S.reward = p.reward; S.color = p.color; S.emoji = p.emoji; S.goal = p.goal; syncControls(); renderAll(); flash(); });
  $("d-presets").appendChild(b);
});
COLORS.forEach(function (c, i) {
  var b = document.createElement("button"); b.type = "button"; b.className = "d-sw"; b.style.background = c; b.setAttribute("aria-label", "Couleur " + (i + 1));
  b.addEventListener("click", function () { S.color = i; syncControls(); renderAll(); }); $("d-colors").appendChild(b);
});
EMOJIS.forEach(function (e) {
  var b = document.createElement("button"); b.type = "button"; b.className = "d-em"; b.textContent = e; b.setAttribute("aria-label", "Logo " + e);
  b.addEventListener("click", function () { S.emoji = e; syncControls(); renderAll(); }); $("d-emojis").appendChild(b);
});
function seg(id, fn) { $(id).addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { fn(b); syncControls(); renderAll(); } }); }
seg("d-type", function (b) { S.type = b.dataset.v; });
seg("d-goal", function (b) { S.goal = +b.dataset.v; });
seg("d-bg", function (b) { S.bg = b.dataset.v; });
seg("d-wallet", function (b) { S.wallet = b.dataset.v; });
$("d-shop").addEventListener("input", function (e) { S.shop = e.target.value.trim() || "Votre commerce"; renderAll(); });
$("d-reward").addEventListener("input", function (e) { S.reward = e.target.value.trim() || "Une surprise offerte"; renderAll(); });
$("d-welcome").addEventListener("change", function (e) { S.welcome = e.target.checked; });

/* étape 2 : distribution */
$("d-easel-qr").innerHTML = qr(99); $("d-cam-qr").innerHTML = qr(99);
function flowMark(n) { each("#d-flow li", function (li, i) { li.classList.toggle("on", i === n); li.classList.toggle("ok", i < n); }); }
function join() {
  var c = me(); if (c.j) return; c.j = true;
  if (S.welcome) { c.st = 1; c.pt = 10; c.v = 1; S.day[6]++; }
  S.added = true; log("Camille a ajouté la carte" + (S.welcome ? " (cadeau de bienvenue : " + (S.type === "stamps" ? "1 tampon" : "10 points") + ")" : ""));
}
function runAdd(cb) {
  if (busy) return; busy = true; $("d-add").disabled = true; clearT();
  setScreen("camera"); flowMark(0); setCap("Le client pointe l’appareil photo vers le QR code…");
  later(1500, function () { $("d-sheet").classList.add("on"); flowMark(1); setCap("Il touche « Ajouter » dans la fenêtre proposée."); });
  later(2700, function () { $("d-wbtn").classList.add("press"); });
  later(3400, function () {
    $("d-sheet").classList.remove("on"); $("d-wbtn").classList.remove("press");
    join(); setScreen("wallet"); flowMark(3); renderAll(); toast("✓ Carte ajoutée au Wallet"); setCap("La carte est dans le téléphone de Camille.");
    busy = false; $("d-add").disabled = false; $("d-add").textContent = "Rejouer le scan";
    if (cb) later(500, cb);
  });
}
$("d-add").addEventListener("click", function () { runAdd(); });

/* étape 3 : caisse */
function log(m) {
  var h = Math.floor(S.clock / 60), mi = S.clock % 60; S.clock += 2;
  S.log.unshift({ t: h + ":" + (mi < 10 ? "0" : "") + mi, m: m }); S.log = S.log.slice(0, 6);
}
function renderLog() { $("d-log").innerHTML = S.log.map(function (l) { return "<li><time>" + l.t + "</time><span>" + esc(l.m) + "</span></li>"; }).join(""); }
function renderClients() {
  var q = $("d-search").value.trim().toLowerCase(), h = "";
  S.clients.forEach(function (c) {
    if (q && c.n.toLowerCase().indexOf(q) < 0 && c.tel.replace(/ /g, "").indexOf(q.replace(/ /g, "")) < 0) return;
    var btn, info;
    if (!c.j) { btn = '<button type="button" class="btn ghost sm" data-act="add">Ajouter la carte</button>'; info = "Pas encore de carte"; }
    else {
      var ready = cur(c) >= goal();
      btn = ready ? '<button type="button" class="btn accent sm" data-act="gift" data-id="' + c.id + '">🎁 Offrir</button>' : '<button type="button" class="btn ghost sm" data-act="visit" data-id="' + c.id + '">' + (S.type === "stamps" ? "+1 tampon" : "+ points") + "</button>";
      info = c.v + " passage" + (c.v > 1 ? "s" : "") + " · " + (c.last === 0 ? "aujourd’hui" : "il y a " + c.last + " j");
    }
    h += '<li class="d-client' + (c.me ? " me" : "") + '"><span class="d-av">' + c.n[0] + "</span><div><b>" + c.n + (c.me ? " (téléphone à droite)" : "") + "</b><small>" + c.tel + " · " + info + '</small><div class="d-mini"><i style="width:' + (c.j ? Math.min(100, cur(c) / goal() * 100) : 0) + '%"></i></div></div><div>' + btn + "</div></li>";
  });
  $("d-clients").innerHTML = h || '<li class="d-hint">Aucun client ne correspond à cette recherche.</li>';
}
function scanAnim(cb) {
  if (scr !== "wallet") setScreen("wallet");
  phone.classList.add("scanning"); setCap("Le commerçant scanne le QR code de la carte…");
  later(1150, function () { phone.classList.remove("scanning"); cb(); });
}
function apply(c, add) {
  var before = cur(c);
  if (S.type === "stamps") c.st += 1; else c.pt += add;
  c.v++; c.last = 0; S.day[6]++;
  log(c.n + " : " + (S.type === "stamps" ? "+1 tampon" : "+" + add + " points") + " (" + cur(c) + " / " + goal() + ")");
  renderAll();
  if (c.me) {
    flash();
    if (before < goal() && cur(c) >= goal()) { toast("🎁 Récompense débloquée !"); burst(); setCap("Camille a gagné : " + S.reward + "."); }
    else { toast("✓ " + (S.type === "stamps" ? "Tampon ajouté" : "+" + add + " points") + " · " + cur(c) + " / " + goal()); setCap("La carte se met à jour sur le téléphone de Camille."); }
  }
}
function visit(c) {
  var add = Math.max(1, Math.round(parseFloat($("d-amount").value) || 1));
  if (!c.me) { apply(c, add); return; }
  if (busy) return;
  if (!c.j) { runAdd(function () { visit(c); }); return; }
  busy = true;
  scanAnim(function () { apply(c, add); busy = false; });
}
function gift(c) {
  if (S.type === "stamps") c.st -= S.goal; else c.pt -= S.pts;
  S.rewards++; log(c.n + " : récompense offerte (" + S.reward + ")"); renderAll();
  if (c.me) { toast("🎁 Récompense utilisée en caisse"); flash(); setCap("La carte repart de zéro pour un nouveau cycle."); }
}
$("d-scan").addEventListener("click", function () { visit(me()); });
$("d-search").addEventListener("input", renderClients);
$("d-clients").addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return;
  if (b.dataset.act === "add") { runAdd(); return; }
  var c = S.clients[+b.dataset.id];
  if (b.dataset.act === "visit") visit(c); else gift(c);
});

/* étape 4 : relances */
function audience() { return S.clients.filter(TPL[S.tpl].f); }
function renderCampaign() {
  var h = "";
  TPL.forEach(function (t, i) { h += '<button type="button" data-i="' + i + '" aria-pressed="' + (i === S.tpl) + '">' + t.t + "<small>" + t.d + "</small></button>"; });
  $("d-tpl").innerHTML = h;
  var a = audience(), names = a.slice(0, 4).map(function (c) { return c.n; }).join(", ");
  $("d-aud").innerHTML = a.length ? "<b>" + a.length + " client" + (a.length > 1 ? "s" : "") + " concerné" + (a.length > 1 ? "s" : "") + "</b> sur " + joined().length + " : " + names + (a.length > 4 ? "…" : "") + "."
    : "Aucun client concerné aujourd’hui. Essayez un autre scénario.";
  $("d-prev").textContent = fillMsg(S.msg);
  $("d-count").textContent = "(" + S.msg.length + " / 160)";
}
$("d-tpl").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; S.tpl = +b.dataset.i; S.msg = TPL[S.tpl].m; $("d-msg").value = S.msg; renderCampaign(); });
$("d-msg").addEventListener("input", function (e) { S.msg = e.target.value; renderCampaign(); });
$("d-vars").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; var t = $("d-msg"); t.setRangeText(b.dataset.v, t.selectionStart, t.selectionEnd, "end"); S.msg = t.value; t.focus(); renderCampaign(); });
$("d-when").addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return;
  each("#d-when button", function (x, i) { x.setAttribute("aria-pressed", String(x === b)); if (x === b) S.when = i; });
});
$("d-send").addEventListener("click", function () {
  var n = Math.max(1, audience().length); S.notifs += n;
  log("Relance « " + TPL[S.tpl].t + " » " + (S.when ? "programmée " + WHEN[S.when] : "envoyée") + " à " + n + " client" + (n > 1 ? "s" : ""));
  renderAll();
  if (S.when) { toast("Relance programmée " + WHEN[S.when]); setCap("Programmée : " + n + " client(s) la recevront " + WHEN[S.when] + "."); return; }
  var box = $("d-notifs");
  box.innerHTML = '<button type="button" class="d-notif"><span class="d-logo">' + S.emoji + "</span><span><small>maintenant</small><b>" + esc(S.shop) + "</b>" + esc(fillMsg(S.msg)) + "</span></button>";
  setScreen("lock"); setCap("Le message arrive sur l’écran de verrouillage. Touchez-le pour ouvrir la carte.");
  clearT(); later(7000, function () { if (scr === "lock") setScreen("wallet"); });
});
$("d-notifs").addEventListener("click", function () { setScreen("wallet"); setCap(CAPS[4]); });

/* étape 5 : suivi */
function renderDash() {
  var J = joined(), n = J.length, back = J.filter(function (c) { return c.v >= 2; }).length, act = J.filter(function (c) { return c.last < 30; }).length;
  var k = [[n, "clients avec la carte"], [S.day.reduce(function (a, b) { return a + b; }, 0), "passages sur 7 jours"], [n ? Math.round(back / n * 100) + " %" : "0 %", "taux de retour"], [act, "clients actifs (30 j)"], [S.rewards, "récompenses offertes"], [S.notifs, "relances envoyées"]];
  $("d-kpis").innerHTML = k.map(function (x) { return '<div class="d-kpi"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("");
  var max = Math.max.apply(null, S.day), days = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."], h = "";
  S.day.forEach(function (v, i) { var d = new Date(); d.setDate(d.getDate() - (6 - i)); h += '<div><em>' + v + '</em><i style="height:' + Math.max(4, v / max * 100) + '%"></i><small>' + (i === 6 ? "auj." : days[d.getDay()]) + "</small></div>"; });
  $("d-chart").innerHTML = h;
  $("d-top").innerHTML = J.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 3).map(function (c) {
    return "<li><b>" + c.n + "</b><span>" + c.v + ' passages</span><div class="d-mini"><i style="width:' + Math.min(100, cur(c) / goal() * 100) + '%"></i></div></li>';
  }).join("");
}
$("d-csv").addEventListener("click", function () {
  var rows = [["Nom", "Téléphone", "Passages", "Tampons", "Points", "Dernière visite (jours)"]].concat(joined().map(function (c) { return [c.n, c.tel, c.v, c.st, c.pt, c.last]; }));
  var csv = "\ufeff" + rows.map(function (r) { return r.join(";"); }).join("\n");
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "clients-passfidel-demo.csv";
  document.body.appendChild(a); a.click(); a.remove(); toast("Fichier client exporté");
});
$("d-reset").addEventListener("click", function () {
  clearT(); busy = false; S = seed(S.wallet); setScreen("wallet"); $("d-msg").value = S.msg; $("d-add").disabled = false; $("d-add").textContent = "Simuler le scan du client";
  flowMark(-1); syncControls(); renderAll(); go(1); toast("Démonstration remise à zéro");
});

/* navigation entre étapes */
function go(n) {
  step = n; seen[n] = true;
  each(".d-panel", function (p) { p.classList.toggle("on", +p.dataset.step === n); });
  each(".d-step", function (b) { var i = +b.dataset.step; b.classList.toggle("on", i === n); b.classList.toggle("done", i !== n && !!seen[i]); });
  var ab = document.querySelector(".d-step.on"); if (ab && ab.scrollIntoView) ab.scrollIntoView({ inline: "center", block: "nearest" });
  if (scr === "lock" && n !== 4) setScreen("wallet");
  if (!busy) setCap(CAPS[n]);
  try { history.replaceState(null, "", "#etape-" + n); } catch (e) {}
  var t = $("d-steps"); if (t.scrollIntoView && scrollY > 0) window.scrollTo({ top: Math.max(0, t.getBoundingClientRect().top + scrollY - 70), behavior: reduce ? "auto" : "smooth" });
}
each(".d-step", function (b) { b.addEventListener("click", function () { go(+b.dataset.step); }); });
each("[data-go]", function (b) { b.addEventListener("click", function () { go(+b.dataset.go); }); });

/* démarrage */
$("d-msg").value = S.msg; flowMark(-1); syncControls(); renderAll();
var m = /^#etape-([1-5])$/.exec(location.hash); go(m ? +m[1] : 1);
if (!m) window.scrollTo(0, 0);
})();
