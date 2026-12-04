"""Guest journey on loopback static preview or disposable Holm node."""
import csv
import json
import os
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urlsplit
from org_fixture import approve_dev,login
from playwright.sync_api import sync_playwright, expect

here=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(here))
from preview import server


def run(browser,origin,app):
    csv.field_size_limit(4*1024*1024)
    with (here.parent/'prompts.csv').open(encoding='utf-8-sig',newline='') as f:
        rows={p['act']:p for p in csv.DictReader(f) if p['act'] in ('Linux Terminal','Job Interviewer')}
    for width in [1280,390]:
        ctx=browser.new_context(viewport={'width':width,'height':850},reduced_motion='reduce',permissions=['clipboard-read','clipboard-write'])
        p=login(ctx,origin,app,'Browser');approve_dev(ctx,p,origin,app)
        total=3259
        for page in range(1,11):
            releases=ctx.request.get(origin+f'/api/published?page={page}').json();total+=len(releases['rows'])
            if not releases['more']:break
        count_text=re.compile(r'^('+str(total)+'|'+f'{total:,}'+r') found$')
        errors=[];outside=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.on('request',lambda req:outside.append(urlsplit(req.url).hostname) if req.url.startswith(('http://','https://')) and not req.url.startswith(origin+'/') else None)
        def shot(name):
            p.evaluate('document.fonts.ready');assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),name
            if out:=os.getenv('PROMPTS_QA'):
                Path(out).mkdir(exist_ok=True,parents=True);p.screenshot(path=Path(out)/f'{name}-{width}.png')
        p.goto(origin+'/');expect(p.locator('h1')).to_have_text('Prompt Library');expect(p.locator('footer a[href="/support"]')).to_have_count(0);shot('home')
        if width<600:p.get_by_role('button',name='Toggle menu').click()
        p.locator('a[href="/prompts"]').filter(visible=True).first.click();expect(p.locator('h1')).to_have_text('Prompts');expect(p.get_by_text(count_text)).to_be_visible()
        search=p.get_by_placeholder('Search prompts...',exact=True).filter(visible=True);expect(search).to_be_visible();shot('library')
        search.fill('no-match-5125x');expect(p.get_by_text('No prompts found',exact=True)).to_be_visible();search.fill('Linux Terminal')
        result=p.get_by_role('link',name='Linux Terminal',exact=True).first;result.click();expect(p.locator('h1')).to_have_text('Linux Terminal');assert '/prompts/' in p.url and '#p=' not in p.url
        copy=p.locator('article button:has(svg.lucide-copy)').first;copy.click();assert p.evaluate('navigator.clipboard.readText()')==rows['Linux Terminal']['prompt']
        path=p.url;p.reload();expect(p.locator('h1')).to_have_text('Linux Terminal');assert p.url==path
        p.goto(origin+'/prompts/?q=Job+Interviewer');p.get_by_role('link',name='Job Interviewer',exact=True).first.click();expect(p.locator('h1')).to_have_text('Job Interviewer');field=p.get_by_label('Position',exact=True);field.fill('Product Designer');shot('detail');p.locator('article button:has(svg.lucide-copy)').first.click();assert p.evaluate('navigator.clipboard.readText()')==rows['Job Interviewer']['prompt'].replace('${Position:Software Developer}','Product Designer')
        p.get_by_role('button',name='Reset',exact=True).click();expect(field).to_have_value('Software Developer')
        p.goto(origin+'/prompts/')
        if width<1024:p.locator('aside button:has(svg.lucide-sliders-horizontal)').filter(visible=True).click()
        category=p.locator('aside').get_by_role('combobox').filter(visible=True).nth(1);category.click();p.get_by_role('option',name=re.compile('^Coding')).first.click();expect(p).to_have_url(re.compile('category='));category.click();p.get_by_role('option',name='All',exact=True).click();expect(p.get_by_text(count_text)).to_be_visible()
        # Legacy v1 shares must still land on the new detail route.
        data=json.loads((here/'dist/package/api/delivery/data/catalog.json').read_bytes());legacy=next(x['id'] for x in data['entries'] if x['title']=='Linux Terminal');p.goto(origin+'/#p='+legacy);expect(p.locator('h1')).to_have_text('Linux Terminal')
        for route, label in [('/bots/teams','Bot Teams'),('/bots','Bots'),('/skills','Agent Skills'),('/promptmasters','Promptmasters')]:
            p.goto(origin+'/');expect(p.locator('h1')).to_have_text('Prompt Library')
            if width<600:p.get_by_role('button',name='Toggle menu').click()
            link=p.locator(f'a[href="{route}"]').filter(visible=True).first
            expect(link).to_be_visible();link.click();expect(p).to_have_url(origin+route);expect(p.locator('h1')).to_have_text(label)
            if route=='/promptmasters':
                p.get_by_role('tab',name='This Week').click();expect(p.get_by_role('tabpanel').locator('a').first).to_be_visible()
            elif route=='/skills':
                p.goto(origin+'/skills?q=no-match-5125x');expect(p.get_by_text('No prompts found',exact=True)).to_be_visible();p.goto(origin+route);expect(p.locator('main a[href^="/prompts/"]').first).to_be_visible();shot(label)
            else:
                search=p.locator('aside input[placeholder]').filter(visible=True).first;search.fill('no-match-5125x');expect(p).to_have_url(re.compile('q=no-match-5125x'));expect(p.get_by_text('No teams match your search.' if route.endswith('/teams') else 'No bots for this platform yet.',exact=True)).to_be_visible();p.goto(origin+route);shot(label)
        p.goto(origin+'/workflows');expect(p.get_by_text('This page is missing or not yet available on this Holm instance.')).to_be_visible()
        assert len(ctx.pages)==1
        assert not errors,errors;assert not outside,outside;ctx.close();print(f'PASS {width}px: upstream homepage → filtered list → reloadable detail → exact copy, variables, reset, category filters, legacy links; no external requests')


def verify(url,app):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'))
        try: run(browser,url.rstrip('/'),app)
        finally: browser.close()

if __name__=='__main__':
    if len(sys.argv)==3:
        url=urlsplit(sys.argv[1]);assert url.scheme=='http' and url.hostname.endswith('.holm.localhost') and url.path in ('','/') and not (url.username or url.password or url.query or url.fragment)
        verify(f'http://{url.netloc}',sys.argv[2])
    else: raise SystemExit('Usage: browser.py <local-holm-origin> <local-app-id>')
