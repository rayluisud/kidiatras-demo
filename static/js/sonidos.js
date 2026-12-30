// Cada sonido sale de un movimiento: empieza con él, dura y avanza lo mismo (se lee de su propio estilo) y va hacia donde va. Los hace el
// navegador, sin archivos. Se apagan en Mi cuenta o en Seguridad y se recuerda en ese equipo. En iPhone, el navegador los calla cuando el
// celular está en silencio. Los cambios de pantalla los avisa static/js/pantallas.js.
(function () {
  var Audio = window.AudioContext || window.webkitAudioContext, CLAVE = "kd-sonidos", raiz = document.documentElement;
  if (!Audio) return;
  raiz.classList.add("suena"); // con esto se ve el botón para apagarlos

  function encendidos() {
    try { return localStorage.getItem(CLAVE) === "si"; } catch (e) { return false; } // apagados hasta que se elijan los nuevos
  }

  // ---------- Encender el audio ----------
  var aparato = null, entrada = null, ruido = null, dormir = 0;
  function arma() {
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* no se puede */ } // sin parar la música que esté puesta
    aparato = new Audio();
    var cuantas = aparato.sampleRate, m, i, c, suave;
    ruido = aparato.createBuffer(1, cuantas, cuantas);
    for (m = ruido.getChannelData(0), i = 0; i < cuantas; i++) m[i] = Math.random() * 2 - 1;

    // Todo pasa por lo mismo: sin filo arriba y con un poco del eco de un cuarto, para que no suene pegado encima
    var salida = aparato.createGain(), filo = aparato.createBiquadFilter(), cuarto = aparato.createConvolver(), cuanto = aparato.createGain();
    var eco = aparato.createBuffer(2, Math.ceil(cuantas * 0.24), cuantas);
    for (c = 0; c < 2; c++) for (m = eco.getChannelData(c), i = 0, suave = 0; i < m.length; i++) {
      suave += ((Math.random() * 2 - 1) - suave) * 0.35;
      m[i] = suave * Math.exp(-i / cuantas * 24) * (1 - i / m.length);
    }
    cuarto.buffer = eco;
    entrada = aparato.createGain();
    filo.type = "lowpass";
    filo.frequency.value = 5200;
    cuanto.gain.value = 0.3;
    salida.gain.value = 0.28;
    entrada.connect(filo);
    filo.connect(salida);
    filo.connect(cuarto).connect(cuanto).connect(salida);
    salida.connect(aparato.destination);
  }
  function despierta() {
    if (!aparato) arma();
    clearTimeout(dormir);
    dormir = setTimeout(function () { if (aparato && aparato.state === "running") aparato.suspend(); }, 20000); // que no gaste pila
    return aparato.state === "running" ? Promise.resolve() : aparato.resume();
  }
  // «hace» recibe el momento del movimiento en el reloj del audio. Si el audio tardó en encender, se queda callado: tarde ya no va con lo que se ve.
  function suena(hace) {
    if (!encendidos()) return;
    var pedido = performance.now();
    despierta().then(function () {
      var paso = performance.now() - pedido;
      if (paso < 120) hace(aparato.currentTime - paso / 1000);
    }).catch(function () { /* el navegador todavía no deja */ });
  }

  // ---------- De qué están hechos ----------
  function ahora(en) { return Math.max(en, aparato.currentTime + 0.002); }
  function hacia(lado) { // de qué lado se oye: −1 izquierda, 1 derecha
    if (!aparato.createStereoPanner) return { nodo: entrada };
    var p = aparato.createStereoPanner();
    p.pan.value = lado || 0;
    p.connect(entrada);
    return { nodo: p, lado: p.pan };
  }
  function oscila(en, dura, forma) {
    var o = aparato.createOscillator(), v = aparato.createGain();
    o.type = forma || "sine";
    v.gain.value = 0;
    o.connect(v);
    o.start(en);
    o.stop(en + dura + 0.02);
    return { tono: o.frequency, fuerza: v.gain, sale: v };
  }
  function sopla(en, dura, cerrado) {
    var r = aparato.createBufferSource(), f = aparato.createBiquadFilter(), v = aparato.createGain();
    r.buffer = ruido;
    r.loop = true;
    f.type = "bandpass";
    f.Q.value = cerrado;
    v.gain.value = 0;
    r.connect(f).connect(v);
    r.start(en, Math.random() * 0.5);
    r.stop(en + dura + 0.02);
    return { tono: f.frequency, fuerza: v.gain, sale: v };
  }
  function apaga(fuerza, en, sube, dura, cuanta) {
    fuerza.setValueAtTime(0, en);
    fuerza.linearRampToValueAtTime(cuanta, en + sube);
    fuerza.exponentialRampToValueAtTime(cuanta * 0.004, en + dura);
    fuerza.linearRampToValueAtTime(0, en + dura + 0.012);
  }

  // Un toquecito: el golpe seco de una yema, sin nota
  function golpe(en, tono, fuerza, lado) {
    en = ahora(en);
    var va = hacia(lado).nodo, o = oscila(en, 0.06), s = sopla(en, 0.02, 0.9);
    o.tono.setValueAtTime(tono * 1.7, en);
    o.tono.exponentialRampToValueAtTime(tono, en + 0.016);
    apaga(o.fuerza, en, 0.0015, 0.055, fuerza);
    s.tono.value = 2600;
    apaga(s.fuerza, en, 0.001, 0.014, fuerza * 0.7);
    o.sale.connect(va);
    s.sale.connect(va);
  }

  function nota(en, tono, dura, fuerza, lado) {
    en = ahora(en);
    var va = hacia(lado).nodo;
    [[1, 1, 1], [2, 0.14, 0.6], [3, 0.05, 0.35]].forEach(function (p) {
      var o = oscila(en, dura * p[2]);
      o.tono.value = tono * p[0];
      apaga(o.fuerza, en, 0.006, dura * p[2], fuerza * p[1]);
      o.sale.connect(va);
    });
  }

  // Algo que se mueve: el tono y el lado van a donde va la pieza, y se oye más fuerte mientras más rápido pasa
  var PASOS = 64;
  function desliza(en, dura, avance, o) { // o: de, a (tonos); tono, aire (cuánto de cada uno); x0, x1 (lados)
    en = ahora(en);
    var tono = new Float32Array(PASOS), soplo = new Float32Array(PASOS), canto = new Float32Array(PASOS), aire = new Float32Array(PASOS), lado = new Float32Array(PASOS);
    var rapidez = [], tope = 0, i, t, v, y;
    for (i = 0; i < PASOS; i++) {
      t = i / (PASOS - 1);
      v = Math.abs(avance(Math.min(1, t + 0.012)) - avance(Math.max(0, t - 0.012))) / (Math.min(1, t + 0.012) - Math.max(0, t - 0.012));
      rapidez.push(v);
      tope = Math.max(tope, v);
    }
    for (i = 0; i < PASOS; i++) {
      t = i / (PASOS - 1);
      y = avance(t);
      v = Math.pow(rapidez[i] / tope, 0.65) * Math.min(1, t * dura / 0.014) * Math.min(1, (1 - t) / 0.2);
      tono[i] = o.de * Math.pow(o.a / o.de, y);
      soplo[i] = Math.min(6000, 900 + 1500 * Math.pow(rapidez[i] / tope, 0.5) + tono[i] * 0.5);
      canto[i] = v * (o.tono || 0);
      aire[i] = v * (o.aire || 0);
      lado[i] = Math.max(-1, Math.min(1, (o.x0 || 0) + ((o.x1 || 0) - (o.x0 || 0)) * y));
    }
    var va = hacia(lado[0]);
    if (va.lado) va.lado.setValueCurveAtTime(lado, en, dura);
    if (o.tono) {
      var n = oscila(en, dura);
      n.tono.setValueCurveAtTime(tono, en, dura);
      n.fuerza.setValueCurveAtTime(canto, en, dura);
      n.sale.connect(va.nodo);
    }
    if (o.aire) {
      var s = sopla(en, dura, 0.8);
      s.tono.setValueCurveAtTime(soplo, en, dura);
      s.fuerza.setValueCurveAtTime(aire, en, dura);
      s.sale.connect(va.nodo);
    }
  }

  // ---------- Cuánto dura y cómo avanza cada movimiento ----------
  function curva(texto) { // «cubic-bezier(.2, .8, .2, 1)» → en cada momento de 0 a 1, cuánto lleva recorrido
    var p = /cubic-bezier\(([^)]+)\)/.exec(texto || ""), n = p ? p[1].split(",").map(Number) : [0.25, 0.1, 0.25, 1];
    function punto(a, b, s) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    return function (t) {
      var bajo = 0, alto = 1, s = t, i;
      for (i = 0; i < 24; i++) { s = (bajo + alto) / 2; if (punto(n[0], n[2], s) < t) bajo = s; else alto = s; }
      return punto(n[1], n[3], s);
    };
  }
  function segundos(texto) { var n = parseFloat(texto) || 0; return /^\s*[\d.]+ms/.test(texto) ? n / 1000 : n; }
  function deEstilo(pieza) {
    var e = getComputedStyle(pieza);
    return { dura: segundos(e.transitionDuration), avance: curva(e.transitionTimingFunction.split("), ")[0] + ")") };
  }
  function deCambio() {
    var e = getComputedStyle(raiz);
    return { dura: segundos(e.getPropertyValue("--cambio")) || 0.36, avance: curva(e.getPropertyValue("--suave")) };
  }
  function animacion(pieza) { var e = getComputedStyle(pieza); return { espera: segundos(e.animationDelay), dura: segundos(e.animationDuration) }; }
  function lado(x) { return (Math.max(0, Math.min(1, x === undefined ? 0.5 : x)) - 0.5) * 1.1; }
  function enX(pieza) { var c = pieza.getBoundingClientRect(); return (c.left + c.width / 2) / innerWidth; }

  // Cada lugar del menú tiene su nota: así se oye hacia dónde se fue
  var ESCALA = [523.25, 587.33, 659.26, 783.99, 880, 1046.5];
  function grado(lugar, de) { return ESCALA[de <= ESCALA.length ? lugar : Math.round(lugar / (de - 1) * (ESCALA.length - 1))]; }

  // ---------- Lo que se toca ----------
  addEventListener("click", function (e) {
    var cosa = e.target.closest && e.target.closest("a[href], button, summary");
    if (!cosa || cosa.disabled || cosa.matches("[aria-disabled=true]")) return;
    var x = lado(enX(cosa));
    suena(function (t) { golpe(t, 340 + Math.random() * 24, 0.42, x); }); // cada vez un poquito distinto, para que no canse
    if (cosa.matches(".plegar")) {
      var cierra = !raiz.classList.contains("panel-plegado"), r = deEstilo(cosa); // todavía no se pliega
      suena(function (t) { desliza(t, r.dura, r.avance, { de: cierra ? 420 : 320, a: cierra ? 320 : 420, tono: 0.12, aire: 0.3, x0: -0.4, x1: cierra ? -0.7 : -0.2 }); });
    }
  }, true);

  addEventListener("change", function (e) {
    var cosa = e.target;
    if (!cosa.matches || !cosa.matches("input[type=checkbox], input[type=radio], select")) return;
    if (cosa.matches("[data-sonidos]")) {
      try { localStorage.setItem(CLAVE, cosa.checked ? "si" : "no"); } catch (e2) { /* navegador sin almacenamiento */ }
      if (cosa.checked) suena(function (t) { golpe(t, 420, 0.5); nota(t + 0.09, 783.99, 0.3, 0.3); });
      return;
    }
    if (cosa.matches(".dar-vuelta")) return voltea(cosa);
    if (cosa.closest(".pestanas")) { // las secciones de la ficha, en el celular
      var todas = Array.from(cosa.closest(".pestanas").querySelectorAll("input[type=radio]")), a = grado(todas.indexOf(cosa), todas.length), c = deCambio();
      return suena(function (t) { golpe(t, 350, 0.4); desliza(t, c.dura, c.avance, { de: a * 0.84, a: a, tono: 0.34, aire: 0.1 }); });
    }
    suena(function (t) { golpe(t, cosa.checked === false ? 300 : 430, 0.45, lado(enX(cosa))); });
  }, true);

  // La Kidicard: el aire que levanta al girar, y el golpecito cuando cae
  function voltea(casilla) {
    var cara = casilla.parentNode.querySelector(".cara-tarjeta"), r = deEstilo(cara), llega = 0, va = casilla.checked ? 1 : -1;
    while (llega < 1 && r.avance(llega) < 0.985) llega += 0.01;
    suena(function (t) {
      golpe(t, 300, 0.3);
      desliza(t, r.dura, r.avance, { de: va > 0 ? 260 : 330, a: va > 0 ? 330 : 260, tono: 0.1, aire: 0.66, x0: -0.45 * va, x1: 0.45 * va });
      golpe(t + llega * r.dura, 270, 0.55, 0.3 * va);
    });
  }

  // La hoja «Más» y los filtros, que suben y bajan
  addEventListener("beforetoggle", function (e) {
    if (!e.target.matches || !e.target.matches(".hoja, .filtros")) return;
    var r = deEstilo(e.target), abre = e.newState === "open";
    if (r.dura) suena(function (t) { desliza(t, r.dura, r.avance, { de: abre ? 300 : 440, a: abre ? 440 : 300, tono: 0.14, aire: 0.4 }); });
  }, true);

  // ---------- Al llegar a una pantalla ----------
  function comoSalio(t) { // lo que se guardó, o por qué no
    var mal = document.querySelector(".errorlist, [data-recien=error]"), bien = !mal && document.querySelector("[data-recien=success]"), a;
    if (mal) { // los golpes, cuando la sacudida llega a cada lado
      a = mal.matches(".errorlist, .aviso-error") ? animacion(mal) : { espera: 0.1, dura: 0.45 };
      [[0.2, 250, 0.46, -0.3], [0.4, 235, 0.38, 0.3], [0.6, 220, 0.27, -0.2]].forEach(function (g) { golpe(t + a.espera + a.dura * g[0], g[1], g[2], g[3]); });
    } else if (bien) { // una nota por cada trazo de la palomita
      var palomita = bien.querySelector(".aviso-ok .icono");
      a = palomita ? animacion(palomita) : { espera: 0.12, dura: 0.4 };
      nota(t + a.espera, 783.99, 0.26, 0.5, -0.1);
      nota(t + a.espera + a.dura * 0.38, 1046.5, 0.42, 0.52, 0.1);
    }
  }
  function hayNoticia() { return document.querySelector(".errorlist, [data-recien=error], [data-recien=success]"); }

  function sellos(t) { // uno por uno, cuando cae cada uno
    document.querySelectorAll(".sello.lleno").forEach(function (s, i) {
      var c = s.getBoundingClientRect(), a = animacion(s);
      if (i < 12 && c.top >= 0 && c.bottom <= innerHeight) golpe(t + a.espera + a.dura * 0.55, 420 + i * 22, 0.16, lado(enX(s)));
    });
  }

  document.addEventListener("pantalla:mueve", function (e) {
    var d = e.detail, r = deCambio(), o = { tono: 0.34, aire: 0.22, x1: 0 };
    suena(function (t) {
      if (hayNoticia()) return comoSalio(t);
      if (d.que === "igual") return;
      if (d.que === "menu") {
        o.de = grado(d.de.lugar, d.de.de);
        o.a = grado(d.a.lugar, d.a.de);
        if (o.a === o.de) o.a *= d.hacia > 0 ? 1.06 : 0.94;
        o.x0 = lado(d.de.x);
        o.x1 = lado(d.a.x);
      } else {
        o.de = d.hacia > 0 ? 587.33 : 783.99;
        o.a = d.hacia > 0 ? 783.99 : 587.33;
        o.x0 = d.x === undefined ? 0.3 * d.hacia : lado(d.x);
      }
      desliza(t, r.dura, r.avance, o);
      sellos(t);
    });
  });
  document.addEventListener("DOMContentLoaded", function () {
    preparar();
    if (hayNoticia()) requestAnimationFrame(function () { suena(comoSalio); }); // después de mandar un formulario; si el navegador pide tocar algo antes, se queda callado
  });

  function preparar() { document.querySelectorAll("[data-sonidos]").forEach(function (boton) { boton.checked = encendidos(); }); }
  document.addEventListener("pantalla:nueva", preparar);

  // Se va encendiendo desde que se pone el dedo o se baja el mouse, para que salga a tiempo
  addEventListener("pointerdown", function (e) {
    if (!encendidos()) return;
    if (e.pointerType === "mouse" || aparato) despierta().catch(function () {}); else arma();
  }, { passive: true });
  addEventListener("touchend", function () { if (encendidos()) despierta().catch(function () {}); }, { passive: true });
  addEventListener("pagehide", function () {
    clearTimeout(dormir);
    if (aparato) aparato.close().catch(function () {});
    aparato = entrada = ruido = null;
  });
})();
