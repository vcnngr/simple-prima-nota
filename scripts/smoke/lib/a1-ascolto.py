# Riceve i rapporti della sonda dell'app (a1-sonda.js) e tiene l'ultimo in un file.
#   python3 a1-ascolto.py <porta> <file>
import sys, http.server
porta, file = int(sys.argv[1]), sys.argv[2]
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        b = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        open(file, 'wb').write(b)
        self.send_response(204); self.end_headers()
    def log_message(self, *a): pass
http.server.HTTPServer(('127.0.0.1', porta), H).serve_forever()
