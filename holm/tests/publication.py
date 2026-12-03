"""Publish and retract synthetic TEXT on an isolated, loopback Holm dev node only."""
import os
import re
import secrets
import sys
from urllib.parse import quote, urlsplit
from org_fixture import approve_dev
from playwright.sync_api import expect, sync_playwright

origin,app=sys.argv[1:];u=urlsplit(origin)
assert u.scheme=='http' and u.hostname.endswith('.holm.localhost') and not (u.path or u.username or u.password or u.query or u.fragment)

def member(browser,label):
    ctx=browser.new_context(viewport={'width':int(os.getenv('PROMPTS_VIEWPORT','1280')),'height':812})
    p=ctx.new_page();p.goto(origin+'/auth/dev/login?redirect=/&app='+quote(app))
    p.locator('[name=first_name]').fill('Release');p.locator('[name=last_name]').fill(label)
    p.locator('[name=email]').fill(secrets.token_hex(8)+'@example.test');p.locator('button[type=submit]').click();p.wait_for_url(origin+'/')
    approve_dev(ctx,p,origin,app)
    return ctx,p,{'X-Member':ctx.request.get(origin+'/api/session').json()['member']['id'],'Origin':origin}

with sync_playwright() as pw:
    b=pw.chromium.launch();a,p,ah=member(b,'Author');other,q,bh=member(b,'Reader');guest,g,_=member(b,'Colleague')
    title='Round trip '+secrets.token_hex(5);secret='Private original '+secrets.token_hex(8);released='A published example '+secrets.token_hex(8);last='Withdrawn edit '+secrets.token_hex(8)
    search=origin+'/prompts/?q='+quote(title);errs=[]
    for tab in (p,q,g):tab.on('pageerror',lambda e:errs.append(str(e)))
    p.goto(origin+'/prompts/new');p.locator('[name=title]').fill(title);p.locator('textarea[name=content]').fill(secret);p.locator('form button[type=submit]').click()
    p.wait_for_url(re.compile('/prompts/pvt[a-f0-9]{32}$'));draft=p.url;key=draft.rsplit('/',1)[1]
    assert title not in guest.request.get(origin+'/api/published').text()
    p.get_by_role('link',name='Edit Prompt').click();p.locator('textarea[name=content]').fill(released);p.get_by_role('switch',name='Private').click();p.locator('form button[type=submit]').click();p.wait_for_url(re.compile('/prompts/pub[a-f0-9]{32}$'));public=p.url;pub=public.rsplit('/',1)[1];api=origin+'/api/published/'+pub
    listed=guest.request.get(origin+'/api/published');assert listed.ok and title in listed.text() and secret not in listed.text();assert all('content' not in row for row in listed.json()['rows'])
    for c in (guest,other):
        r=c.request.get(api);assert r.ok and r.json()['content']==released and 'editKey' not in r.json() and key not in r.text() and secret not in r.text();assert 'no-store' in r.headers['cache-control'];assert c.request.get(api+'/versions').status==404
    g.goto(search);g.get_by_role('link',name=title,exact=True).first.click();expect(g).to_have_url(public);expect(g.get_by_text(released,exact=True)).to_be_visible();expect(g.get_by_role('link',name='Edit Prompt')).to_have_count(0)
    assert other.request.patch(origin+'/api/prompts/'+key,headers={**bh,'If-Match':'2','X-Publish':'public'},data={'type':'TEXT','isPrivate':False,'title':title,'content':'not the owner'}).status==404
    q.goto(public);q.get_by_role('button',name='Add to Collection',exact=True).click();expect(q.get_by_role('button',name='In Collection',exact=True)).to_be_visible()
    p.get_by_role('link',name='Edit Prompt').click();stale=a.new_page();stale.goto(draft+'/edit');expect(stale.locator('textarea[name=content]')).to_have_value(released)
    p.get_by_role('switch',name='Private').click();p.locator('textarea[name=content]').fill(last);p.locator('form button[type=submit]').click();p.wait_for_url(draft);expect(p.get_by_text(last,exact=True)).to_be_visible()
    stale.locator('textarea[name=content]').fill('Must not reappear');stale.locator('form button[type=submit]').click();expect(stale.get_by_text('This prompt changed in another tab.',exact=False)).to_be_visible()
    for c in (guest,other):
        r=c.request.get(api);assert r.status==404 and all(v not in r.text() for v in [title,released,last,secret]);assert title not in c.request.get(origin+'/api/published').text()
    g.goto(search);expect(g.get_by_text('No prompts found',exact=True)).to_be_visible();g.goto(public);expect(g.get_by_role('heading',name='Prompt not found.')).to_be_visible();q.goto(origin+'/collection');expect(q.get_by_role('link',name=title)).to_have_count(0)
    versions=a.request.get(origin+'/api/prompts/'+key+'/versions',headers=ah).json()['versions'];assert [v['content'] for v in versions]==[last,released,secret];assert not errs,errs
    print('PASS: private → published → withdrawn, organization browse/search/direct URL, independent member denial, stale edit blocked, private history retained');b.close()
