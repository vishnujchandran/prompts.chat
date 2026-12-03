"""Read-only page probes on an isolated adapter. Not a functionality/parity score.
Uses real packaged IDs when present, never guesses real members' private object IDs.
Dynamic routes that require missing fixtures are recorded, not invented or silently skipped.
"""
import json, re, sys
from pathlib import Path
from urllib.parse import urlsplit, quote
from playwright.sync_api import sync_playwright

origin, output=sys.argv[1:];u=urlsplit(origin)
assert u.scheme=='http' and u.hostname.endswith('.holm.localhost') and not(u.path or u.query or u.fragment or u.username or u.password)
here=Path(__file__).resolve().parents[1];data=here/'dist/package/api/delivery/data'
catalog=json.loads((data/'catalog.json').read_bytes()); prompt=next(p for p in catalog['entries'] if p['title']=='Linux Terminal')
bot=json.loads((data/'directories/bots.json').read_bytes())[0];team=json.loads((data/'directories/teams.json').read_bytes())[0]
samples={'/prompts/[id]':'/prompts/'+(prompt.get('publicId') or prompt['id'])+'_'+prompt['slug'],
         '/[username]':'/@'+quote(prompt.get('username') or prompt['author']),'/categories/[slug]':'/categories/coding',
         '/tags/[slug]':'/tags/'+next(p['tags'][0]['slug'] for p in catalog['entries'] if p.get('tags')),
         '/bots/[slug]':'/bots/'+bot['id']+'_'+bot['slug'],'/bots/teams/[slug]':'/bots/teams/'+team['slug'],
         '/book/[slug]':'/book/00a-preface','/kids/level/[slug]':'/kids/level/1-2-first-words'}
rows=re.findall(r'^\| `(/[^`]*?)` \| ([^|]+?) \|',(here/'PARITY.md').read_text(),re.M)
result=[]
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context();c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort());p=c.new_page()
    for pattern,status in rows:
        entry={'pattern':pattern,'ledger':status}; result.append(entry)
        path=samples.get(pattern,pattern)
        if '[' in path:
            entry['probe']='not run: requires owned instance fixture';continue
        try:
            res=p.goto(origin+path,wait_until='domcontentloaded',timeout=20000)
            entry.update(http=res.status,landing=urlsplit(p.url).path)
            if entry['landing'].startswith('/auth/'):
                entry['probe']='hosted auth handoff (no provider action)';continue
            h=p.locator('main h1').first
            h.wait_for(timeout=6000);title=h.inner_text();entry['heading']=title[:100];entry['probe']='fallback' if p.get_by_text('This page is missing or not yet available on this Holm instance.',exact=True).count() or title in ['Not found','Not Found'] else 'rendered (guest)'
        except Exception as e:entry['probe']='inspection incomplete: '+type(e).__name__
    b.close()
Path(output).write_text(json.dumps(result,indent=2)+'\n');from collections import Counter
print('Guest page probes:',dict(Counter(r['probe'] for r in result)))
