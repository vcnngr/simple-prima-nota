// Server dell'app iOS (fase APP, A1). Nel sito l'API e' lo stesso sito (o
// VITE_API_BASE alla build); nell'app (build con VITE_APP=1) e' il server scelto
// al primo avvio, salvato sul telefono. Le sessioni valgono per un solo server:
// cambiandolo si esce.
const ENV = import.meta.env || {}; // fuori da Vite (smoke in node) non c'e'
export const APP = ENV.VITE_APP === '1';
export const SERVER_DEMO = ENV.VITE_SERVER_DEMO || '';
const CHIAVE = 'pn_server';

export function serverSalvato() {
  return APP ? localStorage.getItem(CHIAVE) || '' : '';
}

export function salvaServer(url) {
  localStorage.setItem(CHIAVE, url);
}

export function dimenticaServer() {
  localStorage.removeItem(CHIAVE);
}

// http solo in rete locale (lo ammette anche iOS, NSAllowsLocalNetworking).
function locale(host) {
  return host === 'localhost' || host.endsWith('.local') || /^127\./.test(host) || /^10\./.test(host)
    || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
}

// Testo scritto dall'utente -> indirizzo base (schema, host, eventuale percorso,
// senza /api e senza barra finale). Lancia Error con un messaggio da mostrare.
export function normalizza(testo) {
  let t = String(testo || '').trim();
  if (!t) throw new Error('Scrivi l\'indirizzo del server');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = 'https://' + t;
  let u;
  try { u = new URL(t); } catch { throw new Error('Indirizzo non valido'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Indirizzo non valido');
  if (u.username || u.password) throw new Error('Indirizzo non valido');
  if (u.protocol === 'http:' && !locale(u.hostname)) throw new Error('Serve un indirizzo https (http solo in rete locale)');
  const percorso = u.pathname.replace(/\/+$/, '').replace(/\/api$/, '');
  return u.origin + percorso;
}

// Il server risponde ed e' Prima Nota: GET /api/health -> { status: 'OK' }.
export async function prova(base, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    let r;
    try { r = await fetch(`${base}/api/health`, { signal: ctl.signal, headers: { Accept: 'application/json' } }); }
    catch { throw new Error('Il server non risponde'); }
    const d = await r.json().catch(() => null);
    if (!r.ok || d?.status !== 'OK') throw new Error('Non è un server di Prima Nota');
  } finally {
    clearTimeout(t);
  }
}
