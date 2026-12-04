"""Guest library and member API boundaries on a disposable loopback installation."""
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin, app = sys.argv[1:]
u = urlsplit(origin)
assert u.scheme == 'http' and u.hostname.endswith('.holm.localhost') and u.port
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in (390, 1280):
        ctx = browser.new_context(viewport={'width': width, 'height': 850}, permissions=['clipboard-read','clipboard-write'])
        p = ctx.new_page()
        p.goto(origin+'/'); p.get_by_role('link', name='Browse Prompts', exact=True).click()
        expect(p.locator('h1')).to_have_text('Prompts')
        p.get_by_placeholder('Search prompts...', exact=True).filter(visible=True).fill('Job Interviewer')
        p.get_by_role('link', name='Job Interviewer', exact=True).first.click()
        p.get_by_label('Position', exact=True).fill('Archivist')
        p.locator('article button:has(svg.lucide-copy)').first.click()
        assert 'Archivist' in p.evaluate('navigator.clipboard.readText()')
        p.reload(); expect(p.locator('article h1')).to_have_text('Job Interviewer')
        bookmark = p.get_by_role('link', name='Add to Collection', exact=True)
        assert urlsplit(bookmark.get_attribute('href')).path == '/auth/login'
        assert ctx.request.get(origin+'/api/session').json()['member'] is None
        for path in ['/api/collection','/api/me/subscriptions','/api/me/prompts','/api/prompts/pvt'+'0'*32+'/versions']:
            assert ctx.request.get(origin+path).status == 401, path
        assert ctx.request.post(origin+'/api/prompts', data={}).status == 401
        ctx.close()
    browser.close()
print('PASS: guest browse/search/copy/refresh on desktop and mobile; personal actions require Holm login')
