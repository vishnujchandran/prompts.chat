"""Signed-out public hero vs pinned upstream. No external auth/provider actions."""
import json,os,sys
from pathlib import Path
from urllib.parse import parse_qs,urlsplit
from playwright.sync_api import sync_playwright,expect
ref='http://127.0.0.1:4444';origin=sys.argv[1];u=urlsplit(origin)
assert u.scheme=='http' and u.hostname.endswith('.holm.localhost') and not(u.path or u.query or u.fragment or u.username or u.password)
with sync_playwright() as w:
    b=w.chromium.launch()
    for width,height in ((375,812),(1280,800),(1920,995)):
        measured=[]
        for side,url in [('upstream',ref),('holm',origin)]:
            c=b.new_context(viewport={'width':width,'height':height},color_scheme='light',reduced_motion='reduce');p=c.new_page();requests=[]
            c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort());p.on('request',lambda r:requests.append(urlsplit(r.url).path));r=p.goto(url+'/');assert r.status==200
            h=p.get_by_role('heading',name='Prompt Library',exact=True);expect(h).to_be_visible();btn=p.get_by_role('link',name='Browse Prompts',exact=True);expect(btn).to_be_visible();p.evaluate('document.fonts.ready');
            measured.append([x.evaluate('(e)=>{let r=e.getBoundingClientRect(),s=getComputedStyle(e);return [Math.round(r.x),Math.round(r.y),s.fontSize,s.color]}') for x in [h,btn]])
            if dest:=os.getenv('PROMPTS_QA'):
                Path(dest).mkdir(mode=0o700,parents=True,exist_ok=True);p.add_style_tag(content='nextjs-portal{display:none!important}');p.screenshot(path=Path(dest)/f'{side}-{width}.png')
            if side=='holm':
                header,hero,copy,footer=[p.locator(s).bounding_box() for s in ('header','main section','main section .container','footer')]
                assert abs(hero['y']-(header['y']+header['height']))<=1
                assert abs(hero['y']+hero['height']-footer['y'])<=1 and abs(footer['y']+footer['height']-height)<=1
                assert abs(copy['y']+copy['height']/2-hero['y']-hero['height']/2)<=1
                assert p.locator('main img').first.is_visible()==(width>=768)
                avatar=p.get_by_role('button',name='Holm account');expect(avatar).to_be_visible();expect(p.get_by_role('link',name='Sign in',exact=True)).not_to_be_visible();expect(p.locator('main').get_by_role('link',name='Sign in')).to_have_count(0)
                avatar.focus();p.keyboard.press('Enter');signin=p.get_by_role('link',name='Sign in',exact=True);expect(signin).to_be_visible();expect(signin).to_have_attribute('href','/login')
                trigger=avatar.bounding_box();panel=signin.locator('..').bounding_box();assert abs(panel['x']+panel['width']-trigger['x']-trigger['width'])<=1 and 0<=panel['y']-(trigger['y']+trigger['height'])<=12,(trigger,panel)
                p.keyboard.press('Escape');expect(signin).not_to_be_visible();expect(avatar).to_be_focused()
                avatar.click();expect(signin).to_be_visible();h.click();expect(signin).not_to_be_visible()
                assert p.locator('script,iframe').count()==0 and all(not s.startswith(('/api/','/data/','/i18n/')) for s in requests);assert not p.evaluate('document.documentElement.scrollWidth>innerWidth');btn.click();p.wait_for_url('**/prompts');expect(p.locator('h1')).to_have_text('Prompts')
                for path in ['/prompts','/index.html','/app.js','/data/catalog.json','/api/published']:
                    assert c.request.get(origin+path).status==200,path
                assert c.request.get(origin+'/api/collection').status==401
            c.close()
        # The vertical position changes deliberately: this signed-out hero has no catalog below it.
        print(width, 'upstream vs Holm (heading, browse link):',json.dumps(measured))
        for upstream,holm in zip(*measured): assert upstream[0]==holm[0] and upstream[2:]==holm[2:]
    b.close()
