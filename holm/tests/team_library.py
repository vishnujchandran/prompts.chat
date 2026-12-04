"""Default build: no imported records; exercise the public projections without writing member data."""
import os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect,sync_playwright

origin=sys.argv[1];assert urlsplit(origin).hostname.endswith('.holm.localhost')
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width in (390,1280):
        ctx=browser.new_context(viewport={'width':width,'height':850});p=ctx.new_page();errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        catalog=ctx.request.get(origin+'/data/catalog.json').json();assert catalog['entries']==[] and catalog['chunks']=={}
        assert ctx.request.get(origin+'/data/directories/teams.json').json()==[]
        p.goto(origin+'/');
        if width<768: p.locator('summary[aria-label="Menu"]').click()
        p.get_by_role('link',name='Teams',exact=True).filter(visible=True).first.click()
        expect(p.get_by_role('heading',name='Bot Teams',exact=True)).to_be_visible();expect(p.get_by_text('No teams yet. Create the first one.',exact=True)).to_be_visible()
        p.reload();expect(p.get_by_role('heading',name='Bot Teams',exact=True)).to_be_visible()
        for path in ('/','/prompts'):
            p.goto(origin+path);expect(p.get_by_role('heading',name='Prompt Library' if path=='/' else 'Prompts',exact=True)).to_be_visible();assert p.locator('a[href="/bots/teams"]').count()>0 or width<768
        expect(p.get_by_role('heading',name='No public prompts yet')).to_be_visible()
        if folder:=os.getenv('PROMPTS_QA'): p.screenshot(path=Path(folder)/f'empty-{width}.png')
        assert ctx.request.get(origin+'/api/collection').status==401
        p.goto(origin+'/prompts/new');expect(p.get_by_role('heading',name='Sign in required')).to_be_visible()
        # UI fixture only: confirm adding a published summary to an empty catalog renders a real card and detail.
        key='pub'+'b'*32;row={'id':key,'slug':'','title':'Team release notes','excerpt':'Summarize a release','description':'','author':'Demo Member','type':'TEXT','date':'2026-01-01','tagIds':[]}
        ctx.route('**/api/published?page=*',lambda r:r.fulfill(json={'rows':[row],'more':False}))
        ctx.route('**/api/published/'+key,lambda r:r.fulfill(json={**row,'content':'Summarize a release.'}))
        p.goto(origin+'/prompts');p.get_by_role('link',name=row['title'],exact=True).click();expect(p.locator('article h1')).to_have_text(row['title']);expect(p.locator('article button:has(svg.lucide-copy)').first).to_be_visible();assert not errors,errors
        ctx.close()
    browser.close()
print('PASS default guest library, empty Teams directory, protected member actions, local-publication display fixture on phone/desktop')
