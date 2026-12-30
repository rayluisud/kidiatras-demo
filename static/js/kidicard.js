// «Guardar en mi celular»: arma la imagen de la Kidicard con sus dos lados, en el mismo celular (el servidor no hace nada).
// Copia lo que se ve: toma el lugar, la letra y el color de cada parte de la tarjeta, y lo dibuja en grande.
(function () {
  var ANCHO = 1712, ALTO = 1080, AIRE = 60; // tamaño de tarjeta (85.6 × 54 mm) a unos 500 puntos por pulgada

  function esquinas(c, x, y, ancho, alto, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + ancho, y, x + ancho, y + alto, r);
    c.arcTo(x + ancho, y + alto, x, y + alto, r);
    c.arcTo(x, y + alto, x, y, r);
    c.arcTo(x, y, x + ancho, y, r);
    c.closePath();
  }

  function claro(color) { // 80 % del color y 20 % de blanco
    var n = parseInt(color.trim().slice(1), 16);
    return "rgb(" + [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.round(v * 0.8 + 51); }).join(",") + ")";
  }

  function fondoFrente(c, c1, c2) { // el mismo degradado de .kc
    c.save();
    c.translate(ANCHO * 0.75, ALTO * 0.25);
    c.scale(ANCHO * 0.75 * Math.SQRT2, ALTO * 0.75 * Math.SQRT2);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, claro(c1));
    g.addColorStop(0.45, c1);
    g.addColorStop(1, c2);
    c.fillStyle = g;
    c.fillRect(-2, -2, 4, 4);
    c.restore();
  }

  function texto(c, nodo, lugar) { // cada renglón donde lo puso el navegador
    var padre = nodo.parentElement, estilo = getComputedStyle(padre), medida = parseFloat(estilo.fontSize) * lugar.escala;
    var limite = padre.getBoundingClientRect(), rango = document.createRange(), renglones = [];
    for (var i = 0; i < nodo.length; i++) {
      rango.setStart(nodo, i);
      rango.setEnd(nodo, i + 1);
      var caja = rango.getClientRects()[0];
      if (!caja || !caja.width) continue;
      var ultimo = renglones[renglones.length - 1];
      if (!ultimo || Math.abs(ultimo.arriba - caja.top) > 2) renglones.push(ultimo = { arriba: caja.top, izquierda: caja.left, alto: caja.height, letras: "" });
      ultimo.letras += nodo.data[i];
    }
    c.save();
    for (var p = padre; p && p !== lugar.tarjeta; p = p.parentElement) c.globalAlpha *= parseFloat(getComputedStyle(p).opacity);
    c.font = estilo.fontWeight + " " + medida + "px " + estilo.fontFamily;
    c.fillStyle = estilo.color;
    c.textBaseline = "alphabetic";
    var espacio = (parseFloat(estilo.letterSpacing) || 0) * lugar.escala;
    renglones.forEach(function (r) {
      if (r.arriba > limite.bottom - 2) return; // lo que la tarjeta recorta
      var letras = estilo.textTransform === "uppercase" ? r.letras.toUpperCase() : r.letras, m = c.measureText("X");
      var sube = m.fontBoundingBoxAscent || medida * 1.011, baja = m.fontBoundingBoxDescent || medida * 0.353;
      var x = lugar.x(r.izquierda), y = lugar.y(r.arriba) + (r.alto * lugar.escala - sube - baja) / 2 + sube;
      if (!espacio) { c.fillText(letras, x, y); return; }
      Array.from(letras).forEach(function (letra) { c.fillText(letra, x, y); x += c.measureText(letra).width + espacio; });
    });
    c.restore();
  }

  function dibujos(c, svg, lugar) { // las ondas
    var caja = svg.getBoundingClientRect(), v = svg.viewBox.baseVal;
    svg.querySelectorAll("path").forEach(function (trazo) {
      c.save();
      c.translate(lugar.x(caja.left), lugar.y(caja.top));
      c.scale(caja.width * lugar.escala / v.width, caja.height * lugar.escala / v.height);
      c.globalAlpha = parseFloat(trazo.getAttribute("fill-opacity") || "1");
      c.fillStyle = trazo.getAttribute("fill");
      c.fill(new Path2D(trazo.getAttribute("d")));
      c.restore();
    });
  }

  function barras(c, svg, lugar) { // con puntos enteros: así ninguna barra sale borrosa y el lector no falla
    var caja = svg.getBoundingClientRect(), total = svg.viewBox.baseVal.width;
    var grueso = Math.round(caja.width * lugar.escala / total), x = Math.round((ANCHO - grueso * total) / 2);
    c.fillStyle = "#000";
    svg.querySelectorAll("rect").forEach(function (b) {
      c.fillRect(x + b.getAttribute("x") * grueso, Math.round(lugar.y(caja.top)), b.getAttribute("width") * grueso, Math.round(caja.height * lugar.escala));
    });
  }

  function pintar(tarjeta) {
    var lienzo = document.createElement("canvas"), c = lienzo.getContext("2d"), caja = tarjeta.getBoundingClientRect(), escala = ANCHO / caja.width;
    var lugar = { tarjeta: tarjeta, escala: escala, x: function (x) { return (x - caja.left) * escala; }, y: function (y) { return (y - caja.top) * escala; } };
    var colores = getComputedStyle(tarjeta), c1 = colores.getPropertyValue("--c1"), c2 = colores.getPropertyValue("--c2"), frente = tarjeta.classList.contains("kc");
    lienzo.width = ANCHO;
    lienzo.height = ALTO;
    esquinas(c, 0, 0, ANCHO, ALTO, ANCHO * 0.042);
    c.clip();
    if (frente) fondoFrente(c, c1, c2);
    else {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, ANCHO, ALTO);
      c.lineWidth = 6;
      c.strokeStyle = "#E3E8DC";
      esquinas(c, 0, 0, ANCHO, ALTO, ANCHO * 0.042);
      c.stroke();
    }

    var partes = document.createTreeWalker(tarjeta, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n;
    while ((n = partes.nextNode())) {
      if (n.nodeType === Node.TEXT_NODE) { if (n.data.trim()) texto(c, n, lugar); continue; }
      var r = n.getBoundingClientRect(), x = lugar.x(r.left), y = lugar.y(r.top), ancho = r.width * escala, alto = r.height * escala;
      if (n.matches(".kc-ondas")) dibujos(c, n, lugar);
      else if (n.matches(".barras")) barras(c, n, lugar);
      else if (n.matches(".kcv-banda")) {
        var g = c.createLinearGradient(0, 0, ANCHO, alto);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        c.fillStyle = g;
        c.fillRect(0, 0, ANCHO, Math.ceil(alto));
      } else if (n.matches(".kc-folio")) {
        c.fillStyle = getComputedStyle(n).backgroundColor;
        esquinas(c, x, y, ancho, alto, alto / 2);
        c.fill();
      } else if (n.tagName === "IMG") {
        c.save();
        if (n.matches(".kc-heroe")) { c.shadowColor = "rgba(0,0,0,.3)"; c.shadowBlur = ANCHO * 0.02; c.shadowOffsetY = ANCHO * 0.016; }
        c.drawImage(n, x, y, ancho, alto);
        c.restore();
      }
    }
    return lienzo;
  }

  function armar() {
    var lados = [document.querySelector(".aparte .kc"), document.querySelector(".aparte .kcv")];
    var fotos = [].concat.apply([], lados.map(function (l) { return Array.from(l.querySelectorAll("img")); }));
    var letras = ["900 20px Nunito", "800 20px Nunito", "700 20px Nunito", "600 20px Nunito"].map(function (l) { return document.fonts.load(l); });
    return Promise.all(letras.concat(fotos.map(function (f) { return f.decode(); }))).then(function () {
      var hoja = document.createElement("canvas"), c = hoja.getContext("2d");
      hoja.width = ANCHO + AIRE * 2;
      hoja.height = ALTO * 2 + AIRE * 3;
      c.fillStyle = "#fff";
      c.fillRect(0, 0, hoja.width, hoja.height);
      c.drawImage(pintar(lados[0]), AIRE, AIRE);
      c.drawImage(pintar(lados[1]), AIRE, ALTO + AIRE * 2);
      return new Promise(function (listo, fallo) {
        hoja.toBlob(function (b) { if (b) listo(b); else fallo(new Error("sin imagen")); }, "image/png");
      });
    });
  }

  function descargar(imagen, nombre) {
    var enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(imagen);
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(function () { URL.revokeObjectURL(enlace.href); }, 60000);
  }

  var boton = document.getElementById("guardar-kidicard");
  if (!boton) return;
  // En iPhone, «Guardar imagen» solo sale en su menú de compartir; ese menú se abre si la imagen ya está lista al tocar.
  var iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var preparada = armar();
  preparada.catch(function () { boton.disabled = true; boton.querySelector("span").textContent = "Tu navegador no puede guardarla: toma una captura"; });
  boton.addEventListener("click", function () {
    preparada.then(function (imagen) {
      var archivo = new File([imagen], boton.dataset.archivo, { type: "image/png" });
      if (iPhone && navigator.canShare && navigator.canShare({ files: [archivo] })) {
        navigator.share({ files: [archivo] }).catch(function (e) { if (e.name !== "AbortError") descargar(imagen, boton.dataset.archivo); });
      } else descargar(imagen, boton.dataset.archivo);
    });
  });
})();
