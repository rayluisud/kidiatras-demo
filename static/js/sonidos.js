// Los sonidos al tocar: un «pop» en los botones, dos notas al cambiar de pantalla, el aire de la Kidicard al voltearse y cómo salió lo que se
// guardó. Los hace el navegador, sin archivos. Se apagan en Mi cuenta o en Seguridad y se recuerda en ese equipo. En iPhone, el navegador
// los calla cuando el celular está en silencio.
(function () {
  var Audio = window.AudioContext || window.webkitAudioContext, CLAVE = "kd-sonidos";
  if (!Audio) return;
  document.documentElement.classList.add("suena"); // con esto se ve el botón para apagarlos

  function encendidos() {
    try { return localStorage.getItem(CLAVE) !== "no"; } catch (e) { return true; }
  }

  // ---------- Cada sonido, con cuánto dura en segundos ----------
  var aparato = null, salida = null, dormir = 0;

  // Una nota que sube o baja de tono y se apaga sola
  function nota(en, de, a, dura, fuerza, forma) {
    var o = aparato.createOscillator(), v = aparato.createGain();
    o.type = forma || "sine";
    o.frequency.setValueAtTime(de, en);
    o.frequency.exponentialRampToValueAtTime(a, en + dura * 0.7);
    v.gain.setValueAtTime(0.0001, en);
    v.gain.exponentialRampToValueAtTime(fuerza, en + 0.004);
    v.gain.exponentialRampToValueAtTime(fuerza * 0.02, en + dura);
    v.gain.linearRampToValueAtTime(0, en + dura + 0.008);
    o.connect(v).connect(salida);
    o.start(en);
    o.stop(en + dura + 0.01);
  }

  // Aire que pasa: ruido por un filtro que sube y baja
  function aire(en, dura, fuerza) {
    var cuantas = Math.ceil(aparato.sampleRate * dura), hoja = aparato.createBuffer(1, cuantas, aparato.sampleRate), m = hoja.getChannelData(0);
    for (var i = 0; i < cuantas; i++) m[i] = Math.random() * 2 - 1;
    var r = aparato.createBufferSource(), f = aparato.createBiquadFilter(), v = aparato.createGain();
    r.buffer = hoja;
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(500, en);
    f.frequency.exponentialRampToValueAtTime(2400, en + dura * 0.45);
    f.frequency.exponentialRampToValueAtTime(600, en + dura);
    v.gain.setValueAtTime(0.0001, en);
    v.gain.exponentialRampToValueAtTime(fuerza, en + dura * 0.4);
    v.gain.exponentialRampToValueAtTime(0.0001, en + dura);
    r.connect(f).connect(v).connect(salida);
    r.start(en);
  }

  var SONIDOS = {
    toque: [0.075, function (t) { // cada vez un poquito distinto, para que no canse
      var tono = 0.95 + Math.random() * 0.1;
      nota(t, 430 * tono, 860 * tono, 0.075, 0.5);
    }],
    cambio: [0.125, function (t) { nota(t, 560, 740, 0.055, 0.36); nota(t + 0.05, 840, 1110, 0.075, 0.42); }],
    regreso: [0.125, function (t) { nota(t, 800, 640, 0.055, 0.36); nota(t + 0.05, 580, 440, 0.075, 0.42); }],
    voltear: [0.47, function (t) { aire(t, 0.4, 0.6); nota(t + 0.38, 420, 700, 0.08, 0.42); }], // cae cuando la tarjeta termina de voltearse
    bien: [0.42, function (t) { nota(t, 659, 660, 0.2, 0.32); nota(t + 0.1, 988, 989, 0.32, 0.32); nota(t + 0.1, 1976, 1977, 0.16, 0.06); }],
    mal: [0.33, function (t) { nota(t, 330, 300, 0.14, 0.34, "triangle"); nota(t + 0.12, 247, 220, 0.21, 0.34, "triangle"); }]
  };

  // ---------- Encender el audio y tocar ----------
  function despierta() {
    if (!aparato) {
      try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* no se puede */ } // sin parar la música que esté puesta
      aparato = new Audio();
      salida = aparato.createGain();
      salida.gain.value = 0.5;
      salida.connect(aparato.destination);
    }
    clearTimeout(dormir);
    dormir = setTimeout(function () { if (aparato && aparato.state === "running") aparato.suspend(); }, 4000); // que no gaste pila
    return aparato.state === "running" ? Promise.resolve() : aparato.resume();
  }

  var ultimo = 0;
  function toca(cual) { // contesta cuántos milisegundos falta para que se acabe de oír
    if (!encendidos() || Date.now() - ultimo < 40) return Promise.resolve(0);
    ultimo = Date.now();
    var pedido = ultimo;
    return despierta().then(function () {
      if (Date.now() - pedido > 400) return 0; // tarde ya no va con el toque
      var dura = SONIDOS[cual][0], tarda = Math.min(0.12, (aparato.baseLatency || 0) + (aparato.outputLatency || 0));
      SONIDOS[cual][1](aparato.currentTime + 0.003);
      return (dura * 0.85 + tarda) * 1000; // lo último ya casi no se oye
    }).catch(function () { return 0; });
  }

  // ---------- Qué suena con cada cosa ----------
  var QUE = [
    ["voltear", ".dar-vuelta"],
    ["regreso", ".volver, .opcion-boton"],
    ["cambio", ".pestana, a.opcion, .hermanitos a, .filtro-chips a, .plegar, .avatar-movil, .logo, .logo-movil"],
    ["toque", "a[href], button, summary, select, input[type=checkbox], input[type=radio]"]
  ];
  var sonando = null;
  addEventListener("click", function (e) {
    sonando = null;
    var cosa = e.target.closest && e.target.closest("a[href], button, summary, select, input");
    if (!cosa || cosa.disabled || cosa.matches("[data-sonidos], [aria-disabled=true]")) return;
    for (var i = 0; i < QUE.length; i++) if (cosa.matches(QUE[i][1])) { sonando = toca(QUE[i][0]); return; }
  }, true);
  // Se va encendiendo desde que se levanta el dedo o se baja el mouse, para que salga a tiempo
  addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse" && encendidos()) despierta().catch(function () {}); }, { passive: true });
  addEventListener("touchend", function () { if (encendidos()) despierta().catch(function () {}); }, { passive: true });

  // Al cambiar de pantalla el navegador corta el sonido. Si contesta más rápido de lo que dura (guardada en el celular, o en la propia
  // computadora), se le da lo que falte; con el servidor de por medio no hace falta esperar nada.
  function contesta() {
    var n = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    return n && n.responseStart ? n.responseStart : 0;
  }
  var yendo = 0;
  addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || !sonando || !encendidos() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target || a.hasAttribute("download") || a.origin !== location.origin || a.hash) return;
    var gana = contesta();
    if (gana > 130) return;
    e.preventDefault();
    var va = ++yendo;
    function ir() { if (va === yendo) { yendo++; location.href = a.href; } }
    sonando.then(function (falta) { setTimeout(ir, Math.max(0, falta - gana)); });
    setTimeout(ir, 260); // pase lo que pase con el audio
  });

  // ---------- Al llegar: cómo salió, y el botón para apagarlos ----------
  document.addEventListener("DOMContentLoaded", function () {
    var como = document.querySelector("[data-recien=error], .errorlist") ? "mal" : document.querySelector("[data-recien=success]") ? "bien" : "";
    if (como) setTimeout(function () { toca(como); }, 180); // si el navegador pide tocar algo antes, se queda callado
    document.querySelectorAll("[data-sonidos]").forEach(function (boton) {
      boton.checked = encendidos();
      boton.addEventListener("change", function () {
        try { localStorage.setItem(CLAVE, boton.checked ? "si" : "no"); } catch (e) { /* navegador sin almacenamiento */ }
        if (boton.checked) toca("bien");
      });
    });
  });
  addEventListener("pagehide", function () {
    clearTimeout(dormir);
    if (aparato) aparato.close().catch(function () {});
    aparato = salida = null;
  });
})();
