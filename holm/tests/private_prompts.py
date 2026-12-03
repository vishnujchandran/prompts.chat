"""Real local Holm node only. Synthetic ordinary members; no production credentials."""
import os,re,secrets,sys
from pathlib import Path
from urllib.parse import urlsplit,quote
from org_fixture import approve_dev
from playwright.sync_api import sync_playwright,expect
origin,app=sys.argv[1:];u=urlsplit(origin)
assert u.scheme=='http' and u.hostname.endswith('.holm.localhost') and not(u.username or u.password or u.path or u.query or u.fragment)
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    def new_member(label):
        c=browser.new_context(viewport={'width':1280,'height':800});p=c.new_page();p.goto(origin+'/auth/dev/login?redirect=/&app='+quote(app));p.locator('[name=first_name]').fill('Audit');p.locator('[name=last_name]').fill(label);p.locator('[name=email]').fill(secrets.token_hex(7)+'@example.test');p.locator('button[type=submit]').click();p.wait_for_url(origin+'/');approve_dev(c,p,origin,app);expect(p.get_by_role('heading',name='Prompt Library')).to_be_visible();return c,p,{'X-Member':c.request.get(origin+'/api/session').json()['member']['id'],'Origin':origin}
    a,p,ah=new_member('Author');b,q,bh=new_member('Other');guest=browser.new_context();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    if(os.getenv('PROMPTS_VIEWPORT')): p.set_viewport_size({'width':int(os.environ['PROMPTS_VIEWPORT']),'height':812})
    title='Private field note '+secrets.token_hex(3);body='Describe the garden for ${Reader:a visitor}.';updated=body+' Include a fountain.'
    def shot(label):
        if directory:=os.getenv('PROMPTS_QA'):
            Path(directory).mkdir(parents=True,exist_ok=True);p.screenshot(path=Path(directory)/(label+'.png'),mask=[p.locator('header img')]);
    p.get_by_role('button',name=re.compile('Create',re.I)).click();p.locator('[role=menuitem][href="/prompts/new"]').click();expect(p.get_by_role('heading',name='Create Prompt')).to_be_visible();expect(p.get_by_role('switch',name='Private')).to_be_checked();expect(p.get_by_role('switch',name='Private')).to_be_enabled();p.locator('button[type=submit]').click();expect(p.locator('[name=title]')).to_be_focused();p.locator('[name=title]').fill(title);p.locator('textarea[name=description]').fill('Synthetic member test');p.locator('[name=content]').fill(body);shot('private-create');p.locator('button[type=submit]').click();p.wait_for_url(re.compile('/prompts/pvt[a-f0-9]{32}$'),timeout=15000);detail=p.url;api=detail.replace('/prompts/','/api/prompts/');expect(p.get_by_role('heading',name=title)).to_be_visible();p.reload();expect(p.get_by_role('heading',name=title)).to_be_visible()
    # Open simultaneous edits; the first one must not be overwritten by the stale tab.
    stale=a.new_page();stale.goto(detail+'/edit');expect(stale.locator('[name=content]')).to_have_value(body);p.get_by_role('link',name='Edit Prompt').click();expect(p.locator('textarea[name=description]')).to_have_value('Synthetic member test');p.locator('[name=content]').fill(updated);p.locator('button[type=submit]').click();p.wait_for_url(detail);p.reload();p.get_by_role('tab',name=re.compile('Versions')).click();p.get_by_text('v1 · Initial version',exact=True).click();p.get_by_text('v2 · Content updated',exact=True).click();expect(p.locator('details pre').nth(0)).to_have_text(updated);expect(p.locator('details pre').nth(1)).to_have_text(body);shot('private-versions');stale.locator('[name=content]').fill('Different stale edit');stale.locator('button[type=submit]').click();expect(stale.get_by_text('This prompt changed in another tab.',exact=False)).to_be_visible();assert a.request.get(api,headers=ah).json()['content']==updated
    data={'isPrivate':True,'title':'Unauthorized replacement','content':'no','type':'TEXT'}
    for ctx,head,code in [(b,bh,404),(guest,{},401)]:
        for suffix in ['', '/versions']:
            result=ctx.request.get(api+suffix,headers=head);assert result.status==code and title not in result.text() and body not in result.text()
        assert ctx.request.patch(api,headers={**head,'If-Match':'2','Origin':origin},data=data).status==code
    assert a.request.patch(api,headers={**ah,'Origin':'https://unrelated.invalid','If-Match':'2'},data=data).status==403
    assert a.request.patch(api,headers={**ah,'If-Match':'2'},data={**data,'isPrivate':False}).status==400
    assert a.request.patch(api,headers={**ah,'If-Match':'2'},data={**data,'content':'x'*70000}).status==413
    p.goto(origin+'/me/prompts');expect(p.get_by_role('link',name=title)).to_be_visible();q.goto(origin+'/me/prompts');expect(q.get_by_text('No prompts yet.')).to_be_visible();assert title not in b.request.get(origin+'/api/me/prompts',headers=bh).text();assert title not in guest.request.get(origin+'/data/catalog.json').text();assert not errors,errors
    key='pvt'+secrets.token_hex(16);headers={**ah,'Idempotency-Key':key};url=origin+'/api/prompts';obj={**data,'title':'Repeat-safe creation'}
    for _ in range(2):assert a.request.post(url,headers=headers,data=obj).json()['id']==key
    assert a.request.post(url,headers=headers,data={**obj,'title':'Different payload'}).status==409
    assert len(a.request.get(url+'/'+key+'/versions',headers=ah).json()['versions'])==1
    print('PASS: real create form, validation, private save/reload, edit, v1/v2 content, stale conflict, owner list, guest/member read and write denial');browser.close()
