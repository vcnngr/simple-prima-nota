import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Building2, ChevronRight, FlaskConical, Server } from 'lucide-react';
import { useSessione } from '../sessione/Sessione';
import { normalizza, prova, SERVER_DEMO } from '../app/server';

// Primo avvio dell'app (fase APP, tavola 1 B): tre strade verso un server. Il QR
// dello studio (tavola 1 C) arriva con A1b dentro «Il server del mio studio».
const STRADE = {
  studio: { titolo: 'Il server del mio studio', testo: 'Scrivi l\'indirizzo che ti ha dato il commercialista.', Icona: Building2 },
  demo: { titolo: 'Prova con dati di esempio', testo: 'Un server di prova: i dati si azzerano ogni giorno.', Icona: FlaskConical },
  proprio: { titolo: 'Ho un server mio', testo: 'L\'indirizzo del tuo Prima Nota.', Icona: Server }
};

export default function Benvenuto() {
  const s = useSessione();
  const vai = useNavigate();
  const [strada, setStrada] = useState(null);
  const [testo, setTesto] = useState('');
  const [errore, setErrore] = useState('');
  const [prova_, setProva] = useState(false);

  if (s.fase !== 'senza_server') return <Navigate to="/" replace />;

  async function collega(indirizzo) {
    setErrore('');
    let url;
    try { url = normalizza(indirizzo); } catch (e) { setErrore(e.message); return; }
    setProva(true);
    try {
      await prova(url);
      s.scegliServer(url);
      vai('/accedi', { replace: true });
    } catch (e) {
      setErrore(e.message);
    } finally {
      setProva(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col justify-center gap-5 p-4" data-benvenuto>
      <div className="text-center">
        <h1 className="font-importi text-3xl text-secondario">Prima Nota</h1>
        <p className="mt-1 text-sm text-tenue">Entrate e uscite, a portata di mano. Prima scegli dove stanno i tuoi dati.</p>
      </div>
      {!strada && (
        <ul className="divide-y divide-bordo rounded-2xl border border-bordo bg-superficie">
          {Object.entries(STRADE).map(([k, { titolo, testo: t, Icona }]) => {
            const spenta = k === 'demo' && !SERVER_DEMO;
            return (
              <li key={k}>
                <button type="button" data-strada={k} disabled={spenta || prova_}
                  onClick={() => { setErrore(''); if (k === 'demo') { setStrada(k); collega(SERVER_DEMO); } else setStrada(k); }}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left disabled:opacity-50">
                  <Icona size={24} aria-hidden="true" className="shrink-0 text-principale" />
                  <span className="min-w-0 flex-1">
                    <b className="block">{titolo}</b>
                    <span className="block text-sm text-tenue">{spenta ? 'In preparazione.' : t}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-tenue" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {strada && strada !== 'demo' && (
        <form className="space-y-3 rounded-2xl border border-bordo bg-superficie p-4" data-indirizzo
          onSubmit={e => { e.preventDefault(); if (!prova_) collega(testo); }}>
          <h2 className="font-semibold">{STRADE[strada].titolo}</h2>
          <label className="block text-sm"><span className="text-tenue">Indirizzo del server</span>
            <input name="server" value={testo} onChange={e => setTesto(e.target.value)} inputMode="url" autoCapitalize="none"
              autoCorrect="off" spellCheck={false} placeholder="primanota.studio.it" required
              className="mt-1 w-full rounded-lg border border-bordo bg-fondo px-3 py-2 text-base text-testo" />
          </label>
          <button type="submit" disabled={prova_ || !testo.trim()}
            className="w-full rounded-lg bg-principale px-4 py-2.5 font-semibold text-su-principale disabled:opacity-60">
            {prova_ ? 'Provo il server…' : 'Collega'}
          </button>
          <button type="button" onClick={() => { setStrada(null); setErrore(''); }} className="w-full text-sm text-principale">Indietro</button>
        </form>
      )}
      {strada === 'demo' && prova_ && <p role="status" className="text-center text-sm text-tenue">Provo il server…</p>}
      {errore && <p role="alert" className="text-center text-sm text-uscita" data-errore-server>{errore}</p>}
    </div>
  );
}
