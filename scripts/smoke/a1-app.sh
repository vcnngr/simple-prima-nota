#!/usr/bin/env bash
# Smoke test del blocco A1 (fase APP): base dell'app iOS.
#
#   A. CORS del backend: il sito (FRONTEND_URL) e l'app (APP_ORIGINS, predefinita
#      capacitor://localhost) ammessi, ogni altra origine no; originiAmmesse() con
#      APP_ORIGINS assente, vuota, "-", elenco;
#   B. primo avvio, logica: normalizza() dell'indirizzo (https, rete locale, /api);
#   C. build del sito senza codice dell'app; build dell'app (VITE_APP=1) servita
#      da un'origine diversa dal backend, in Chrome: primo avvio, errori del
#      server, dati di esempio, login, chiamate al server scelto, cambio server;
#   D. simulatore iOS (SIMULATORE=0 per saltarlo): app costruita con Xcode, su un
#      iPhone 17 Pro creato per la prova e poi cancellato. Una sonda nella copia
#      della build dentro l'app riferisce cosa vede la WebView vera: primo avvio,
#      testata sotto la safe area, barra di stato secondo l'aspetto (pixel
#      dell'ora sulla schermata).
#
#   API=http://127.0.0.1:33390/api DB_CONTAINER=pn-u6-db ./scripts/smoke/a1-app.sh
#
# Il backend deve ammettere l'origine della build di prova:
# APP_ORIGINS=capacitor://localhost,http://127.0.0.1:$APP_WEB_PORT (predefinita 4173).
# Esce 1 se un caso fallisce.

set -u
R="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
API="${API:-http://localhost:3001/api}"
DB_CONTAINER="${DB_CONTAINER:?DB_CONTAINER richiesto}"
DB_NAME="${DB_NAME:-prima_nota}"
SFX="${SFX:-$(date +%s)$RANDOM}"
PW='Password123!'
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
APP_WEB_PORT="${APP_WEB_PORT:-4173}"
DERIVED="${DERIVED:-$HOME/Documents/claude/simple-prima-nota/tmp/out/app-derived}"
T="$(mktemp -d)"; SIM=""
pulizia() {
  [ -n "${PS_:-}" ] && kill "$PS_" 2>/dev/null
  [ -n "${PA_:-}" ] && kill "$PA_" 2>/dev/null
  [ -n "$SIM" ] && { xcrun simctl shutdown "$SIM" >/dev/null 2>&1; xcrun simctl delete "$SIM" >/dev/null 2>&1; }
  rm -rf "${T:?}"
}
trap pulizia EXIT
FOTO="${FOTO:-$T/foto}"; mkdir -p "$FOTO"
D="$R/web"
BASE="${API%/api}"; APPWEB="http://127.0.0.1:$APP_WEB_PORT"

PASS=0; FAIL=0
ok() { PASS=$((PASS+1)); printf '  OK    %s\n' "$1"; }
ko() { FAIL=$((FAIL+1)); printf '  FAIL  %s\n         atteso=%s ottenuto=%s\n' "$1" "$2" "$3"; }
eq() { if [ "$2" = "$3" ]; then ok "$1"; else ko "$1" "$2" "$3"; fi; }
q()  { docker exec -i "$DB_CONTAINER" psql -X -U postgres -d "$DB_NAME" -tA -c "$1" 2>&1 | head -1; }
JSON=(-H "Content-Type: application/json")
# acao <origine> [metodo]: Access-Control-Allow-Origin della risposta (preflight se OPTIONS)
acao() {
  local h=(-H "Origin: $1")
  [ "${2:-GET}" = OPTIONS ] && h+=(-X OPTIONS -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type,authorization')
  curl -s -D - -o /dev/null --max-time 10 "${h[@]}" "$API/${3:-health}" | tr -d '\r' | awk -F': ' 'tolower($1)=="access-control-allow-origin"{print $2}'
}
browser() {
  "$@" > "$T/b.log" 2>&1
  grep -v '^CONTEGGIO' "$T/b.log"
  read -r BP BF <<< "$(awk '/^CONTEGGIO/{print $2, $3}' "$T/b.log")"
  [ -n "${BP:-}" ] || { BP=0; BF=1; echo "  FAIL  non concluso"; tail -5 "$T/b.log"; }
  PASS=$((PASS + BP)); FAIL=$((FAIL + BF))
}

echo "=== setup (suffisso $SFX) ==="
U="a1u$SFX"
UR=$(curl -s -X POST "$API/auth/register" "${JSON[@]}" -d "{\"username\":\"$U\",\"email\":\"$U@t.it\",\"password\":\"$PW\"}")
UT=$(echo "$UR" | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])" 2>/dev/null)
UID_=$(q "SELECT id FROM utenti WHERE username='$U'")
C1=$(q "INSERT INTO conti_correnti (nome_banca, intestatario, saldo_iniziale, user_id) VALUES ('Banca Intesa', 'Prova', 1200, $UID_) RETURNING id")
q "INSERT INTO movimenti (data, conto_id, descrizione, importo, tipo, user_id) VALUES (CURRENT_DATE, $C1, 'Fattura', 250.40, 'Entrata', $UID_)" >/dev/null
eq "utente con un conto e un movimento" "1" "$([ -n "$UT" ] && [ -n "$C1" ] && echo 1 || echo 0)"

