// Un sonido por acción, junto con lo que se mueve, y nunca dos encimados. Son grabaciones hechas por Google para apps, todas de la misma familia
// (static/sonidos/LICENCIA.txt). Se apagan en Mi cuenta o en Seguridad y se recuerda en ese equipo. En iPhone, el navegador las calla cuando el
// celular está en silencio. Los cambios de pantalla los avisa static/js/pantallas.js.
(function () {
  var Audio = window.AudioContext || window.webkitAudioContext, Aparte = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var CLAVE = "kd-sonidos", AQUI = document.currentScript.src;
  if (!Audio || !Aparte || !window.fetch) return;
  document.documentElement.classList.add("suena"); // con esto se ve el botón para apagarlos

  // Cuánto se baja cada una para que suenen parejas. Cambiar de pantalla es lo que más se repite: es lo más bajito.
  var FUERZA = { der: 0.262, izq: 0.334, ida: 0.523, vuelta: 0.709, bien: 0.078, mal: 0.43, si: 0.12, no: 0.119 };

  function encendidos() {
    try { return localStorage.getItem(CLAVE) !== "no"; } catch (e) { return true; }
  }

  // ---------- Traerlas ----------
  var listas = {};
  function trae(cual) {
    return listas[cual] || (listas[cual] = fetch(AQUI.replace("js/sonidos.js", "sonidos/" + cual + ".mp3")).then(function (r) {
      if (!r.ok) throw new Error(cual);
      return r.arrayBuffer();
    }).then(function (b) {
      return new Promise(function (si, no) { new Aparte(2, 1, 44100).decodeAudioData(b, si, no); });
    }).then(function (b) { // el MP3 empieza con un silencio, distinto en cada navegador: se brinca
      var m = b.getChannelData(0), i = 0;
      while (i < m.length && Math.abs(m[i]) < 0.0005) i++;
      return { b: b, desde: i / b.sampleRate };
    }).catch(function (e) { listas[cual] = null; throw e; })); // se vuelve a intentar la próxima vez
  }
  function traeTodas() { Object.keys(FUERZA).forEach(function (cual) { trae(cual).catch(function () {}); }); }

  // ---------- Encender el audio ----------
  var aparato = null, sonando = null, dormir = 0;
  function arma() {
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* no se puede */ } // sin parar la música que esté puesta
    aparato = new Audio();
  }
  function despierta() {
    if (!aparato) arma();
    clearTimeout(dormir);
    dormir = setTimeout(function () { if (aparato && aparato.state === "running") aparato.suspend(); }, 20000); // que no gaste pila
    return aparato.state === "running" ? Promise.resolve() : aparato.resume();
  }

  // Si el audio tardó en encender, se queda callado: tarde ya no va con lo que se ve
  function suena(cual, espera) {
    if (!encendidos()) return;
    var pedido = performance.now();
    Promise.all([trae(cual), despierta()]).then(function (r) {
      var paso = performance.now() - pedido;
      if (paso > 120) return;
      var t = Math.max(aparato.currentTime, aparato.currentTime + (espera || 0) - paso / 1000), pieza = aparato.createBufferSource(), nivel = aparato.createGain();
      if (sonando) sonando.gain.setTargetAtTime(0, t, 0.03); // la anterior se va apagando
      sonando = nivel;
      nivel.gain.value = FUERZA[cual];
      pieza.buffer = r[0].b;
      pieza.connect(nivel).connect(aparato.destination);
      pieza.start(t, r[0].desde);
    }).catch(function () { /* el navegador todavía no deja, o no hay internet */ });
  }

  // ---------- Qué suena con cada cosa ----------
  addEventListener("change", function (e) {
    var cosa = e.target;
    if (!cosa.matches) return;
    if (cosa.matches("[data-sonidos]")) {
      try { localStorage.setItem(CLAVE, cosa.checked ? "si" : "no"); } catch (e2) { /* navegador sin almacenamiento */ }
      if (cosa.checked) traeTodas();
    }
    if (cosa.matches(".dar-vuelta")) suena(cosa.checked ? "ida" : "vuelta");
    else if (cosa.matches("input[type=checkbox]")) suena(cosa.checked ? "si" : "no");
    else if (cosa.closest(".pestanas")) suena("der"); // las secciones de la ficha, en el celular
  }, true);

  addEventListener("click", function (e) { // lo que se abre y se cierra ahí mismo
    var abre = e.target.closest && e.target.closest("summary");
    if (abre) suena(abre.parentNode.open ? "no" : "si");
  }, true);

  function noticia() { // lo que se guardó, o por qué no
    if (document.querySelector(".errorlist, [data-recien=error]")) return "mal";
    return document.querySelector("[data-recien=success]") ? "bien" : "";
  }
  document.addEventListener("pantalla:mueve", function (e) {
    var hay = noticia();
    if (hay) suena(hay, 0.05);
    else if (e.detail.que !== "igual") suena(e.detail.hacia > 0 ? "der" : "izq");
  });
  document.addEventListener("DOMContentLoaded", function () {
    preparar();
    var hay = noticia();
    if (hay) requestAnimationFrame(function () { suena(hay, 0.05); }); // después de mandar un formulario; si el navegador pide tocar algo antes, se queda callado
  });

  function preparar() { document.querySelectorAll("[data-sonidos]").forEach(function (boton) { boton.checked = encendidos(); }); }
  document.addEventListener("pantalla:nueva", preparar);

  // Se va encendiendo desde que se pone el dedo o se baja el mouse, para que salga a tiempo
  if (encendidos()) traeTodas();
  addEventListener("pointerdown", function (e) {
    if (!encendidos()) return;
    if (e.pointerType === "mouse" || aparato) despierta().catch(function () {}); else arma();
  }, { passive: true });
  addEventListener("touchend", function () { if (encendidos()) despierta().catch(function () {}); }, { passive: true });
  addEventListener("pagehide", function () {
    clearTimeout(dormir);
    if (aparato) aparato.close().catch(function () {});
    aparato = sonando = null;
  });
})();
