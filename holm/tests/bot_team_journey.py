"""Upstream bot/team forms against the built Holm app. Default: local DS/auth
fixture; pass a disposable Holm dev origin and app ID for an actual-node run."""
import os,re,secrets,subprocess,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from org_fixture import login
here=Path(__file__).resolve().parent

def check(origin,app=None):
    suffix=secrets.token_hex(3)
    with sync_playwright() as pw:
        b=pw.chromium.launch(); a=b.new_context(); other=b.new_context(); guest=b.new_context()
        for ctx,name in [(a,'alice'),(other,'bob')]:
            if app:login(ctx,origin,app,name).close()
            else:ctx.add_cookies([{'name':'fixture','value':name,'url':origin}])
        p=a.new_page();p.set_default_timeout(8000);p.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True));p.on('console',lambda msg:print('console',msg.text[:130],flush=True) if msg.type=='error' else None)
        member=lambda ctx:ctx.request.get(origin+'/api/session').json()['member']['id']
        ah={'Origin':origin,'X-Member':member(a)};bh={'Origin':origin,'X-Member':member(other)}
        def bot(title,private=False):
            p.goto(origin+'/bots');p.get_by_role('link',name='New bot').click();p.get_by_placeholder('e.g. Daily Standup Reporter').fill(title);p.get_by_role('checkbox').first.check();p.get_by_placeholder('You are a helpful assistant that…').fill('Write a short test note.');
            if private:p.get_by_role('switch').first.click()
            p.locator('button[type=submit]').click();p.wait_for_url(re.compile('/bots/(bot|hid)[0-9a-f]{32}_'));expect(p.get_by_role('heading',name=title,exact=True)).to_be_visible();p.reload();expect(p.get_by_text('Write a short test note.',exact=True)).to_be_visible();return p.url.rsplit('/',1)[1].split('_')[0]
        first='Research '+suffix;last='Review '+suffix;one=bot(first);two=bot(last);private=bot('Private '+suffix,True)
        for ctx in (guest,other):
            assert ctx.request.get(origin+'/api/bots/'+private).status==404
            assert private not in ctx.request.get(origin+'/api/bots?mine=1').text()
        bot_api=origin+'/api/bots/'+one;public_doc=guest.request.get(bot_api).json();assert not public_doc['canEdit'];assert other.request.patch(bot_api,data=public_doc['input'],headers={**bh,'If-Match':'1'}).status==403
        p.goto(origin+'/bots/'+one+'/edit');p.get_by_placeholder('You are a helpful assistant that…').fill('Updated instructions.');p.locator('button[type=submit]').click();p.wait_for_url(re.compile('/bots/bot[a-f0-9]{32}_'));p.reload();expect(p.get_by_text('Updated instructions.',exact=True)).to_be_visible()
        assert a.request.patch(bot_api,data=public_doc['input'],headers={**ah,'If-Match':'1'}).status==409
        p.goto(origin+'/bots/teams');p.get_by_role('link',name='Create team').click();title='Editorial '+suffix;p.get_by_placeholder('e.g. Research & Publish').fill(title)
        for name in (first,last):
            picker=p.get_by_placeholder('Search bots to add...');picker.fill(name);expect(p.get_by_role('option',name=name)).to_be_visible();picker.press('Enter');expect(p.get_by_label('Role of '+name,exact=True)).to_be_visible()
        for name,role in [(first,'Researcher'),(last,'Reviewer')]:p.get_by_label('Role of '+name,exact=True).fill(role)
        p.get_by_role('button',name='Add handoff').click();p.get_by_placeholder('What is handed off, e.g. Research brief').fill('First draft');p.locator('button[type=submit]').click();p.wait_for_url(re.compile('/bots/teams/editorial-'));team=p.url;api=team.replace('/bots/teams/','/api/bots/teams/');p.reload();expect(p.get_by_role('heading',name=title,exact=True)).to_be_visible();expect(p.locator('section[aria-labelledby="team-handoffs"] li')).to_contain_text('First draft')
        reader=other.new_page();reader.goto(team);expect(reader.get_by_role('heading',name=title,exact=True)).to_be_visible();expect(reader.get_by_role('link',name='Edit team')).to_have_count(0);visitor=guest.new_page();visitor.goto(team);expect(visitor.locator('section[aria-labelledby="team-handoffs"] li')).to_contain_text('First draft')
        graph=visitor.get_by_role('group',name='Bot teams and their handoffs');expect(graph).to_be_visible();node=graph.get_by_role('button',name='Show details of '+first,exact=True);node.focus();node.press('Enter');dialog=visitor.get_by_role('dialog');expect(dialog.get_by_text('Researcher',exact=True)).to_be_visible();dialog.get_by_role('link',name='Open bot page').click();expect(visitor.get_by_role('heading',name=first,exact=True)).to_be_visible()
        for width in (390,1280):
            visitor.set_viewport_size({'width':width,'height':850});visitor.goto(origin+'/bots/teams');expect(visitor.get_by_role('group',name='Bot teams and their handoffs')).to_be_visible();expect(visitor.get_by_role('button',name='Show details of '+title,exact=True)).to_be_attached();assert not visitor.evaluate('document.documentElement.scrollWidth>innerWidth');
            if dest:=os.getenv('PROMPTS_QA'): visitor.screenshot(path=Path(dest)/f'teams-{width}.png')
            visitor.get_by_role('button',name='Show details of '+title,exact=True).press('Enter');visitor.get_by_role('link',name='Open team',exact=True).click();expect(visitor).to_have_url(team);expect(visitor.get_by_role('group',name='Bot teams and their handoffs')).to_be_visible();expect(visitor.locator('section[aria-labelledby="team-handoffs"] a')).to_have_count(2);assert not visitor.evaluate('document.documentElement.scrollWidth>innerWidth');
            if dest:=os.getenv('PROMPTS_QA'):visitor.screenshot(path=Path(dest)/f'detail-{width}.png')
        doc=a.request.get(api).json();body=doc['input'];assert [m['role'] for m in body['members']]==['Researcher','Reviewer'];assert body['links']==[{'fromBotId':one,'toBotId':two,'label':'First draft'}];assert other.request.put(api,data=body,headers={**bh,'If-Match':'1'}).status==403 and guest.request.put(api,data=body).status==401
        assert a.request.put(api,data=body,headers={**ah,'Origin':'https://wrong.invalid','If-Match':'1'}).status==403
        assert a.request.put(api,data={**body,'links':[{'fromBotId':one,'toBotId':one,'label':'bad'}]},headers={**ah,'If-Match':'1'}).status==400
        assert a.request.put(api,data={**body,'members':[{'botId':one},{'botId':private}],'links':[]},headers={**ah,'If-Match':'1'}).status==400
        p.get_by_role('link',name='Edit team').click();p.get_by_placeholder('What is handed off, e.g. Research brief').fill('Edited handoff');p.locator('button[type=submit]').click();p.wait_for_url(team);p.reload();expect(p.locator('section[aria-labelledby="team-handoffs"] li')).to_contain_text('Edited handoff');assert a.request.put(api,data=body,headers={**ah,'If-Match':'1'}).status==409
        if dest:=os.getenv('PROMPTS_QA'):p.screenshot(path=Path(dest)/'team-roundtrip.png')
        b.close();print('PASS bot creation/reload, private bot isolation, team roles and directed handoff, guest/member read, owner edit/reload, stale/foreign/invalid writes denied')

if len(sys.argv)==3:
    origin,app=sys.argv[1:];assert urlsplit(origin).scheme=='http' and urlsplit(origin).hostname.endswith('.holm.localhost');check(origin,app)
else:
    proc=subprocess.Popen(['node',str(here/'bot-fixture.mjs')],stdout=subprocess.PIPE,text=True)
    try:check(proc.stdout.readline().strip())
    finally:proc.terminate();proc.wait()
