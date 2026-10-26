// Origini ammesse da CORS: il sito (FRONTEND_URL) e l'app iOS (APP_ORIGINS,
// fase APP, separate da virgole). L'app parla col server da capacitor://localhost;
// i token viaggiano nell'intestazione Authorization, niente cookie.
// APP_ORIGINS non impostata = capacitor://localhost; vuota o "-" = nessuna app.
function originiAmmesse(env) {
  const app = env.APP_ORIGINS === undefined ? 'capacitor://localhost' : env.APP_ORIGINS;
  return [env.FRONTEND_URL || 'http://localhost:3000', ...app.split(',')]
    .map(o => o.trim().replace(/\/+$/, ''))
    .filter(o => o && o !== '-');
}

module.exports = { originiAmmesse };
