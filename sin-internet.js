// Guarda la demostración completa en el teléfono la primera vez, y desde entonces la abre de ahí: sirve en modo avión.
var VERSION = "kidiatras-demo-77ddbd88ffbb", ARCHIVOS = ["aviso-1.html","aviso-10.html","aviso-11.html","aviso-12.html","aviso-13.html","aviso-14.html","aviso-15.html","aviso-16.html","aviso-17.html","aviso-18.html","aviso-19.html","aviso-2.html","aviso-20.html","aviso-21.html","aviso-22.html","aviso-23.html","aviso-24.html","aviso-25.html","aviso-26.html","aviso-27.html","aviso-28.html","aviso-29.html","aviso-3.html","aviso-30.html","aviso-31.html","aviso-32.html","aviso-33.html","aviso-34.html","aviso-35.html","aviso-36.html","aviso-37.html","aviso-38.html","aviso-39.html","aviso-4.html","aviso-40.html","aviso-41.html","aviso-42.html","aviso-43.html","aviso-5.html","aviso-6.html","aviso-7.html","aviso-8.html","aviso-9.html","avisos-2.html","avisos-3.html","avisos.html","cambiar-actual.html","cambiar-corta.html","cambiar-distinta.html","cambiar-numeros.html","cambiar.html","codigo-mal.html","codigo.html","correo.html","crear-corta.html","crear-distinta.html","crear-numeros.html","crear.html","cuenta-guardada.html","cuenta.html","demostracion.css","demostracion.js","eliminar-mal.html","eliminar.html","fechas.js","icono-192.png","icono-512.png","index-eliminada.html","index-mal.html","index-salio.html","index.html","kidicard-leonardo.html","kidicard-ximena.html","manifest.webmanifest","membresia-leonardo.html","membresia-ximena.html","ninos-guardada.html","ninos.html","olvide-listo.html","olvide.html","saldo-leonardo.html","saldo-ximena.html","static/css/app.css","static/css/farmacia.css","static/css/kidicard.css","static/css/movimiento.css","static/css/portal.css","static/fonts/nunito-latin.woff2","static/fonts/nunito-sans-latin.woff2","static/img/correo-logo.png","static/img/favicon.png","static/img/heroe.webp","static/img/icono-180.png","static/img/iconos.svg","static/img/logo-kidiatras-blanco.png","static/img/logo-kidiatras-corto.png","static/img/logo-kidiatras.png","static/img/ondas-banda.svg","static/img/ondas-cabecera.svg","static/js/kidicard.js","static/js/movimiento.js","static/js/panel.js","static/js/pantallas.js","static/js/sonidos.js","static/sonidos/bien.mp3","static/sonidos/der.mp3","static/sonidos/ida.mp3","static/sonidos/izq.mp3","static/sonidos/mal.mp3","static/sonidos/no.mp3","static/sonidos/si.mp3","static/sonidos/vuelta.mp3"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(ARCHIVOS.map(function (a) { return new Request(a, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (todas) {
    var viejas = todas.filter(function (v) { return v.indexOf("kidiatras-demo-") === 0 && v !== VERSION; });
    return Promise.all(viejas.map(function (v) { return caches.delete(v); })).then(function () { return self.clients.claim(); }).then(function () {
      return viejas.length ? self.clients.matchAll({ type: "window" }) : [];
    });
  }).then(function (abiertas) { // si había una versión anterior abierta, se cambia sola a la nueva
    abiertas.forEach(function (p) { p.navigate(p.url).catch(function () {}); });
  }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var ruta = e.request.url === self.registration.scope ? "index.html" : e.request;
  e.respondWith(caches.open(VERSION).then(function (c) { return c.match(ruta, { ignoreSearch: true }); }).then(function (r) { return r || fetch(e.request); }));
});
