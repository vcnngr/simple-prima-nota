// Parte nel browser dello smoke A1 (scripts/smoke/a1-app.sh): la build dell'app
// (VITE_APP=1) servita da un'origine diversa dal backend, come nell'app iOS.
// Primo avvio, scelta del server (errori, dati di esempio), login, cambio server.
// Ambiente: APPWEB (origine della build), BASE (server: http://host:porta),
// CHROME, PROFILO, FOTO, UTENTE, PW.
import { avvia } from './cdp.mjs';

const E = process.env;
let pass = 0, fail = 0;
const eq = (nome, atteso, ottenuto) => {
  if (String(atteso) === String(ottenuto)) { pass++; console.log(`  OK    ${nome}`); }
  else { fail++; console.log(`  FAIL  ${nome}\n         atteso=${atteso} ottenuto=${ottenuto}`); }
};

const b = await avvia({ chrome: E.CHROME, profilo: E.PROFILO });
try {
  const p = await b.pagina();
  await p.schermo(390, 844);
  await p.schemaColori(false);
  const ls = k => p.valuta(`localStorage.getItem(${JSON.stringify(k)})`);
  const n = sel => p.valuta(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  const errore = () => p.valuta("document.querySelector('[data-errore-server]')?.textContent ?? null");
  const collega = async testo => {
    await p.scrivi('input[name=server]', testo);
    await p.clic('[data-indirizzo] button[type=submit]');
  };

  console.log('=== C1. primo avvio ===');
  await p.vai(E.APPWEB + '/');
  eq('senza server: /benvenuto', '/benvenuto', (await p.aspetta("location.pathname === '/benvenuto'")) && await p.valuta('location.pathname'));
  eq('tre strade', 'studio|demo|proprio', await p.valuta("[...document.querySelectorAll('[data-strada]')].map(b => b.dataset.strada).join('|')"));
  eq('dati di esempio: attivi (VITE_SERVER_DEMO)', 'false', await p.valuta("document.querySelector('[data-strada=demo]').disabled"));
  eq('390 px senza scroll orizzontale', 390, await p.valuta('document.documentElement.scrollWidth'));
  await p.foto(`${E.FOTO}/benvenuto.png`);
  await p.vai(E.APPWEB + '/accedi');
  eq('anche /accedi porta al primo avvio', '/benvenuto', (await p.aspetta("location.pathname === '/benvenuto'")) && await p.valuta('location.pathname'));
  await p.vai(E.APPWEB + '/movimenti');
  eq('e una pagina interna', '/benvenuto', (await p.aspetta("location.pathname === '/benvenuto'")) && await p.valuta('location.pathname'));

  console.log('=== C2. indirizzo a mano ===');
  await p.clic('[data-strada=proprio]');
  eq('campo dell\'indirizzo', 'true', await p.aspetta("document.querySelector('[data-indirizzo] input[name=server]')"));
  await collega('http://pn.example.com');
  eq('http fuori rete locale: rifiutato', 'Serve un indirizzo https (http solo in rete locale)', (await p.aspetta('document.querySelector("[data-errore-server]")')) && await errore());
  await collega('http://127.0.0.1:9');
  eq('server spento: non risponde', 'Il server non risponde', (await p.aspetta("document.querySelector('[data-errore-server]')?.textContent === 'Il server non risponde'")) && await errore());
  await collega(E.APPWEB);
  eq('un sito qualunque: non e\' Prima Nota', 'Non è un server di Prima Nota', (await p.aspetta("document.querySelector('[data-errore-server]')?.textContent.startsWith('Non è')")) && await errore());
  eq('niente salvato dopo gli errori', 'null', String(await ls('pn_server')));
  await p.foto(`${E.FOTO}/indirizzo-errore.png`);
  await collega(E.BASE + '/api/');
  eq('server giusto (scritto con /api/): /accedi', '/accedi', (await p.aspetta("location.pathname === '/accedi'")) && await p.valuta('location.pathname'));
  eq('salvato senza /api', E.BASE, await ls('pn_server'));

  console.log('=== C3. login sul server scelto ===');
  await p.valuta('(performance.clearResourceTimings(), true)');
  await p.scrivi('input[name=username]', E.UTENTE);
  await p.scrivi('input[name=password]', E.PW);
  await p.clic('button[type=submit]');
  eq('Estratto dai dati del server', 'true', await p.aspetta("document.querySelector('[data-estratto]')", 10000));
  eq('le chiamate vanno al server scelto', 'true', await p.valuta(`performance.getEntriesByType('resource').some(r => r.name.startsWith(${JSON.stringify(E.BASE + '/api/')}))`));
  eq('testata: margine di 12 px senza safe area', '12px', await p.valuta("getComputedStyle(document.querySelector('header')).paddingTop"));
  eq('nessuna chiamata /api all\'origine dell\'app (dopo il login)', 'false', await p.valuta(`performance.getEntriesByType('resource').some(r => r.name.startsWith(${JSON.stringify(E.APPWEB + '/api/')}))`));
  await p.vai(E.APPWEB + '/');
  eq('ricarica: ancora dentro', 'true', await p.aspetta("document.querySelector('[data-estratto]')", 10000));

  console.log('=== C4. cambio server ===');
  await p.vai(E.APPWEB + '/impostazioni');
  eq('Impostazioni: server attuale', E.BASE, (await p.aspetta("document.querySelector('[data-server-attuale]')")) && await p.valuta("document.querySelector('[data-server-attuale]').textContent"));
  await p.clic('[data-cambia-server]');
  eq('chiede conferma prima di uscire', 'true', await p.aspetta("document.querySelector('[data-conferma-server]')"));
  eq('  e intanto non esce', 'si', (await ls('token')) ? 'si' : 'no');
  await p.clic('[data-conferma-server]');
  eq('esce e torna al primo avvio', '/benvenuto|null|null|null', (await p.aspetta("location.pathname === '/benvenuto'")) &&
    `${await p.valuta('location.pathname')}|${await ls('token')}|${await ls('user_type')}|${await ls('pn_server')}`);

  console.log('=== C5. dati di esempio ===');
  await p.clic('[data-strada=demo]');
  eq('dati di esempio: /accedi sul server di prova', `/accedi|${E.BASE}`, (await p.aspetta("location.pathname === '/accedi'")) && `${await p.valuta('location.pathname')}|${await ls('pn_server')}`);
  eq('nessun elemento di sessione rimasto', '0', await n('[data-shell]'));
} catch (e) {
  fail++; console.log(`  FAIL  eccezione nel browser\n         ${e.message}`);
} finally {
  b.chiudi();
  console.log(`CONTEGGIO ${pass} ${fail}`);
}
