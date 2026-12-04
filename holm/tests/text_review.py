"""TEXT proposal journey using two separate members and a guest. Pass a disposable
Holm dev origin + app id for real DS; no arguments runs the built handler fixture."""
import os,re,secrets,subprocess,sys,uuid
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from org_fixture import login
here=Path(__file__).resolve().parent

def run(origin,app=None):
 with sync_playwright() as w:
  browser=w.chromium.launch();a,b,g=[browser.new_context() for _ in range(3)]
  for ctx,name in [(a,'alice'),(b,'bob')]:
   if app:login(ctx,origin,app,name).close()
   else:ctx.add_cookies([{'name':'fixture','value':name,'url':origin}])
  p=a.new_page();q=b.new_page();p.set_default_timeout(8000);q.set_default_timeout(8000);errors=[]
  for tab in (p,q):tab.on('pageerror',lambda e:errors.append(str(e)))
  mid=a.request.get(origin+'/api/session').json()['member']['id'];key='pvt'+secrets.token_hex(16);title='Review QA '+secrets.token_hex(4);body='Write three release notes.';updated='Write two release notes.';reason='Keep the update short.'
  headers={'Origin':origin,'X-Member':mid,'X-Publish':'web'};data={'title':title,'type':'TEXT','content':body,'isPrivate':False}
  r=a.request.post(origin+'/api/prompts',headers={**headers,'Idempotency-Key':key},data=data);assert r.ok,r.status;pub=r.json()['id'];detail=origin+'/prompts/'+pub;api=origin+'/api/prompts/'+pub+'/changes'
  def propose(content,note):
   q.goto(detail);q.get_by_role('link',name='Propose Changes').click();q.locator('#proposedContent').fill(content);q.locator('#reason').fill(note);q.get_by_role('tab',name=re.compile('Preview',re.I)).click();expect(q.get_by_role('tabpanel')).to_contain_text('release');q.get_by_role('button',name='Submit Change Request').click();q.wait_for_url(re.compile('/changes/cr[a-f0-9]{32}$'));expect(q.get_by_text('Pending',exact=True)).to_be_visible();return q.url
  change=propose(updated,reason);id=change.rsplit('/',1)[1];assert g.request.get(origin+'/api/published/'+pub).json()['content']==body
  p.goto(detail);p.get_by_role('link').filter(has_text=reason).click();expect(p).to_have_url(change);expect(p.locator('#reviewNote')).to_be_visible();p.locator('#reviewNote').fill('Accepted for clarity.');p.get_by_role('button',name='Approve',exact=True).click();expect(p.get_by_text('Approved',exact=True)).to_be_visible();assert g.request.get(origin+'/api/published/'+pub).json()['content']==updated
  assert a.request.patch(api+'/'+id,headers=headers,data={'status':'APPROVED'}).ok
  versions=a.request.get(origin+'/api/prompts/'+key+'/versions',headers=headers).json()['versions'];assert len(versions)==2 and versions[0]['content']==updated
  if out:=os.getenv('PROMPTS_QA'):p.screenshot(path=Path(out)/'approved.png')
  change2=propose('Write six release notes.','Add details');p.goto(change2);p.get_by_role('button',name='Reject',exact=True).click();expect(p.get_by_text('Rejected',exact=True)).to_be_visible();assert g.request.get(origin+'/api/published/'+pub).json()['content']==updated
  change3=propose('Write clearer release notes.','Revise style');stale=change3.rsplit('/',1)[1];memberApi=origin+'/api/prompts/'+key
  assert a.request.patch(memberApi,headers={**headers,'If-Match':'2'},data={**data,'content':'Newer owner edit'}).ok
  assert a.request.patch(api+'/'+stale,headers=headers,data={'status':'APPROVED'}).status==409
  assert g.request.get(origin+'/api/published/'+pub).json()['content']=='Newer owner edit'
  assert a.request.patch(memberApi,headers={**headers,'If-Match':'3'},data={**data,'isPrivate':True}).ok
  for ctx in (a,b,g):
   for path in [api,api+'/'+id,api+'/'+stale]:
    res=ctx.request.get(path);assert res.status==404 and updated not in res.text() and 'no-store' in res.headers['cache-control']
  q.goto(change);expect(q.get_by_role('heading',name='Prompt or change request not found.')).to_be_visible();assert not errors,errors
  browser.close();print('PASS propose, preview diff, owner discover/approve/reject, single version after retry, stale edit denied, withdrawn review URLs hidden')

if len(sys.argv)==3:
 origin,app=sys.argv[1:];assert urlsplit(origin).scheme=='http' and urlsplit(origin).hostname.endswith('.holm.localhost');run(origin,app)
else:
 proc=subprocess.Popen(['node',str(here/'bot-fixture.mjs')],stdout=subprocess.PIPE,text=True)
 try:run(proc.stdout.readline().strip())
 finally:proc.terminate();proc.wait()
