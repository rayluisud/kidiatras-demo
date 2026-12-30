// Lo que el estilo solo no puede: la onda que sale del dedo, la Kidicard que sigue al mouse y las cifras que suben en el portal.
// Si no corre, todo funciona igual (static/css/movimiento.css).
(function () {
  var SE_TOCA = "button, .boton, a.opcion, a.acceso, a.dato, .nino, .hermanitos a, a.fila, .filtro-chips a, .lista-avisos a, .fab, a.pestana";
  if (!Element.prototype.animate) return;

  document.addEventListener("pointerdown", function (e) {
    var cosa = e.button === 0 && e.target.closest && e.target.closest(SE_TOCA);
    if (!cosa || cosa.disabled || cosa.matches(".plegar")) return;
    if (cosa.matches(".pestana")) cosa = cosa.querySelector(".pildora");
    if (getComputedStyle(cosa).position === "static") cosa.style.position = "relative";
    var caja = cosa.getBoundingClientRect(), x = e.clientX - caja.left, y = e.clientY - caja.top;
    var radio = Math.hypot(Math.max(x, caja.width - x), Math.max(y, caja.height - y));
    var marco = document.createElement("span"), onda = document.createElement("i");
    marco.className = "toque";
    marco.setAttribute("aria-hidden", "true");
    onda.style.cssText = "width:" + 2 * radio + "px;height:" + 2 * radio + "px;left:" + (x - radio) + "px;top:" + (y - radio) + "px";
    marco.appendChild(onda);
    cosa.prepend(marco);
    onda.animate([{ transform: "scale(0)", opacity: 1 }, { transform: "scale(1)", opacity: 0 }], { duration: 600, easing: "cubic-bezier(.2,.7,.3,1)" })
      .finished.catch(function () {}).then(function () { marco.remove(); });
  }, { passive: true });
  document.addEventListener("touchstart", function () {}, { passive: true }); // en iPhone, sin esto no se ve el botón hundido

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".voltear").forEach(function (tarjeta) {
      tarjeta.classList.add("recien");
      tarjeta.addEventListener("change", function () { tarjeta.classList.remove("recien"); });
      if (!matchMedia("(hover: hover)").matches) return;
      tarjeta.addEventListener("pointermove", function (e) {
        var caja = tarjeta.getBoundingClientRect();
        tarjeta.style.setProperty("--ry", ((e.clientX - caja.left) / caja.width - 0.5) * 14 + "deg");
        tarjeta.style.setProperty("--rx", (0.5 - (e.clientY - caja.top) / caja.height) * 10 + "deg");
      });
      tarjeta.addEventListener("pointerleave", function () {
        tarjeta.style.removeProperty("--ry");
        tarjeta.style.removeProperty("--rx");
      });
    });

    // Solo con los papás: en el sistema las cifras de dinero se ven de una vez, para que nadie lea una a medias.
    document.querySelectorAll(".portal .dato .valor, .portal .nino-datos b").forEach(function (cifra) {
      var nodo = cifra.firstChild, partes = nodo && nodo.nodeType === 3 && /^(\s*[−-]?\$?)([\d,]+)((?:\.\d+)?)(?!\d*\/)([\s\S]*)$/.exec(nodo.data);
      var final = nodo && nodo.data, hasta = partes && parseInt(partes[2].replace(/,/g, ""), 10), empezo;
      if (!hasta || hasta > 99999) return;
      function paso(ahora) {
        empezo = empezo || ahora;
        var va = Math.min(1, (ahora - empezo) / 700);
        nodo.data = va === 1 ? final : partes[1] + Math.round(hasta * (1 - Math.pow(1 - va, 3))).toLocaleString("en-US") + partes[3] + partes[4];
        if (va < 1) requestAnimationFrame(paso);
      }
      requestAnimationFrame(paso);
      setTimeout(function () { nodo.data = final; }, 1200); // por si la pantalla estaba apagada
    });
  });
})();
