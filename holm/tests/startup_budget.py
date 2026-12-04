"""Fast production-bundle regression gate; use HOLM_BUNDLE_REPORT at build time."""
import hashlib,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'dist/package';outputs=json.load(open(sys.argv[1]))['outputs'];seen=set()
def visit(k):
    if k in seen:return
    seen.add(k)
    for dep in outputs[k]['imports']:
        if dep['kind']=='import-statement' and not dep.get('external'):visit(dep['path'])
visit(next(k for k,v in outputs.items() if v.get('entryPoint')=='ui/main.tsx'))
validation=sum(v['bytesInOutput'] for k in seen for src,v in outputs[k]['inputs'].items() if '/zod/' in src)
size=sum(outputs[k]['bytes'] for k in seen);assert validation==0,validation
assert size<=750_000 and len(seen)<=16,(size,len(seen))
assets=root/'web/assets';files=list(assets.glob('*.json'));assert files and any(f.name.startswith('locale-en-') for f in files)
for f in files:
    assert f.stem.endswith(hashlib.sha256(f.read_bytes()).hexdigest()[:20]),f
    if f.name.startswith('vocabulary-'):
        obj=json.loads(f.read_bytes());assert set(obj)=={'categories','tags'}
        for rows,keys in [(obj['categories'],{'name','slug','id','parentId'}),(obj['tags'],{'name','slug','id','color'})]:assert all(set(row)<=keys for row in rows)
    else:assert f.name.startswith('locale-'),f
assert len(list(assets.glob('vocabulary-*.json')))==1
print(f'PASS eager listing JS: {size:,} bytes / {len(seen)} modules / no Zod; public JSON allowlist and fingerprints verified')
