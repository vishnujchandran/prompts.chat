"""Paired guest renders. Reads an existing test team on the pinned loopback self-host;
replays only its visible roles/edges into an ephemeral Holm DS fixture. No real user data.
Usage: python team_reference.py <reference-test-slug> <new-output-dir>
"""
import json,subprocess,sys,uuid
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright,expect
here=Path(__file__).resolve().parent
ref='http://127.0.0.1:4444';slug=sys.argv[1];out=Path(sys.argv[2]);out.mkdir(exist_ok=False,parents=True)
fixture=subprocess.Popen(['node',str(here/'bot-fixture.mjs')],stdout=subprocess.PIPE,text=True)
try:
    holm=fixture.stdout.readline().strip();assert holm.startswith('http://127.0.0.1:');metrics={}
    with sync_playwright() as pw:
        source=pw.request.new_context(base_url=ref);r=source.get('/api/bots/teams/'+quote(slug,safe=''));assert r.ok
        team=r.json();assert len(team['members'])>=2 and team['handoffs'],'Use a reference team with publicly visible handoffs'
        local=pw.request.new_context(base_url=holm,extra_http_headers={'Cookie':'fixture=alice','Origin':holm,'X-Member':'alice'})
        members=[];ids={}
        for m in team['members']:
            r=local.post('/api/bots',headers={'Idempotency-Key':str(uuid.uuid4())},data={'title':m['name'],'type':'BOT','isPrivate':False,'description':'','tagIds':[],'botPlatforms':m['platforms'],'computerRequirements':m['computerRequirements'],'content':'Visual comparison fixture','botConfig':{'routines':[],'skills':[],'connectors':[]}});assert r.ok;ids[m['id']]=r.json()['id'];members.append({'botId':ids[m['id']],'role':m['role'],'description':m['description']})
        r=local.post('/api/bots/teams',headers={'Idempotency-Key':str(uuid.uuid4())},data={'title':team['title'],'description':team['description'],'members':members,'links':[{'fromBotId':ids[e['from']],'toBotId':ids[e['to']],'label':e['label']} for e in team['handoffs']]});assert r.ok;local_slug=r.json()['slug']
        browser=pw.chromium.launch()
        for width in (390,1280):
            for side,origin,team_slug in [('upstream',ref,slug),('holm',holm,local_slug)]:
                c=browser.new_context(viewport={'width':width,'height':850},locale='en',color_scheme='light',reduced_motion='reduce',service_workers='block');c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort());p=c.new_page();p.set_default_navigation_timeout(90000)
                for route,key in [('/bots/teams?q='+quote(team['title']),'teams'),('/bots/teams/'+team_slug,'detail'),('/bots?q='+quote(team['members'][0]['name']),'bots'),('/skills','skills'),('/prompts?q=parity-no-match-814','prompts')]:
                    p.goto(origin+route,wait_until='domcontentloaded');expect(p.locator('main h1').first).to_be_visible(timeout=30000)
                    if key in ('teams','detail'):expect(p.get_by_role('group',name='Bot teams and their handoffs')).to_be_visible(timeout=20000)
                    p.evaluate('document.fonts.ready');p.add_style_tag(content='nextjs-portal{display:none!important}');p.screenshot(path=out/f'{key}-{width}-{side}.png');measure={}
                    for label,sel in [('heading','main h1'),('graph','svg[role="group"]'),('members','#team-members'),('handoffs','#team-handoffs'),('filters','main aside')]:
                        loc=p.locator(sel).filter(visible=True).first
                        if loc.count():measure[label]=[round(v) for v in loc.bounding_box().values()]
                    metrics.setdefault(f'{key}-{width}',{})[side]=measure;(out/'metrics.json').write_text(json.dumps(metrics,indent=2));print(key,width,side,measure,flush=True)
                c.close()
        browser.close()
finally:fixture.terminate();fixture.wait()
