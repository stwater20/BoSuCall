import http.server, functools, os, sys

ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'

class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_head(self):
        # 模擬 GitHub Pages：找不到的頁面回 404.html（沒有就用 index.html）
        path = self.translate_path(self.path)
        if not os.path.exists(path):
            fallback = '404.html' if os.path.exists(os.path.join(ROOT, '404.html')) else 'index.html'
            self.path = '/' + fallback
        return super().send_head()

    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json'}

http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), functools.partial(H, directory=ROOT)).serve_forever()
