// Logica del primo avvio dell'app (web/src/app/server.js), in node.
import { normalizza } from '../../../web/src/app/server.js';
let pass = 0, fail = 0;
const eq = (nome, atteso, ottenuto) => {
  if (String(atteso) === String(ottenuto)) { pass++; console.log(`  OK    ${nome}`); }
  else { fail++; console.log(`  FAIL  ${nome}\n         atteso=${atteso} ottenuto=${ottenuto}`); }
};
const n = t => { try { return normalizza(t); } catch (e) { return `!${e.message}`; } };
eq('senza schema: https', 'https://primanota.studio.it', n('  primanota.studio.it  '));
eq('/api e barra finale tolte', 'https://pn.it', n('https://pn.it/api/'));
eq('percorso conservato', 'https://studio.it/primanota', n('https://studio.it/primanota/api'));
eq('porta conservata', 'https://pn.it:8443', n('pn.it:8443'));
eq('http fuori dalla rete locale: no', '!Serve un indirizzo https (http solo in rete locale)', n('http://pn.example.com'));
for (const h of ['localhost:3001', '127.0.0.1:9', '192.168.1.20', '10.0.0.5', '172.20.1.1', 'nas.local'])
  eq(`http in rete locale: ${h}`, `http://${h}`, n(`http://${h}`));
eq('172.32 non e\' privato', '!Serve un indirizzo https (http solo in rete locale)', n('http://172.32.0.1'));
eq('credenziali nell\'indirizzo: no', '!Indirizzo non valido', n('https://a:b@pn.it'));
eq('schema diverso: no', '!Indirizzo non valido', n('ftp://pn.it'));
eq('javascript: no', '!Indirizzo non valido', n('javascript://pn.it/%0aalert(1)'));
eq('vuoto', '!Scrivi l\'indirizzo del server', n('   '));
eq('query e frammento tolti', 'https://pn.it', n('https://pn.it/?x=1#y'));
console.log(`CONTEGGIO ${pass} ${fail}`);
