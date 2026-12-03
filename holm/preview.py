"""Loopback notice only. An organization library must be previewed on Holm, not a static server."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer

class Locked(BaseHTTPRequestHandler):
    def do_GET(self):
        body=b'Organization access requires a Holm node. Use the approved-member Holm test origin.'
        self.send_response(401);self.send_header('Content-Type','text/plain; charset=utf-8');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
    def log_message(self,*args):pass

def server(port=0):return ThreadingHTTPServer(('127.0.0.1',port),Locked)

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=4173)
    with server(parser.parse_args().port) as s:s.serve_forever()
