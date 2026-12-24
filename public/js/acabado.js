// Pone el color elegido antes de pintar nada, para que la app no parpadee al abrir. Es un script clásico a propósito.
(function () {
  var a = 'cereza';
  try { if (JSON.parse(localStorage.getItem('cejilla.v1')).settings.finish === 'celeste') a = 'celeste'; } catch (e) { /* primera vez */ }
  function meta(name, value) { var m = document.querySelector('meta[name="' + name + '"]'); if (m) m.content = value; }
  window.cejillaAcabado = function (x) {
    var claro = x === 'celeste';
    document.documentElement.dataset.acabado = x;
    meta('theme-color', claro ? '#c9ebf2' : '#8f2030');
    meta('apple-mobile-web-app-status-bar-style', claro ? 'default' : 'black-translucent');
  };
  window.cejillaAcabado(a);
}());
