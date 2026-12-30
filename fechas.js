// Las fechas, al día en que se abre: lo que era de ayer sigue siendo de ayer. Va al final de cada página, para que nunca se vean las viejas.
(function () {
  var UN_DIA = 86400000;
  function leer(texto) { var p = texto.split("/"); return Date.UTC(p[2], p[1] - 1, p[0]); } // sin hora ni zona: el cambio de horario no las mueve
  function dos(n) { return (n < 10 ? "0" : "") + n; }
  function acomodar() {
    var hoy = new Date(), pasaron = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - leer(document.documentElement.dataset.hecha);
    if (!(Math.abs(pasaron) >= UN_DIA)) return;
    function mover(texto) { var d = new Date(leer(texto) + pasaron); return dos(d.getUTCDate()) + "/" + dos(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); }

    var textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = textos.nextNode())) if (n.data.indexOf("/") > 0) n.data = n.data.replace(/\d{2}\/\d{2}\/\d{4}/g, mover);
    document.querySelectorAll("[data-desde]").forEach(function (p) { p.textContent = p.textContent.replace(/\d{4}/, mover(p.dataset.desde).slice(6)); });
  }
  acomodar();
  document.addEventListener("pantalla:nueva", acomodar);
})();
