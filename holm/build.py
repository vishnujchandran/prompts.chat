"""Build the public catalog and upstream guest UI for Holm."""
import csv
import hashlib
import json
import re
import subprocess
import shutil
import tempfile
from html import escape
from pathlib import Path
from string import Template

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
MARKER = '.generated-prompts-catalog'


def encoded(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode('utf-8')


def confine_site(stage):
    # Holm serves exact web files BEFORE api/main.js. Only the non-content assets
    # listed here may bypass the gate; everything else is privately mapped by URL.
    web, api = stage/'web', stage/'api'
    public = {'welcome.css','logo.svg','logo-dark.svg','icon.png','apple-touch-icon.png','og.png',
              'book-cover.jpg','context7.svg','deepwiki.svg','manifest.webmanifest',
              'inter.woff2','geist-mono.woff2','playfair-display.woff2'}
    mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
            '.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8'}
    mapping = {}
    for f in sorted(web.rglob('*')):
        if not f.is_file(): continue
        name=f.relative_to(web).as_posix()
        if name in public or (name.startswith(('bots/','sponsors/')) and f.suffix in {'.svg','.png'}) or (name.startswith('notices/') and f.suffix=='.txt'):
            continue
        if f.suffix not in mime: raise ValueError(f'Review asset before publishing: {name}')
        dest=Path('delivery')/name
        if f.suffix=='.js': dest=dest.with_suffix('.js.txt')
        (api/dest).parent.mkdir(parents=True,exist_ok=True)
        f.rename(api/dest)
        mapping['/'+name]=[dest.as_posix(),mime[f.suffix]]
    (api/'delivery-map.json').write_bytes(encoded(mapping))


