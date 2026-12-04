"""Read-only Chromium lab audit. Example: python3 holm/tests/perf_audit.py ORIGIN out.json --runs 3 --mobile
Fresh guest contexts; route-ready means the expected heading + primary control are mounted, not the skeleton.
"""
import argparse,json,os,statistics
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROUTES={'/':'main a[href="/prompts"]','/prompts':'aside input[placeholder]','/bots':'aside input[placeholder]','/bots/teams':'main a[href="/bots/teams/new"]','/skills':'main h3,main a[href^="/prompts/"]'}
parser=argparse.ArgumentParser();parser.add_argument('origin');parser.add_argument('out',type=Path);parser.add_argument('--runs',type=int,default=3);parser.add_argument('--mobile',action='store_true');parser.add_argument('--warm',action='store_true');parser.add_argument('--routes',nargs='+',choices=list(ROUTES),default=list(ROUTES));args=parser.parse_args();u=urlsplit(args.origin);assert (u.scheme=='http' and (u.hostname or '').endswith('.holm.localhost')) or (u.scheme=='https' and args.origin==os.environ.get('PROMPTS_PERF_ORIGIN')), 'For an authorized HTTPS host, set PROMPTS_PERF_ORIGIN to its exact origin'
rows=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for _ in range(args.runs):
        for path in args.routes:
            ctx=browser.new_context(viewport={'width':390,'height':844},locale='en',color_scheme='light',reduced_motion='reduce',service_workers='block');page=ctx.new_page();cdp=ctx.new_cdp_session(page)
            if args.mobile:
                cdp.send('Network.enable');cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':80,'downloadThroughput':750000,'uploadThroughput':180000});cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
            selector=ROUTES[path];page.add_init_script('''(()=>{const selector=%s;window.labVitals={lcp:null,cls:0,longTasks:0};for(const type of ['largest-contentful-paint','layout-shift','longtask']){if(PerformanceObserver.supportedEntryTypes.includes(type))new PerformanceObserver(list=>{for(const e of list.getEntries()){if(type==='largest-contentful-paint')window.labVitals.lcp=Math.round(e.startTime);else if(type==='layout-shift'&&!e.hadRecentInput)window.labVitals.cls+=e.value;else if(type==='longtask')window.labVitals.longTasks++}}).observe({type,buffered:true});}const mark=()=>{if(window.routeReady==null && document.querySelector('main h1') && document.querySelector(selector)){window.routeReady=performance.now();observer.disconnect()}};const observer=new MutationObserver(mark);observer.observe(document,{childList:true,subtree:true});})()'''%json.dumps(selector))
            for state in (['cold','repeat'] if args.warm else ['cold']):
                r=page.goto(args.origin+path,wait_until='domcontentloaded',timeout=45000);assert r.status==200;page.locator(selector).first.wait_for(state='attached',timeout=45000);page.wait_for_load_state('networkidle');assert page.evaluate('window.routeReady!=null'),path;data=page.evaluate('''()=>{const n=performance.getEntriesByType('navigation')[0],res=performance.getEntriesByType('resource').map(e=>({path:new URL(e.name).pathname,start:Math.round(e.startTime),end:Math.round(e.responseEnd),transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize}));return {...window.labVitals,fcp:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),ready:Math.round(window.routeReady),ttfb:Math.round(n.responseStart),resources:res,js:res.filter(x=>x.path.endsWith('.js')).reduce((s,x)=>s+x.decoded,0),transfer:n.transferSize+res.reduce((s,x)=>s+x.transfer,0),requests:res.length+1}}''');rows.append({'path':path,'state':state,**data})
            ctx.close()
    browser.close()
args.out.write_text(json.dumps({'origin':args.origin,'runs':args.runs,'mobile':args.mobile,'samples':rows},indent=2));
for path,state in dict.fromkeys((r['path'],r['state']) for r in rows):
    subset=[r for r in rows if r['path']==path and r['state']==state];print(path,state,{k:statistics.median([s[k] for s in subset]) for k in ('ready','ttfb','js','transfer','requests')},flush=True)
