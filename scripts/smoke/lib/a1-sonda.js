// Sonda dello smoke A1, solo nella copia della build dentro l'app del simulatore
// (mai nel repo della build): prima dell'app semina la sessione (SEME) e poi
// riferisce allo smoke cosa vede la WebView vera (percorso, safe area, testata).
// Lo smoke sostituisce __SEME__ e __ASCOLTO__.
(function () {
  var seme = __SEME__, ascolto = '__ASCOLTO__';
  if (seme && !localStorage.getItem('pn_sonda')) {
    for (var k in seme) localStorage.setItem(k, seme[k]);
    localStorage.setItem('pn_sonda', '1');
  }
  var n = 0;
  var t = setInterval(function () {
    var s = document.createElement('div');
    s.style.cssText = 'position:fixed;top:0;padding-top:env(safe-area-inset-top);visibility:hidden';
    document.body.appendChild(s);
    var inset = parseFloat(getComputedStyle(s).paddingTop) || 0;
    s.remove();
    var h = document.querySelector('header span');
    var r = {
      n: n, percorso: location.pathname, inset: inset,
      testata: h ? Math.round(h.getBoundingClientRect().top) : null,
      shell: (document.querySelector('[data-shell]') || {}).dataset ? document.querySelector('[data-shell]').dataset.shell : null,
      benvenuto: !!document.querySelector('[data-benvenuto]'),
      estratto: !!document.querySelector('[data-estratto]'),
      aspetto: document.documentElement.dataset.aspetto,
      scuro: matchMedia('(prefers-color-scheme: dark)').matches
    };
    fetch(ascolto, { method: 'POST', mode: 'no-cors', body: JSON.stringify(r) }).catch(function () {});
    if (++n >= 30) clearInterval(t);
  }, 500);
})();
