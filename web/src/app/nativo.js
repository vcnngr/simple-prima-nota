// Solo nell'app (VITE_APP=1, import dinamico da main.jsx): la barra di stato di
// iOS segue l'aspetto (testo chiaro sul tema scuro). Lo stile DARK di Capacitor
// e' il testo chiaro.
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export function avvia() {
  if (!Capacitor.isNativePlatform()) return;
  const d = document.documentElement;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const aggiorna = () => {
    const scuro = d.dataset.aspetto === 'scuro' || (d.dataset.aspetto === 'automatico' && mq.matches);
    StatusBar.setStyle({ style: scuro ? Style.Dark : Style.Light }).catch(() => {});
  };
  new MutationObserver(aggiorna).observe(d, { attributes: true, attributeFilter: ['data-aspetto'] });
  mq.addEventListener('change', aggiorna);
  aggiorna();
}