def build(stage):
    web = stage / 'web'
    data = web / 'data'
    notices = web / 'notices'
    data.mkdir(parents=True)
    notices.mkdir()
    shutil.copyfile(HERE / 'holm.json', stage / 'holm.json')
    for name in ['logo.svg', 'favicon/favicon-96x96.png']:
        shutil.copyfile(ROOT / 'public' / name, web / ('logo.svg' if name.endswith('svg') else 'icon.png'))
    for name in ['logo-dark.svg','deepwiki.svg','context7.svg','book-cover.jpg']:
        shutil.copyfile(ROOT/'public'/name,web/name)
    shutil.copyfile(ROOT/'public/favicon/apple-touch-icon.png',web/'apple-touch-icon.png')
    (web/'manifest.webmanifest').write_bytes(encoded({'name':'prompts.chat','short_name':'prompts.chat','start_url':'/','icons':[{'src':'/icon.png','sizes':'96x96','type':'image/png'}]}))
    shutil.copyfile(HERE/'assets/prompt-library-card.png',web/'og.png')
    (web/'sponsors').mkdir()
    for name in ['neon.svg','neon-dark.svg']:
        shutil.copyfile(ROOT/'public/sponsors'/name,web/'sponsors'/name)
    (web/'bots').mkdir()
    for asset in (ROOT/'public/bots').iterdir():
        if asset.suffix in {'.svg','.png'}: shutil.copyfile(asset,web/'bots'/asset.name)
    for name in ['LICENSE', 'LICENSE-CC0', 'LICENSE-MIT']:
        shutil.copyfile(ROOT / name, notices / (name + '.txt'))
    shutil.copytree(HERE/'directories',data/'directories')
    shutil.copytree(HERE/'api',stage/'api')
    for period,ranking in json.loads((HERE/'directories/leaderboard.json').read_bytes()).items():
        (data/f'leaderboard-{period}.json').write_bytes(encoded(ranking))
    kinds=json.loads((HERE/'directories/kinds.json').read_bytes())
    index, buckets, ids = [], {}, set()
    metadata=json.loads((HERE/'metadata.json').read_bytes())['rows']
    csv.field_size_limit(4 * 1024 * 1024)
    with (ROOT / 'prompts.csv').open(encoding='utf-8-sig', newline='') as source:
        reader = csv.DictReader(source)
        if reader.fieldnames != ['act','prompt','for_devs','type','contributor']:
            raise ValueError('Review changed prompts.csv columns before packaging')
        for row in reader:
            title, body, author = (row[k] for k in ('act', 'prompt', 'contributor'))
            if not title or not body or row['type'] not in {'TEXT','IMAGE','STRUCTURED'}:
                raise ValueError(f'Invalid prompt at CSV line {reader.line_num}')
            key = hashlib.sha256(encoded([title, author, body])).hexdigest()[:24]
            if key in ids:
                raise ValueError(f'Duplicate catalog ID at CSV line {reader.line_num}')
            ids.add(key)
            buckets.setdefault(key[:2], {})[key] = body
            excerpt = ' '.join(body.split())
            slug=re.sub(r'[^a-z0-9]+','-',title.lower()).strip('-')[:80].rstrip('-') or 'prompt'
            index.append({'id':key,'slug':slug,'title':title,'author':author,'type':row['type'],
                          **metadata.get(key,{}), 'kind':kinds.get(key), 'excerpt':excerpt[:140] + ('…' if len(excerpt)>140 else '')})
    category_ids=sorted({p['category']['id'] for p in index if p.get('category')})
    if len(category_ids)>100: raise ValueError('Paginate the member subscription reader before increasing the category limit')
    (stage/'api/category-ids.txt').write_text('\n'.join(['',*category_ids,'']))
    (stage/'api/catalog-ids.txt').write_text('\n'.join(['',*sorted(ids),'']))
    if not index:
        raise ValueError('Empty catalog')
    chunks = {}
    for prefix, prompts in buckets.items():
        blob = encoded(prompts)
        filename = prefix + '-' + hashlib.sha256(blob).hexdigest()[:12] + '.json'
        (data / filename).write_bytes(blob)
        chunks[prefix] = filename
    (data / 'catalog.json').write_bytes(encoded({'entries':index,'chunks':chunks}))
    strings = json.loads((HERE / 'en.json').read_text())
    template=Template((HERE/'web/index.html').read_text())
    def shell(title):
        return template.substitute(title=escape(title),**{k:escape(v) for k,v in strings.items()})
    (web/'index.html').write_text(shell('prompts.chat'))
    listing=web/'prompts';listing.mkdir();(listing/'index.html').write_text(shell('Prompts · prompts.chat'))
    (web/'404.html').write_text(shell(strings['notFound']))
    (web/'i18n').mkdir()
    for f in (ROOT/'messages').glob('*.json'):
        messages=json.loads(f.read_bytes()); selected={k:messages[k] for k in ['homepage','nav','brand','footer','prompts','common','search','discovery','heroIndustries','auth','settings','feed','categories','tags','user','vote','collection','bots','promptmasters','subscription','seo','promptWritingGuide','selfHosting'] if k in messages}
        # This static guest port does not fetch live GitHub statistics.
        selected['homepage']['beStargazer']='GitHub · prompts.chat'
        (web/'i18n'/f.name).write_bytes(encoded(selected))
    subprocess.run(['node',str(HERE/'bundle.mjs'),str(web)],cwd=HERE,check=True)
    confine_site(stage)
    # Generate only generic identity assets, after moving all member content out of web/.
    shutil.copyfile(HERE/'holm.symbol.svg', stage/'holm.symbol.svg')
    subprocess.run(['holm', 'app', 'identity', 'generate', str(stage)], check=True)
    return len(index)


if __name__ == '__main__':
    dist = HERE / 'dist'
    if dist.is_symlink() or (dist.exists() and not (dist / MARKER).is_file()):
        raise SystemExit('Refusing to replace unmanaged holm/dist')
    dist.mkdir(exist_ok=True)
    (dist / MARKER).touch()
    with tempfile.TemporaryDirectory(dir=dist) as temp:
        stage = Path(temp) / 'package'
        count = build(stage)
        target = dist / 'package'
        if target.exists():
            shutil.rmtree(target)
        stage.rename(target)
    print(f'Built {count:,} prompts in holm/dist/package')
