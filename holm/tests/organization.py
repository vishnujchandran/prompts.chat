"""Prove whole-library isolation, current-authority revocation and member-only sharing."""
from pathlib import Path
import json,secrets,sys
from playwright.sync_api import sync_playwright,expect
from org_fixture import Roster,login
origin,app=sys.argv[1:];roster=Roster(origin,app)
data=Path(__file__).resolve().parents[1]/'dist/package/api/delivery/data';catalog=json.loads((data/'catalog.json').read_bytes());chunk=next(iter(catalog['chunks'].values()))
paths=['/','/prompts','/index.html','/prompts/index.html','/app.js','/data/catalog.json','/data/'+chunk,'/data/directories/bots.json','/i18n/en.json','/api/session','/api/leaderboard','/api/published','/api/me/prompts','/api/me/subscriptions','/api/collection']
with sync_playwright() as pw:
    browser=pw.chromium.launch();guest=browser.new_context();a=browser.new_context();b=browser.new_context();out=browser.new_context();p=login(a,origin,app,'Author');q=login(b,origin,app,'Reader');denied=login(out,origin,app,'Outside')
    mid=a.request.get(origin+'/api/access').json()['memberId'];rid=b.request.get(origin+'/api/access').json()['memberId']
    def blocked(c,status):
        for path in paths:
            headers={'X-Member':mid} if path=='/' and status==401 else {'X-Member':mid,'Range':'bytes=0-150'}
            r=c.request.get(origin+path,headers=headers)
            if path=='/' and status==401:
                assert r.status==200 and 'Browse Prompts' in r.text() and '<script' not in r.text();continue
            assert r.status==status,(path,r.status);assert 'no-store' in r.headers['cache-control'];assert len(r.body())<1500
        assert c.request.post(origin+'/api/prompts',headers={'X-Member':mid,'Origin':origin},data={'isPrivate':False}).status==status
    blocked(guest,401);blocked(out,403);blocked(a,403)
    roster.set([mid,rid]);p.reload();expect(p.get_by_role('heading',name='Prompt Library')).to_be_visible();q.reload();expect(q.get_by_role('heading',name='Prompt Library')).to_be_visible();blocked(out,403)
    for path in paths[:10]:
        r=a.request.get(origin+path);assert r.ok,(path,r.status);assert 'no-store' in r.headers['cache-control'],path
    assert len(a.request.get(origin+'/data/catalog.json').json()['entries'])==3259
    assert a.request.get(origin+'/data/'+chunk).body()==(data/chunk).read_bytes()
    p.goto(origin+'/prompts/?q=Linux+Terminal');p.get_by_role('link',name='Linux Terminal',exact=True).first.click();expect(p.locator('article h1')).to_have_text('Linux Terminal')
    title='Org boundary '+secrets.token_hex(5);body='Restricted fixture '+secrets.token_hex(8);key='pvt'+secrets.token_hex(16)
    ah={'Origin':origin,'X-Member':mid,'Idempotency-Key':key,'X-Publish':'public'};doc={'isPrivate':False,'type':'TEXT','title':title,'content':body};resp=a.request.post(origin+'/api/prompts',headers=ah,data=doc);assert resp.ok,resp.status;pub=resp.json()['id'];paths.extend(['/api/published/'+pub,'/prompts/'+pub]);blocked(guest,401);blocked(out,403)
    q.goto(origin+'/prompts/'+pub);expect(q.get_by_text(body,exact=True)).to_be_visible();assert b.request.get(origin+'/api/prompts/'+key,headers={'X-Member':rid}).status==404
    roster.set([mid]);blocked(b,403);q.reload();expect(q.get_by_role('heading',name='Organization access required')).to_be_visible();assert body not in q.locator('body').inner_text()
    doc['isPrivate']=True;assert a.request.patch(origin+'/api/prompts/'+key,headers={**ah,'If-Match':'1'},data=doc).ok
    roster.set([mid,rid]);assert b.request.get(origin+'/api/published/'+pub).status==404
    roster.close();blocked(a,403);browser.close();print('PASS guest/outsider/member; direct shell, scripts, raw catalog/chunk, mutation APIs, team publication, private history and live revocation')
