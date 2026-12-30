// Hace el papel del sistema, dentro del teléfono: revisa lo que se escribe y abre la pantalla que contestaría. Las pantallas las
// escribió el sistema de verdad con una familia inventada. Nada de lo que se escribe sale de aquí ni se guarda al cerrar.
(function () {
  var pagina = document.documentElement, CORREO = "paula@gmail.com", CELULAR = "2295550115", INICIAL = "tres gatos azules";

  // ---------- Lo que recuerda, hasta que se cierra ----------
  function dato(cual, valor) {
    try {
      if (valor === undefined) return sessionStorage.getItem("demo-" + cual) || "";
      if (valor === null) sessionStorage.removeItem("demo-" + cual);
      else sessionStorage.setItem("demo-" + cual, valor);
    } catch (e) { /* navegador sin almacenamiento */ }
    return "";
  }
  function clave() { return dato("clave") || INICIAL; }
  function ir(a) { if (window.abrePantalla) abrePantalla(a + ".html"); else location.href = a + ".html"; } // static/js/pantallas.js
  function otraVez(a) { if (window.abrePantalla) abrePantalla(a + ".html", { reemplaza: true }); else location.replace(a + ".html"); } // la misma, con su aviso

  // ---------- Quién puede ver cada pantalla ----------
  function puerta(pide) {
    if (pide === "sesion" && !dato("sesion")) otraVez("index");
    else if (pide === "enlace" && !dato("enlace")) otraVez("olvide");
    else if (pide === "nadie" && dato("sesion")) otraVez("ninos");
    else return true;
    return false;
  }
  if (!puerta(pagina.dataset.pide)) { pagina.style.visibility = "hidden"; return; }
  window.addEventListener("pageshow", function (e) { // al regresar con «Atrás»
    if (!e.persisted) return;
    puerta(pagina.dataset.pide);
    document.querySelectorAll("form.enviando").forEach(function (f) { f.classList.remove("enviando"); delete f.dataset.enviando; });
  });
  document.addEventListener("pantalla:antes", function (e) { if (!puerta(e.detail.datos.pide)) e.preventDefault(); });

  // ---------- Lo que contesta ----------
  function abrir() { dato("sesion", "1"); dato("enlace", null); dato("escrito", null); }

  function porQueNo(f) { // las reglas de la contraseña nueva
    var nueva = f.password1.value;
    if (Array.from(nueva).length < 12) return "corta";
    if (/^\d+$/.test(nueva)) return "numeros";
    if (nueva !== f.password2.value) return "distinta";
    return "";
  }

  var CONTESTA = {
    entrar: function (f) {
      var quien = f.usuario.value.trim().toLowerCase();
      if ((quien === CORREO || quien.replace(/\D/g, "") === CELULAR) && f.password.value === clave()) { abrir(); ir("ninos"); return; }
      dato("escrito", f.usuario.value);
      otraVez("index-mal");
    },
    salir: function () { dato("sesion", null); dato("nino", null); ir("index-salio"); },
    codigo: function (f) { // sirve cualquiera que tenga la forma de los que da recepción
      if (!/^[a-z\d]{8}$/i.test(f.codigo.value.replace(/[\s-]/g, ""))) { otraVez("codigo-mal"); return; }
      dato("enlace", "1");
      ir("crear");
    },
    olvide: function () { ir("olvide-listo"); },
    crear: function (f) {
      var falla = porQueNo(f);
      if (falla) { otraVez("crear-" + falla); return; }
      dato("clave", f.password1.value);
      abrir();
      otraVez("ninos-guardada");
    },
    cambiar: function (f) {
      var falla = f.oldpassword.value === clave() ? porQueNo(f) : "actual";
      if (falla) { otraVez("cambiar-" + falla); return; }
      dato("clave", f.password1.value);
      otraVez("cuenta-guardada");
    },
    eliminar: function (f) {
      if (f.password.value !== clave()) { otraVez("eliminar-mal"); return; }
      dato("sesion", null);
      dato("nino", null);
      dato("clave", null); // como si recepción le volviera a dar acceso: entra con la del principio
      otraVez("index-eliminada");
    }
  };
  window.addEventListener("submit", function (e) {
    var forma = e.target;
    e.preventDefault();
    if (forma.dataset.enviando) return;
    forma.dataset.enviando = "1";
    forma.classList.add("enviando");
    setTimeout(function () { CONTESTA[forma.dataset.hace](forma); }, forma.dataset.hace === "salir" ? 140 : 420); // lo que tarda en contestar
  }, true);
  document.addEventListener("click", function (e) {
    var enlace = e.target.closest && e.target.closest("a[data-abre]"); // el botón del correo
    if (enlace) dato("enlace", "1");
  }, true);

  // ---------- Al abrir cada pantalla ----------
  function preparar() {
    if (pagina.dataset.nino) dato("nino", pagina.dataset.nino);
    var nino = dato("nino");
    if (nino && !pagina.dataset.nino) { // el menú sigue en el niño que se vio al último
      document.querySelectorAll(".lateral a, .barra-abajo a").forEach(function (a) {
        a.setAttribute("href", a.getAttribute("href").replace(/^(membresia|kidicard|saldo)-\w+/, "$1-" + nino));
      });
    }
    if (pagina.dataset.base) history.replaceState(history.state, "", pagina.dataset.base + ".html"); // el aviso sale una sola vez

    var usuario = document.getElementById("id_usuario"), contrasena = document.getElementById("id_password");
    if (usuario) usuario.value = dato("escrito") || CORREO;
    if (usuario && contrasena && !dato("escrito")) contrasena.value = clave(); // al entrar; para eliminar su cuenta sí la escribe
    if (contrasena) dato("escrito", null);
  }
  document.addEventListener("DOMContentLoaded", preparar);
  document.addEventListener("pantalla:nueva", preparar);

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sin-internet.js").catch(function () {}); // sin él, solo pide internet
})();