echo
echo "=== A. CORS ==="
eq "app (capacitor://localhost): ammessa" "capacitor://localhost" "$(acao capacitor://localhost)"
eq "app: preflight di un POST con Authorization" "capacitor://localhost" "$(acao capacitor://localhost OPTIONS auth/login)"
eq "origine della build di prova: ammessa (APP_ORIGINS del backend)" "$APPWEB" "$(acao "$APPWEB")"
eq "altra origine: nessun permesso" "" "$(acao https://malevolo.example)"
eq "altra origine, preflight: nessun permesso" "" "$(acao https://malevolo.example OPTIONS auth/login)"
eq "capacitor://altro: nessun permesso" "" "$(acao capacitor://altro)"
O=$(cd "$R/backend" && node -e "
const {originiAmmesse:o}=require('./config/cors');const j=x=>o(x).join(',');
console.log([j({FRONTEND_URL:'https://pn.it'}),j({FRONTEND_URL:'https://pn.it/',APP_ORIGINS:''}),j({FRONTEND_URL:'https://pn.it',APP_ORIGINS:'-'}),j({FRONTEND_URL:'https://pn.it',APP_ORIGINS:' capacitor://localhost , http://a:1/ '})].join('|'))")
eq "originiAmmesse: predefinita, vuota, \"-\", elenco" \
  "https://pn.it,capacitor://localhost|https://pn.it|https://pn.it|https://pn.it,capacitor://localhost,http://a:1" "$O"

echo
echo "=== B. indirizzo del server ==="
browser node "$R/scripts/smoke/lib/a1-logica.mjs"

echo
echo "=== C. build e browser ==="
[ -d "$D/node_modules" ] || (cd "$D" && npm ci --no-fund --no-audit >/dev/null 2>&1)
(cd "$D" && npm run build) > "$T/build.log" 2>&1
eq "build del sito: exit 0" "0" "$?"
eq "sito: niente plugin dell'app nella build" "0" "$(grep -rl 'StatusBar' "$D/dist" | wc -l | tr -d ' ')"
(cd "$D" && VITE_APP=1 VITE_SERVER_DEMO="$BASE" npx vite build --outDir "$T/app-dist" --emptyOutDir) > "$T/build-app.log" 2>&1
eq "build dell'app: exit 0" "0" "$?"
eq "app: plugin della barra di stato in un pezzo a parte" "1" "$(grep -l 'StatusBar' "$T"/app-dist/static/*.js | wc -l | tr -d ' ')"
eq "fetch solo in src/api/client.js e src/app/server.js" "src/api/client.js,src/app/server.js" "$(cd "$D" && grep -rl 'fetch(' src | sort | paste -sd, -)"
node "$R/scripts/smoke/lib/a1-statico.mjs" "$T/app-dist" "$APP_WEB_PORT" & PS_=$!
for _ in $(seq 1 20); do curl -s -o /dev/null --max-time 1 "$APPWEB/" && break; sleep 0.3; done
APPWEB="$APPWEB" BASE="$BASE" CHROME="$CHROME" PROFILO="$T/chrome" FOTO="$FOTO" UTENTE="$U" PW="$PW" \
  browser node "$R/scripts/smoke/lib/a1-browser.mjs"

echo
echo "=== D. simulatore iOS ==="
if [ "${SIMULATORE:-1}" = 0 ] || ! command -v xcodebuild >/dev/null; then
  echo "  (saltato)"
else
  (cd "$D" && VITE_APP=1 npx vite build && npx cap sync ios) > "$T/sync.log" 2>&1
  eq "build dell'app e cap sync ios" "0" "$?"
  (cd "$D/ios/App" && xcodebuild -project App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$DERIVED" CODE_SIGNING_ALLOWED=NO build) > "$T/xcode.log" 2>&1
  eq "xcodebuild: BUILD SUCCEEDED" "1" "$(grep -c '\*\* BUILD SUCCEEDED \*\*' "$T/xcode.log")"
  APPB="$DERIVED/Build/Products/Debug-iphonesimulator/App.app"
  SIM=$(xcrun simctl create "pn-a1-$SFX" com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro 2>/dev/null)
  xcrun simctl boot "$SIM" && xcrun simctl bootstatus "$SIM" >/dev/null 2>&1
  eq "simulatore iPhone 17 Pro acceso" "Booted" "$(xcrun simctl list devices | grep "$SIM" | grep -o Booted)"
  PORTA_A=$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')
  python3 "$R/scripts/smoke/lib/a1-ascolto.py" "$PORTA_A" "$T/sonda.json" & PA_=$!
  SIMBASE="http://localhost:${BASE##*:}"
  LR=$(curl -s -X POST "$API/auth/login" "${JSON[@]}" -d "{\"username\":\"$U\",\"password\":\"$PW\"}")
  SEME=$(echo "$LR" | python3 -c "
import sys,json;r=json.load(sys.stdin)
print(json.dumps({'pn_server':'$SIMBASE','token':r['token'],'user_type':'user','user':json.dumps(r['user'])}))")
  # giro <nome> <seme json|null> <condizione python su r> [blocca]: app con la sonda,
  # rapporto, foto. Con «blocca» l'app non chiama StatusBar.setStyle (controprova).
  giro() {
    rm -rf "$T/run.app" "$T/sonda.json"; cp -R "$APPB" "$T/run.app"
    python3 -c "import sys;s=open(sys.argv[1]).read().replace('__SEME__',sys.argv[2]).replace('__ASCOLTO__',sys.argv[3]);open(sys.argv[4],'w').write(s)" \
      "$R/scripts/smoke/lib/a1-sonda.js" "$2" "http://localhost:$PORTA_A/" "$T/run.app/public/sonda.js"
    # controprova: la chiamata della barra di stato in app/nativo.js diventa getInfo()
    [ "${4:-}" = blocca ] && python3 -c "
import glob,re,sys;f=glob.glob(sys.argv[1]+'/static/nativo-*.js')[0];s=open(f).read()
s,n=re.subn(r'\.setStyle\(\{style:', '.getInfo({style:', s);open(f,'w').write(s);print('bloccate',n)" "$T/run.app/public"
    python3 -c "import re,sys;p=sys.argv[1];s=open(p).read();open(p,'w').write(s.replace('<script','<script src=\"/sonda.js\"></script><script',1))" "$T/run.app/public/index.html"
    xcrun simctl uninstall "$SIM" net.ingrosso.primanota >/dev/null 2>&1
    xcrun simctl install "$SIM" "$T/run.app" && xcrun simctl launch "$SIM" net.ingrosso.primanota >/dev/null
    for _ in $(seq 1 40); do
      [ -s "$T/sonda.json" ] && python3 -c "import json,sys;r=json.load(open('$T/sonda.json'));sys.exit(0 if ($3) else 1)" 2>/dev/null && break
      sleep 0.5
    done
    sleep 1
    xcrun simctl io "$SIM" screenshot "$FOTO/sim-$1.png" >/dev/null 2>&1
    cat "$T/sonda.json" 2>/dev/null
  }
  r() { python3 -c "import json;r=json.load(open('$T/sonda.json'));print($1)" 2>/dev/null || echo "-"; }
  # ora <file>: minimo e massimo di luminosita' sull'ora (in alto a sinistra) e
  # sfondo della barra fra l'ora e la Dynamic Island, dove non c'e' testo.
  ora() {
    local z s
    z=$(magick identify -format '%[fx:int(w*0.13)]x%[fx:int(h*0.025)]+%[fx:int(w*0.12)]+%[fx:int(h*0.025)]' "$1")
    s=$(magick identify -format '%[fx:int(w*0.06)]x%[fx:int(h*0.025)]+%[fx:int(w*0.26)]+%[fx:int(h*0.025)]' "$1")
    echo "$(magick "$1" -crop "$z" -alpha off -colorspace gray -format '%[fx:minima] %[fx:maxima]' info: 2>/dev/null) $(magick "$1" -crop "$s" -alpha off -colorspace gray -format '%[fx:mean]' info: 2>/dev/null)"
  }

  giro primo-avvio null "r.get('benvenuto')" > "$T/r1"
  eq "primo avvio nella WebView: /benvenuto" "/benvenuto|True" "$(r "r['percorso'],'|',r['benvenuto']" | tr -d ' ')"
  eq "safe area in alto letta dalla WebView (> 40 px)" "True" "$(r "r['inset']>40")"

  curl -s -X PUT "$API/auth/preferenze" -H "Authorization: Bearer $UT" "${JSON[@]}" -d '{"aspetto":"chiaro"}' >/dev/null
  giro chiaro "$SEME" "r.get('estratto') and r.get('aspetto')=='chiaro'" > "$T/r2"
  eq "sessione seminata: Estratto dal server" "/|user|True" "$(r "r['percorso'],'|',r['shell'],'|',r['estratto']" | tr -d ' ')"
  eq "testata sotto la safe area" "True" "$(r "r['testata'] is not None and r['testata']>=r['inset']")"
  read -r MIN MAX SFONDO <<< "$(ora "$FOTO/sim-chiaro.png")"
  eq "aspetto chiaro: sfondo chiaro, ora scura" "True" "$(python3 -c "print(${SFONDO:-0}>0.5 and ${MIN:-1}<0.35)")"

  curl -s -X PUT "$API/auth/preferenze" -H "Authorization: Bearer $UT" "${JSON[@]}" -d '{"aspetto":"scuro"}' >/dev/null
  giro scuro "$SEME" "r.get('estratto') and r.get('aspetto')=='scuro'" > "$T/r3"
  eq "aspetto scuro dall'account" "scuro|True" "$(r "r['aspetto'],'|',r['estratto']" | tr -d ' ')"
  read -r MIN MAX SFONDO <<< "$(ora "$FOTO/sim-scuro.png")"
  eq "aspetto scuro: sfondo scuro, ora chiara" "True" "$(python3 -c "print(${SFONDO:-1}<0.5 and ${MAX:-0}>0.7)")"
  giro scuro-controprova "$SEME" "r.get('estratto') and r.get('aspetto')=='scuro'" blocca > "$T/r4"
  eq "controprova: una chiamata a setStyle tolta dall'app" "bloccate 1" "$(head -1 "$T/r4")"
  read -r MIN4 MAX4 SFONDO4 <<< "$(ora "$FOTO/sim-scuro-controprova.png")"
  eq "controprova, plugin bloccato: l'ora resta scura sul tema scuro" "False" "$(python3 -c "print(${SFONDO4:-1}<0.5 and ${MAX4:-0}>0.7)")"
  echo "  ora (min max sfondo): chiaro $(ora "$FOTO/sim-chiaro.png") · scuro $MIN $MAX $SFONDO"
fi
echo "  fotografie: $FOTO"

echo
echo "PASS $PASS   FAIL $FAIL"
[ "$FAIL" -eq 0 ] || exit 1
