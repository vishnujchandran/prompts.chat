"""Serve the package on loopback. Optional PROMPTS_QA directory for screenshots."""
import csv
import os
import sys
import threading
from urllib.parse import urlsplit
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

here=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass


def run(browser,url):
    csv.field_size_limit(4*1024*1024)
    with (here.parent/'prompts.csv').open(encoding='utf-8-sig',newline='') as f:
        row=next(r for r in csv.DictReader(f) if r['act']=='Linux Terminal')
    for width in [1280,390]:
        ctx=browser.new_context(viewport={'width':width,'height':800},permissions=['clipboard-read','clipboard-write'])
        p=ctx.new_page(); errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url);expect(p.locator('#results li')).to_have_count(18)
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        def shot(s):
            if out:=os.getenv('PROMPTS_QA'):
                Path(out).mkdir(exist_ok=True,parents=True);p.screenshot(path=Path(out)/f'{width}-{s}.png')
        shot('library');p.get_by_role('button',name='Next',exact=True).click();expect(p.locator('#range')).to_contain_text('19–')
        q=p.get_by_role('searchbox');q.fill('no-match-5125x');expect(p.locator('#results li')).to_have_count(0)
        p.get_by_label('Format',exact=True).select_option('STRUCTURED');q.fill('');expect(p.locator('#results li')).to_have_count(18);expect(p.locator('.meta').first).to_contain_text('Structured')
        p.get_by_label('Format',exact=True).select_option('');q.fill(row['act'])
        hit=p.locator('#results a').filter(has=p.get_by_text(row['act'],exact=True)).first;hit.click()
        expect(p.get_by_role('dialog')).to_be_visible();copy=p.get_by_role('button',name='Copy prompt');expect(copy).to_be_enabled();assert p.locator('#body').text_content()==row['prompt']
        shot('detail');copy.click();assert p.evaluate('navigator.clipboard.readText()')==row['prompt'];permalink=p.url
        p.keyboard.press('Escape');expect(p.get_by_role('dialog')).not_to_be_visible();expect(hit).to_be_focused();expect(q).to_have_value(row['act'])
        p.goto(permalink);expect(copy).to_be_enabled();assert p.locator('#body').text_content()==row['prompt'];p.goto(url+'#p='+'0'*24);expect(p.locator('#detail-title')).to_contain_text('not found');expect(copy).to_be_disabled()
        assert not errors,errors;ctx.close();print(f'PASS {width}px guest search, filter, pagination, detail, exact clipboard, keyboard close, deep link and missing prompt')

def verify(url):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'))
        try: run(browser,url)
        finally: browser.close()


if __name__=='__main__':
    if len(sys.argv)==2:
        url=urlsplit(sys.argv[1])
        if not (url.scheme=='http' and url.hostname and url.hostname.endswith('.holm.localhost') and
                url.path in ('','/') and not (url.username or url.password or url.query or url.fragment)):
            raise SystemExit('Expected a disposable http://<app>.holm.localhost:<port>/ origin')
        verify(f'http://{url.netloc}/')
    elif len(sys.argv)==1:
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(here/'dist/package/web')))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try: verify(f'http://127.0.0.1:{server.server_port}/')
        finally: server.shutdown();server.server_close()
    else:
        raise SystemExit('Usage: browser.py [local-holm-origin]')
