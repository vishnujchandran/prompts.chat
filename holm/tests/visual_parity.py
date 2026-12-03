"""Paired signed-in screenshots; fixed loopback reference, disposable Holm, synthetic identities only."""
import json,secrets,sys
from html import escape
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
from org_fixture import Roster,login

origin,app,out=sys.argv[1:];base='http://127.0.0.1:4444';out=Path(out);out.mkdir(mode=0o700,parents=True,exist_ok=False)
roster=Roster(origin,app)
selectors={'header':'header','heading':'main h1','empty':'main h3, main h2','create':'main a[href="/prompts/new"]','title':'input[name="title"]','search':'aside input[type="search"], aside input[placeholder="Search prompts..."]','footer':'footer'}
measure='''el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),size:s.fontSize,color:s.color,weight:s.fontWeight}}'''
with sync_playwright() as pw:
 b=pw.chromium.launch();metrics={};groups=[]
 for side,url in [('upstream',base),('holm',origin)]:
  ctx=b.new_context(locale='en',viewport={'width':1280,'height':800},color_scheme='light',reduced_motion='reduce',service_workers='block');ctx.set_default_navigation_timeout(90000)
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
  if side=='upstream':
   email=secrets.token_hex(7)+'@example.test';pwd=secrets.token_urlsafe(32);p=ctx.new_page();p.goto(url+'/register');p.get_by_placeholder('John Doe',exact=True).fill('Org Audit');p.get_by_placeholder('johndoe',exact=True).fill('audit_'+secrets.token_hex(5));p.locator('input[type=email]').fill(email)
   for field in p.locator('input[type=password]').all():field.fill(pwd)
   p.locator('form button[type=submit]').click();p.wait_for_url(url+'/login');p.locator('input[type=email]').fill(email);p.locator('input[type=password]').fill(pwd);p.locator('form button[type=submit]').click();p.wait_for_url(url+'/');assert ctx.request.get(url+'/api/auth/session').json()['user']['email']==email
  else:
   p=login(ctx,origin,app,'Audit');roster.approve(ctx,origin);p.reload()
  for mode,width,height in [('light',1280,800),('light',375,812),('dark',1280,800)]:
   p.set_viewport_size({'width':width,'height':height});
   if mode=='dark':p.get_by_role('button',name='Toggle theme',exact=True).click();p.wait_for_function("document.documentElement.classList.contains('dark')")
   for name,path,ready in [('home','/','Prompt Library'),('list','/prompts?q=parity-zeromatch-839','No prompts found'),('editor','/prompts/new','Create Prompt'),('collection','/collection','Your collection is empty')]:
    p.goto(url+path);expect(p.locator('main').get_by_text(ready,exact=True).first).to_be_visible(timeout=20000);p.evaluate('document.fonts.ready');p.add_style_tag(content='nextjs-portal{display:none!important}');
    lab=f'{name}-{width}-{mode}';m={}
    for k,selector in selectors.items():
     loc=p.locator(selector).filter(visible=True).first
     if loc.count():m[k]=loc.evaluate(measure)
    m['overflow']=p.evaluate('document.documentElement.scrollWidth-innerWidth');m['primary']=p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--primary')");metrics[side,lab]=m
    p.screenshot(path=out/f'{lab}-{side}.png',mask=[p.locator('header img[data-slot="avatar-image"]')]);
    if side=='upstream':groups.append(lab)
  ctx.close()
 b.close();roster.close()
(out/'metrics.json').write_text(json.dumps({lab:{s:metrics[s,lab] for s in ('upstream','holm')} for lab in groups},indent=2))
(out/'compare.html').write_text('<meta charset="utf-8"><title>Signed-in self-host comparison</title><style>body{font:16px system-ui}section{display:flex;gap:8px}figure{margin:0;width:49%}img{width:100%}</style>'+''.join(f'<h2>{escape(lab)}</h2><section>'+''.join(f'<figure><figcaption>{side}</figcaption><img src="{lab}-{side}.png"></figure>' for side in ('upstream','holm'))+'</section>' for lab in groups))
for lab in groups:
 a,z=metrics['upstream',lab],metrics['holm',lab];print(lab, {k:(a.get(k),z.get(k)) for k in ['primary','overflow'] if a.get(k)!=z.get(k)}, 'vertical offsets',{k:z[k]['y']-a[k]['y'] for k in ['heading','title','search','empty'] if k in a and k in z})
