"""Import public directory summaries. No install URLs, secrets, emails, avatar URLs or bot instructions.
Input files: /api/bots?limit=500 (newest + oldest), /api/bots/teams?perPage=100,
/api/leaderboard?period={all,month,week}, plus the public prompt export used by import_metadata.py.
Builds are offline; run explicitly with a reviewed input directory and prompt export.
"""
import hashlib, json, re, sys
from pathlib import Path
here=Path(__file__).resolve().parent
base, export=map(Path,sys.argv[1:]); load=lambda p:json.loads(p.read_bytes())
def label(v,n=160):return str(v or '')[:n]
def slug(s):
    if not re.fullmatch('[a-zA-Z0-9_-]{1,220}',s):raise ValueError('Unsafe route segment')
    return s
bots={}; teams=[]; ranks={}; target=here/'directories';target.mkdir(exist_ok=True)
def write(name,rows): (target/name).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
for name in ['bots','oldbots']:
    batch=load(base/(name+'.json'))
    for b in batch['bots']:
        key=slug(b['id']);bots[key]={'id':key,'slug':slug(b['slug'] or key),'title':label(b['name']),'description':label(b.get('description'),1200),'platforms':[label(x,40) for x in b['platforms'][:12]],'computerRequirements':[label(x,40) for x in b['computerRequirements'][:8]],'icon':b.get('icon'),'color':b.get('color'),'author':label(b.get('author'))}
if len(bots)<batch['total']:raise ValueError('Missing public bots: fetch both ends of the catalog again')
for g in load(base/'teams.json')['teams']:
    if g.get('isUnlisted'): continue
    teams.append({'slug':slug(g['slug']),'title':label(g['title']),'description':label(g.get('description'),1200),'author':label(g.get('author')),'isFeatured':bool(g['isFeatured']),'members':[{'id':slug(m['id']),'name':label(m['name']),'role':label(m.get('role'))} for m in g['members']]})
for period in ['all','month','week']:
    r=load(base/(period+'.json'));assert r['period']==period
    ranks[period]={'period':period,'leaderboard':[{'id':label(p['username']),'username':label(p['username']),'name':label(p['name']),'avatar':None,'totalUpvotes':int(p['totalUpvotes']),'promptCount':int(p['promptCount'])} for p in r['leaderboard']]}
metadata=load(here/'metadata.json');assert hashlib.sha256(export.read_bytes()).hexdigest()==metadata['sourceSha256'];kinds={p['id']:p['type'] for p in load(export)['prompts'] if p['type'] in ('SKILL','TASTE')}
write('bots.json',list(bots.values()));write('teams.json',teams);write('leaderboard.json',ranks);write('kinds.json',{k:kinds[r['publicId']] for k,r in metadata['rows'].items() if r['publicId'] in kinds});print(len(bots),'bots,',len(teams),'teams')
