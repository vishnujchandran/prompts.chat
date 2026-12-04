"""Built listing pages using local DS/auth fixtures; never opens external viewers."""
import secrets,subprocess,uuid
from pathlib import Path
from urllib.parse import parse_qs,urlsplit
from playwright.sync_api import sync_playwright,expect

here=Path(__file__).resolve().parent
fixture=subprocess.Popen(['node',str(here/'bot-fixture.mjs')],stdout=subprocess.PIPE,text=True)
try:
    origin=fixture.stdout.readline().strip();assert urlsplit(origin).hostname=='127.0.0.1'
    with sync_playwright() as pw:
        b=pw.chromium.launch();a=pw.request.new_context(base_url=origin,extra_http_headers={'Cookie':'fixture=alice','X-Member':'alice','Origin':origin});title='Catalog QA '+secrets.token_hex(4)
        for i,platform in enumerate(['GROK_BOT','OPENCLAW']):
            res=a.post('/api/bots',headers={'Idempotency-Key':str(uuid.uuid4())},data={'title':title+' '+str(i),'type':'BOT','description':'Local test','content':'QA instructions','tagIds':[],'isPrivate':False,'botPlatforms':[platform],'computerRequirements':[],'botConfig':{'routines':[],'skills':[],'connectors':[]}});assert res.ok
        c=b.new_context(viewport={'width':1280,'height':850});p=c.new_page();p.goto(origin+'/bots');p.get_by_placeholder('Search bots...').filter(visible=True).fill(title);p.wait_for_url('**/bots?q=*');expect(p.get_by_role('link',name=title+' 0',exact=True)).to_be_visible();expect(p.get_by_role('link',name=title+' 1',exact=True)).to_be_visible()
        filters=p.locator('aside');filters.get_by_role('combobox').filter(visible=True).first.click();p.get_by_role('option',name='OpenClaw',exact=True).click();expect(p).to_have_url(__import__('re').compile('platform=openclaw'));expect(p.get_by_role('link',name=title+' 0',exact=True)).to_have_count(0);p.reload();expect(p.get_by_role('link',name=title+' 1',exact=True)).to_be_visible()
        p.goto(origin+'/skills');expect(p.get_by_role('heading',name='Agent Skills')).to_be_visible();expect(p.get_by_role('button',name='Create Skill',exact=False)).to_be_disabled()
        raw=c.request.get(origin+'/data/catalog.json').json();count=sum(e.get('kind')=='SKILL' for e in raw['entries']);links=p.locator('main a[href^="/prompts/"]')
        if count>24:
            expect(links.first).to_be_visible();initial=links.count();p.evaluate('window.scrollTo(0,document.body.scrollHeight)');p.wait_for_function('(n)=>document.querySelectorAll(\'main a[href^="/prompts/"]\').length>n',arg=initial);p.goto(origin+'/skills?q=nothing-matches-835')
        expect(p.get_by_text('No prompts found',exact=True)).to_be_visible()
        p.goto(origin+'/prompts');p.get_by_role('button',name='Edit public dataset query').click();editor=p.get_by_role('textbox',name='Hugging Face dataset SQL');editor.fill('SELECT 7');p.evaluate('window.open=(...args)=>{window.captured=args;return null}');p.get_by_role('button',name='Run Query on HF').click();url,target,features=p.evaluate('window.captured');u=urlsplit(url);assert u.hostname=='huggingface.co' and parse_qs(u.query)['sql']==['SELECT 7'] and 'noopener' in features
        b.close();print('PASS bot search/platform + reload, skill empty/optional pagination, dataset query handoff (no external request)')
finally:fixture.terminate();fixture.wait()
