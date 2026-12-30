// De una pantalla a otra sin volver a cargar la página: pide la siguiente, la acomoda en lugar de la de antes y dice hacia dónde se movió,
// para que lo que se ve (movimiento.css) y lo que se oye (sonidos.js) vayan juntos. Solo con enlaces: los formularios se mandan como siempre.
// Si algo falla, o lo que llega no es una pantalla del sistema, la abre el navegador. Un enlace que descarga lleva «data-entera».
//   pantalla:antes   todavía no se pone, y se puede detener
//   pantalla:nueva   ya está puesta y no se ha pintado: aquí se prepara lo que antes se preparaba al cargar
//   pantalla:mueve   empieza a moverse
(function () {
  var raiz = document.documentElement;
  if (!window.fetch || !window.DOMParser || !window.AbortController || !Element.prototype.replaceChildren) return;

  // ---------- Dónde va cada quien: el número crece, así se sabe si se avanza o se regresa ----------
  var numero = (history.state && history.state.kd) || Date.now(), alturas = {};
  try { alturas = JSON.parse(sessionStorage.getItem("kd-alturas")) || {}; } catch (e) { /* navegador sin almacenamiento */ }
  function apunta(como, url) { history[como](Object.assign({}, history.state, { kd: numero }), "", url); }
  apunta("replaceState", location.href);
  if (history.scrollRestoration === "manual" && alturas[numero]) {
    document.addEventListener("DOMContentLoaded", function () { scrollTo({ top: alturas[numero], behavior: "instant" }); });
  }
  addEventListener("pagehide", function () {
    alturas[numero] = scrollY;
    try { sessionStorage.setItem("kd-alturas", JSON.stringify(alturas)); } catch (e) { /* navegador sin almacenamiento */ }
  });

  function avisa(que, detalle) { return document.dispatchEvent(new CustomEvent("pantalla:" + que, { cancelable: que === "antes", detail: detalle })); }

  // ---------- Los estilos y guiones que pide la que sigue ----------
  function hojas(doc) { return Array.from(doc.querySelectorAll("link[rel=stylesheet]")); }

  // Las que ya están se quedan; las que faltan se cargan sin usarse todavía, en el mismo orden en que van
  function vestir(doc) {
    document.querySelectorAll('link[rel=stylesheet][media="not all"]').forEach(function (h) { h.remove(); }); // de un cambio que no se terminó
    var hay = hojas(document), va = -1, ancla = null, quedan = [], cargando = [];
    hojas(doc).forEach(function (pide) {
      var href = new URL(pide.getAttribute("href"), location.href).href;
      var i = hay.findIndex(function (h, k) { return k > va && h.href === href; });
      if (i >= 0) { va = i; ancla = hay[i]; quedan.push(ancla); return; }
      var h = document.createElement("link");
      h.rel = "stylesheet";
      h.media = "not all";
      cargando.push(new Promise(function (lista) { h.onload = h.onerror = lista; }));
      h.href = href;
      if (ancla) ancla.after(h); else document.head.prepend(h);
      ancla = h;
      quedan.push(h);
    });
    return Promise.all(cargando).then(function () { return quedan; });
  }

  // Los guiones de todas las pantallas van sin «defer» y se cargan una vez; los de una sola pantalla van con «defer» y corren cada que se llega
  var cargados = null;
  function guion(s, espera) {
    var n = document.createElement("script");
    n.async = false;
    n.defer = s.defer;
    Object.assign(n.dataset, s.dataset);
    n.src = s.getAttribute("src");
    var listo = espera && new Promise(function (si, no) { n.onload = si; n.onerror = no; });
    document.head.appendChild(n);
    return listo;
  }
  function comunes(doc) {
    cargados = cargados || new Set(Array.from(document.querySelectorAll("script[src]:not([defer])")).map(function (s) { return s.src; }));
    return Promise.all(Array.from(doc.querySelectorAll("script[src]:not([defer])")).filter(function (s) {
      var src = new URL(s.getAttribute("src"), location.href).href;
      return !cargados.has(src) && cargados.add(src);
    }).map(function (s) { return guion(s, true); }));
  }

  // ---------- Hacia dónde se mueve ----------
  var FILAS = [["barra", ".barra-abajo .pestana", "x"], ["lateral", ".lateral .opcion", "y"], ["fila", ".hermanitos a, .filtro-chips a", "x"]];
  function centro(e) { var c = e.getBoundingClientRect(); return (c.left + c.width / 2) / innerWidth; }
  function marcadas() { // en qué lugar va lo elegido de cada menú que se ve
    var son = {};
    FILAS.forEach(function (f) {
      var todas = Array.from(document.querySelectorAll(f[1])), i = todas.findIndex(function (x) { return x.matches(".activa"); });
      if (i >= 0) son[f[0]] = { lugar: i, de: todas.length, pieza: todas[i] };
    });
    return son;
  }
  function rumbo(antes, ahora, como, mismo) {
    if (como.reemplaza) return { que: "igual", hacia: 0 };
    var va = mismo && FILAS.filter(function (f) { return antes[f[0]] && ahora[f[0]] && antes[f[0]].x !== null && antes[f[0]].lugar !== ahora[f[0]].lugar; })[0];
    if (va) return { que: "menu", eje: va[2], de: antes[va[0]], a: ahora[va[0]], hacia: ahora[va[0]].lugar > antes[va[0]].lugar ? 1 : -1 };
    var regresa = mismo ? como.regresa : document.body.querySelector(".entrada") !== null;
    return { que: regresa ? "regresa" : "entra", eje: "x", hacia: regresa ? -1 : 1, x: como.x };
  }

  function igualar(mio, suyo, menos) {
    [[mio, function (n) { if (!suyo.hasAttribute(n)) mio.removeAttribute(n); }], [suyo, function (n) { mio.setAttribute(n, suyo.getAttribute(n)); }]].forEach(function (p) {
      Array.from(p[0].attributes).forEach(function (a) { if (menos.indexOf(a.name) < 0) p[1](a.name); });
    });
  }

  // ---------- El cambio ----------
  var vuelta = 0, pidiendo = null, pasando = null, aqui = location.pathname + location.search;

  function pon(doc, url, como, quedan) {
    var antes = marcadas(), en = doc.querySelector("script[data-en]").dataset.en, mismo = (raiz.dataset.en || document.querySelector("script[data-en]").dataset.en) === en, va;
    Object.keys(antes).forEach(function (k) { antes[k].x = antes[k].pieza.offsetParent || antes[k].pieza.getClientRects().length ? centro(antes[k].pieza) : null; });
    raiz.classList.toggle("lejos", scrollY > 40);

    function cambia() {
      if (como.estaba !== undefined) alturas[como.estaba] = scrollY; // «Atrás» ya cambió la dirección; la altura es de la que se deja
      else if (!como.reemplaza) {
        alturas[numero] = scrollY;
        history.scrollRestoration = "manual";
        numero = Math.max(Date.now(), numero + 1);
        apunta("pushState", url);
      }
      if (location.href !== url) apunta("replaceState", url);
      aqui = location.pathname + location.search;

      quedan.forEach(function (h) { h.removeAttribute("media"); });
      hojas(document).forEach(function (h) { if (quedan.indexOf(h) < 0) h.remove(); });
      document.title = doc.title;
      igualar(raiz, doc.documentElement, ["class", "style"]);
      raiz.dataset.en = en;
      igualar(document.body, doc.body, []);
      document.body.replaceChildren.apply(document.body, Array.from(doc.body.childNodes));

      va = rumbo(antes, marcadas(), como, mismo);
      raiz.classList.remove("esperando");
      raiz.classList.toggle("vt", !!pasando);
      if (va.hacia) {
        raiz.style.setProperty("--dx", va.eje === "x" ? va.hacia : 0);
        raiz.style.setProperty("--dy", va.eje === "y" ? va.hacia : 0);
      } else ["--dx", "--dy"].forEach(function (d) { raiz.style.removeProperty(d); });
      avisa("nueva", { en: en, mismo: mismo });

      scrollTo({ top: como.altura || 0, behavior: "instant" });
      raiz.classList.toggle("lejos", scrollY > 40);
      var foco = document.querySelector("[autofocus]"), contenido = document.querySelector("main");
      if (!foco && contenido) { contenido.tabIndex = -1; foco = contenido; } // quien usa lector de pantalla sigue desde lo nuevo
      if (foco) foco.focus({ preventScroll: true });
      document.querySelectorAll("head script[defer]").forEach(function (s) { s.remove(); });
      doc.querySelectorAll("script[src][defer]").forEach(function (s) { guion(s); });
    }
    function empieza() {
      requestAnimationFrame(function () { // con el primer cuadro, no antes
        ["de", "a"].forEach(function (k) { if (va[k] && va[k].x === undefined) va[k].x = centro(va[k].pieza); });
        avisa("mueve", va);
      });
    }

    if (pasando) pasando.skipTransition();
    pasando = null;
    if (!document.startViewTransition || document.hidden || como.yaSeMovio) {
      cambia();
      raiz.classList.remove("lejos");
      if (!como.yaSeMovio) empieza();
      return null;
    }
    var esta = pasando = document.startViewTransition(cambia);
    esta.ready.then(empieza, function () { /* la cortó otra que venía detrás */ });
    esta.finished.catch(function () {}).then(function () {
      if (pasando !== esta) return;
      pasando = null;
      raiz.classList.remove("lejos");
    });
    return esta.updateCallbackDone;
  }

  // Ningún toque se pierde. Mientras alguien está apretando no se le cambia la pantalla bajo el dedo. Y mientras una pantalla entra, el navegador
  // dibuja una foto encima y ahí caen los toques: se corta la animación, y si el toque no llegó solo a su lugar, se le lleva.
  var aprieta = false, alSoltar = null, enFoto = null;
  addEventListener("pointerdown", function (e) {
    aprieta = true;
    enFoto = null;
    if (!pasando) return;
    pasando.skipTransition();
    enFoto = [e.clientX, e.clientY];
  }, { capture: true, passive: true });
  function suelta(e) {
    var toque = e.type === "pointerup" && enFoto && Math.hypot(e.clientX - enFoto[0], e.clientY - enFoto[1]) < 12 ? enFoto : null;
    aprieta = false;
    setTimeout(function () { // primero, lo que haga ese toque
      if (toque && toque === enFoto) lleva(toque);
      if (alSoltar && !aprieta) alSoltar();
    }, 40);
  }
  addEventListener("pointerup", suelta, { capture: true, passive: true });
  addEventListener("pointercancel", suelta, { capture: true, passive: true });
  addEventListener("click", function (e) { if (e.target !== raiz && e.target !== document.body) enFoto = null; }, true);
  function lleva(toque) {
    var cosa = document.elementFromPoint(toque[0], toque[1]);
    enFoto = null;
    cosa = cosa && cosa.closest("a[href], button, summary, label, input, select, textarea");
    if (!cosa) return;
    if (cosa.matches("input, select, textarea")) cosa.focus();
    cosa.click();
  }
  function sueltan() {
    return aprieta ? new Promise(function (listo) { alSoltar = listo; setTimeout(listo, 600); }) : null;
  }

  function ir(a, como) { // como: reemplaza, regresa, x (de dónde salió), y lo de «Atrás»
    var url = new URL(a, location.href).href, va = ++vuelta, puesta = false;
    como = como || {};
    if (pidiendo) pidiendo.abort();
    pidiendo = new AbortController();
    var tarda = setTimeout(function () { raiz.classList.add("esperando"); }, 300);
    function sigue() { if (va !== vuelta) throw new Error("ya va otra"); }

    return fetch(url, { credentials: "same-origin", headers: { Accept: "text/html" }, signal: pidiendo.signal }).then(function (r) {
      if (!r.ok || !/^text\/html/.test(r.headers.get("Content-Type") || "")) throw new Error("no es una pantalla");
      if (r.redirected) url = r.url;
      return r.text();
    }).then(function (texto) {
      sigue();
      var doc = new DOMParser().parseFromString(texto, "text/html");
      if (!doc.querySelector("script[data-en]")) throw new Error("no es una pantalla");
      if (!avisa("antes", { datos: doc.documentElement.dataset })) return null;
      return Promise.all([vestir(doc), comunes(doc)]).then(function (listo) {
        return Promise.resolve(sueltan()).then(function () {
          sigue();
          puesta = true;
          return pon(doc, url, como, listo[0]);
        });
      });
    }).catch(function (e) {
      if (va !== vuelta) return;
      if (puesta) console.error(e);
      if (como.reemplaza || como.estaba !== undefined) location.replace(url); else location.href = url;
    }).then(function () {
      clearTimeout(tarda);
      if (va === vuelta) raiz.classList.remove("esperando");
    });
  }
  window.abrePantalla = ir;

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((a.target && a.target !== "_self") || a.hasAttribute("download") || a.hasAttribute("data-entera") || a.origin !== location.origin || a.hash) return;
    e.preventDefault();
    ir(a.href, { reemplaza: a.href === location.href, regresa: a.matches(".volver"), x: centro(a) });
  });

  addEventListener("popstate", function (e) {
    var nuevo = (e.state && e.state.kd) || 0, estaba = numero;
    if (location.pathname + location.search === aqui && nuevo === numero) return;
    numero = nuevo;
    ir(location.href, { estaba: estaba, regresa: nuevo < estaba, altura: alturas[nuevo], yaSeMovio: e.hasUAVisualTransition });
  });
})();
