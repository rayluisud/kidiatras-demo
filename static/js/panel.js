// Panel lateral plegable. Se carga en <head> para aplicar la preferencia antes de pintar
// (así la página no «brinca» al abrir). La preferencia se guarda en este navegador.
(function () {
  var CLAVE = "kd-panel";
  var raiz = document.documentElement;
  var guardado = null;
  try { guardado = localStorage.getItem(CLAVE); } catch (e) { /* navegador sin almacenamiento */ }
  if (guardado === "plegado") raiz.classList.add("panel-plegado");

  function aplicar(boton, plegado) {
    raiz.classList.toggle("panel-plegado", plegado);
    var texto = plegado ? "Desplegar menú" : "Plegar menú";
    boton.setAttribute("aria-expanded", String(!plegado));
    boton.setAttribute("aria-label", texto);
    boton.title = texto;
    // Plegado solo se ven los íconos: el nombre aparece al pasar el mouse.
    document.querySelectorAll(".lateral .opcion").forEach(function (opcion) {
      var rotulo = opcion.querySelector(".rotulo");
      if (!rotulo) return;
      if (plegado && opcion.dataset.tituloOriginal === undefined) {
        // «Pacientes · Vista previa», «Caja · Llega en la etapa 3»
        var original = opcion.getAttribute("title") || "";
        var extra = opcion.querySelector(".etiqueta-pronto");
        var nota = original || (extra ? extra.textContent : "");
        opcion.dataset.tituloOriginal = original;
        opcion.title = rotulo.textContent + (nota ? " · " + nota : "");
      } else if (!plegado && opcion.dataset.tituloOriginal !== undefined) {
        if (opcion.dataset.tituloOriginal) opcion.title = opcion.dataset.tituloOriginal;
        else opcion.removeAttribute("title");
        delete opcion.dataset.tituloOriginal;
      }
    });
  }

  function preparar() {
    var boton = document.getElementById("plegar");
    if (!boton) return;
    aplicar(boton, raiz.classList.contains("panel-plegado"));
    boton.addEventListener("click", function () {
      var plegado = !raiz.classList.contains("panel-plegado");
      aplicar(boton, plegado);
      try { localStorage.setItem(CLAVE, plegado ? "plegado" : "abierto"); } catch (e) { /* sin almacenamiento */ }
    });
    // La animación solo al usar el botón, no cada vez que se abre una página.
    requestAnimationFrame(function () { requestAnimationFrame(function () { raiz.classList.add("panel-listo"); }); });
  }
  document.addEventListener("DOMContentLoaded", preparar);
  document.addEventListener("pantalla:nueva", preparar); // static/js/pantallas.js
})();

// Al enviar un formulario se bloquea el segundo clic y el botón lo muestra. Si el navegador no corre esto,
// el servidor de todos modos lo guarda una sola vez (app/Http/Middleware/UnaSolaVez.php).
(function () {
  function soltar(formulario) {
    delete formulario.dataset.enviando;
    formulario.classList.remove("enviando");
  }
  document.addEventListener("submit", function (evento) {
    var formulario = evento.target;
    if (evento.defaultPrevented || formulario.method !== "post") return;
    if (formulario.dataset.enviando) { evento.preventDefault(); return; }
    formulario.dataset.enviando = "1";
    formulario.classList.add("enviando");
    setTimeout(function () { soltar(formulario); }, 15000);
  });
  window.addEventListener("pageshow", function (evento) { // al regresar con «Atrás»
    if (evento.persisted) document.querySelectorAll("form.enviando").forEach(soltar);
  });
})();

// El correo de un aviso se ve completo, sin una barra para moverse dentro del recuadro.
(function () {
  function ajustar(marco) {
    var pagina = marco.contentDocument;
    if (pagina && pagina.body) marco.style.height = pagina.documentElement.offsetHeight + "px";
  }
  function ajustarTodos() { document.querySelectorAll("iframe[data-correo]").forEach(ajustar); }
  function preparar() {
    document.querySelectorAll("iframe[data-correo]").forEach(function (marco) {
      marco.addEventListener("load", function () { ajustar(marco); });
      ajustar(marco);
    });
  }
  document.addEventListener("DOMContentLoaded", preparar);
  document.addEventListener("pantalla:nueva", preparar);
  window.addEventListener("resize", ajustarTodos);
})();
