/* PassFidel – FAQ : recherche, filtre par mot, dépliage, lien direct vers une réponse. */
(function () {
"use strict";
function $(id) { return document.getElementById(id); }
function each(s, f) { Array.prototype.forEach.call(document.querySelectorAll(s), f); }
function norm(t) { return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " "); }

/* thème, menu, année */
var root = document.documentElement, tb = $("theme-toggle");
function theme(t) { root.setAttribute("data-theme", t); try { localStorage.setItem("pf-theme", t); } catch (e) {} if (tb) tb.textContent = t === "dark" ? "☀️" : "🌙"; }
var saved = null; try { saved = localStorage.getItem("pf-theme"); } catch (e) {}
theme(saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
tb.addEventListener("click", function () { theme(root.getAttribute("data-theme") === "dark" ? "light" : "dark"); });
var bg = $("burger-btn"), mm = $("mobile-menu");
bg.addEventListener("click", function () { var o = mm.hidden; mm.hidden = !o; bg.setAttribute("aria-expanded", o); });
$("year").textContent = new Date().getFullYear();

/* recherche */
var items = Array.prototype.slice.call(document.querySelectorAll(".f-item")), cats = Array.prototype.slice.call(document.querySelectorAll(".f-cat"));
var idx = items.map(function (el) { return norm(el.textContent + " " + (el.dataset.kw || "")); });
var input = $("f-q"), count = $("f-count"), none = $("f-none"), opened = [], t;
function run() {
  var q = norm(input.value).trim(), words = q ? q.split(/\s+/) : [], shown = 0;
  opened.forEach(function (el) { el.open = false; }); opened = [];
  items.forEach(function (el, i) {
    var ok = words.every(function (w) { return idx[i].indexOf(w) > -1; });
    el.hidden = !ok; if (ok) shown++;
  });
  cats.forEach(function (c) { c.hidden = !c.querySelector(".f-item:not([hidden])"); });
  if (words.length && shown <= 5) items.forEach(function (el) { if (!el.hidden) { el.open = true; opened.push(el); } });
  none.hidden = shown > 0;
  count.textContent = words.length ? shown + (shown > 1 ? " réponses trouvées" : " réponse trouvée") + " sur " + items.length : items.length + " questions";
}
input.addEventListener("input", function () { clearTimeout(t); t = setTimeout(run, 120); });
var pre = new URLSearchParams(location.search).get("q"); if (pre) { input.value = pre; run(); }

/* tout déplier / replier */
$("f-open").addEventListener("click", function () { items.forEach(function (el) { if (!el.hidden) el.open = true; }); });
$("f-close").addEventListener("click", function () { items.forEach(function (el) { el.open = false; }); opened = []; });

/* lien direct vers une réponse */
function openHash() {
  var id = decodeURIComponent(location.hash.slice(1)), el = id && $(id);
  if (el && el.classList.contains("f-item")) { el.hidden = false; el.open = true; setTimeout(function () { el.scrollIntoView({ block: "center" }); }, 30); }
}
window.addEventListener("hashchange", openHash); openHash();
each(".f-copy", function (b) {
  b.addEventListener("click", function () {
    var url = location.href.split("#")[0] + "#" + b.dataset.id, old = b.textContent;
    function done() { b.textContent = "Lien copié ✓"; setTimeout(function () { b.textContent = old; }, 2000); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt("Copiez ce lien :", url); });
    else prompt("Copiez ce lien :", url);
  });
});
})();
