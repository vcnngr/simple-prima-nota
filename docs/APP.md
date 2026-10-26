# Fase APP — app iOS (Capacitor)

Ratificata il 09/10/2026 (`docs/UX.md`, sezione finale), avviata il 26/10/2026 dopo U6d GREEN.
Modalità A: l'app impacchetta `web/` e parla con un server scelto dall'utente. Niente modalità
offline (B, rinviata). Un branch `feat/app-...` per blocco, a catena da `feat/u6-studio`; ogni blocco
che tocca autenticazione, permessi o denaro passa da pn-gpt.

## Prova intermedia (26/10/2026)

- Capacitor 8.5.3 (`@capacitor/core`, `@capacitor/ios`, `@capacitor/cli`) dentro `web/`, progetto
  `web/ios/` con Swift Package Manager (niente CocoaPods). Xcode 26.2, simulatore iPhone 17 Pro, iOS 26.3.
- Build con `VITE_API_BASE=http://localhost:<porta>`, backend locale con `FRONTEND_URL=capacitor://localhost`
  (CORS), `NSAllowsLocalNetworking` nell'Info.plist. Login, Estratto, Nuovo movimento, Movimenti (scuro),
  Studio: si disegnano e leggono i dati del server; saldi progressivi giusti.
- Difetti visti, da correggere in A1: la testata finisce sotto l'ora e la Dynamic Island (manca
  `env(safe-area-inset-top)`); nel tema scuro la barra di stato resta con testo nero.
- Da sapere: `salvaFile` (`web/src/api/client.js`) scarica con `<a download>`, che nella WebView di iOS
  non salva niente: export e documenti vanno passati al foglio di condivisione (A3).

## Blocchi

| Blocco | Contenuto | Tocca |
|---|---|---|
| A1 | Base: `web/ios/`, server scelto nell'app (tavola 1), base dell'API letta a runtime e non più solo da `VITE_API_BASE`, CORS con `APP_ORIGINS` (`capacitor://localhost`) accanto a `FRONTEND_URL`, margini di sicurezza, barra di stato secondo il tema, smoke nel simulatore | web/, backend (CORS), smoke |
| A2 | Token nel Keychain al posto di `localStorage` (utente e studio separati come oggi), sblocco con Face ID (tavola 2), copertura nel multitasking | web/, plugin nativi |
| A3 | Fotocamera per lo scontrino (tavola 3); export e documenti col foglio di condivisione di iOS | web/; con 3A o 3C anche schema (allegati del movimento) |
| A4 | Notifiche dei messaggi dello studio | backend (APNs), web/ — serve l'account Apple Developer |
| A5 | Per Apple: server dimostrativo che si azzera, icona e avvio, privacy manifest, TestFlight | fuori dal codice in parte; la pubblicazione la fa il titolare |

Cancellazione dell'account dall'app (regola di Apple): esiste già (`DELETE /auth/account`, pagina Account).

## Scelte aperte (tavole in `tmp/mockup/app/`)

1. Primo avvio: A solo indirizzo · B tre strade (studio, dati di esempio, server proprio) · C QR dallo studio.
2. Sblocco: A a ogni apertura · B dopo una pausa · C lo sceglie l'utente.
3. Scontrino: A sul movimento (tabella nuova) · B allo studio (chat W5, nessuna modifica allo schema) · C entrambi.
