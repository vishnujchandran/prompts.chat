"""Optional maintainer step: normalize a downloaded public prompts.json?full_content=true.
Only enrich exact CSV title/body matches; never import remote prompt bodies, accounts or images.
"""
import csv, hashlib, json, re, sys
from pathlib import Path
here=Path(__file__).resolve().parent
source=Path(sys.argv[1]).read_bytes(); exported=json.loads(source)['prompts']
csv.field_size_limit(4*1024*1024)
with (here.parent/'prompts.csv').open(encoding='utf-8-sig',newline='') as f:
    local={(r['act'],r['prompt']):r['contributor'] for r in csv.DictReader(f)}
rows={}
for p in exported:
    pair=p['title'],p['content']
    if pair not in local or not re.fullmatch(r'[a-z0-9]{15,40}',p['id']):continue
    key=hashlib.sha256(json.dumps([pair[0],local[pair],pair[1]],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()[:24]
    def term(t):return {k:str(t[k])[:180] for k in ('id','name','slug')}
    category=term(p['category']) if p.get('category') else None
    tags=[dict(term(t),color=t.get('color') if re.fullmatch(r'#[\da-fA-F]{6}',t.get('color') or '') else '#64748b') for t in p['tags'][:50]]
    record={'publicId':p['id'],'category':category,'tags':tags,'description':(p.get('description') or '')[:500], 'votes':p['voteCount'],'date':p['createdAt'],'featured':bool(p.get('isFeatured'))}
    record['username']=p['author']['username'][:100]
    record['contributors']=[c['username'][:100] for c in p.get('contributors',[]) if isinstance(c.get('username'),str)][:30]
    if p.get('structuredFormat') in ('JSON','YAML','json','yaml'): record['structuredFormat']=p['structuredFormat'].lower()
    if re.fullmatch(r'[a-z0-9-]{1,180}',p['slug'] or ''):record['slug']=p['slug']
    rows[key]=record
(here/'metadata.json').write_text(json.dumps({'source':'https://prompts.chat/prompts.json?full_content=true','sourceSha256':hashlib.sha256(source).hexdigest(),'rows':rows},ensure_ascii=False,separators=(',',':'))+'\n');print('Matched',len(rows),'CSV prompts')
