/* PassFidel – finitions : ombre de l'en-tête au défilement et apparition progressive des blocs. */
(function () {
  var d = document, h = d.documentElement;
  var hd = d.querySelector("header.top");
  function onScroll() { if (hd) hd.classList.toggle("scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  if (!("IntersectionObserver" in window) || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  h.classList.add("js");
  var sel = ".sec-head,.pf-card,.offer,.kit-card,.stat-card,.compare-col,.testimonial,.about,.faq details,.cta,.d-card,.d-kpi";
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; el.classList.add("in"); io.unobserve(el);
      setTimeout(function () { el.classList.remove("reveal", "in"); el.style.transitionDelay = ""; }, 1100);
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });
  d.querySelectorAll(sel).forEach(function (el, i) { el.classList.add("reveal"); el.style.transitionDelay = Math.min((i % 4) * 70, 210) + "ms"; io.observe(el); });
})();
