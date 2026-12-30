// Lo que el estilo solo no puede: que las ondas no brinquen al cambiar de pantalla, la onda que sale del dedo, la Kidicard que sigue al
// mouse y las cifras que suben en el portal. Se carga en <head>, antes de pintar. Si no corre, todo funciona igual (static/css/movimiento.css).
// Las pantallas que siguen llegan sin recargar (static/js/pantallas.js): se preparan igual que la primera.
(function () {
  var raiz = document.documentElement, EN = document.currentScript.dataset.en;
  function dato(cual, valor) {
    try {
      if (valor === undefined) return sessionStorage.getItem("kd-" + cual);
      sessionStorage.setItem("kd-" + cual, valor);
    } catch (e) { /* navegador sin almacenamiento */ }
    return null;
  }

  // La entrada completa se ve al llegar; de ahí en adelante, de una pantalla a otra solo entra lo que cambió.
  function llega(en, dePaso) {
    // Las ondas y el bebé van con la hora: cada pantalla los toma donde iban (1560 s: ahí todos completan sus vueltas).
    raiz.style.setProperty("--reloj", -(Date.now() / 1000 % 1560).toFixed(2) + "s");
    raiz.classList.toggle("de-paso", dePaso);
    dato("donde", en);
  }
  var alCargar = dato("donde") === EN;
  llega(EN, alCargar);
  addEventListener("pageswap", function () { raiz.classList.toggle("lejos", scrollY > 40); });
  addEventListener("pagereveal", function (e) {
    raiz.classList.remove("lejos");
    if (!e.viewTransition) return;
    raiz.classList.add("vt");
    if (scrollY > 40) raiz.classList.add("lejos"); // al regresar a donde iba
    e.viewTransition.finished.finally(function () { raiz.classList.remove("lejos"); });
  });
  document.addEventListener("DOMContentLoaded", function () { prepara(alCargar); });
  document.addEventListener("pantalla:nueva", function (e) {
    llega(e.detail.en, e.detail.mismo);
    prepara(e.detail.mismo);
  });

  var SE_TOCA = "button, .boton, a.opcion, a.acceso, a.dato, .nino, .hermanitos a, a.fila, .filtro-chips a, .lista-avisos a, .fab, a.pestana";
  document.addEventListener("pointerdown", function (e) {
    var cosa = Element.prototype.animate && e.button === 0 && e.target.closest && e.target.closest(SE_TOCA);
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
  document.addEventListener("click", function (e) { // lo que se abre ahí mismo se ve completo, sin quedar debajo del menú
    var parte = e.target.closest && e.target.closest("summary") && e.target.closest("details");
    if (parte) requestAnimationFrame(function () {
      if (parte.open) parte.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  });
  document.addEventListener("touchstart", function () {}, { passive: true }); // en iPhone, sin esto no se ve el botón hundido

  function prepara(dePaso) {
    [".lateral", ".barra-abajo"].forEach(function (menu) {
      var activa = document.querySelector(menu + " .activa"), cual = activa ? activa.textContent.trim() : "";
      if (activa && dato(menu) === cual) activa.classList.add("quieta");
      dato(menu, cual);
    });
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
    if (dePaso) return; // y solo al llegar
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
  }
})();
