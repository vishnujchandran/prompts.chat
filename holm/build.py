"""Build the public catalog and upstream guest UI for Holm."""
import argparse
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


def confine_site(stage, static_assets, locale_urls):
    # Holm serves exact web files BEFORE api/main.js. Only the non-content assets
    # listed here may bypass the gate; everything else is privately mapped by URL.
    web, api = stage/'web', stage/'api'
    public = {'welcome.css','logo.svg','logo-dark.svg','icon.png','apple-touch-icon.png','og.png',
              'book-cover.jpg','context7.svg','deepwiki.svg','mcp.svg','mcp-dark.svg','manifest.webmanifest',
              'inter.woff2','geist-mono.woff2','playfair-display.woff2'}
    mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
            '.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8'}
    mapping = {}
    for f in sorted(web.rglob('*')):
        if not f.is_file(): continue
        name=f.relative_to(web).as_posix()
        if name in static_assets or name in public or (name.startswith(('bots/','sponsors/')) and f.suffix in {'.svg','.png'}) or (name.startswith('notices/') and f.suffix=='.txt'):
            continue
        if f.suffix not in mime: raise ValueError(f'Review asset before publishing: {name}')
        dest=Path('delivery')/name
        if f.suffix=='.js': dest=dest.with_suffix('.js.txt')
        (api/dest).parent.mkdir(parents=True,exist_ok=True)
        f.rename(api/dest)
        mapping['/'+name]=[dest.as_posix(),mime[f.suffix]]
    for locale,url in locale_urls.items():
        mapping[f'/i18n/{locale}.json']=[url,'redirect']
    (api/'delivery-map.json').write_bytes(encoded(mapping))


def build(stage, include_community=False, include_directories=True):
    web = stage / 'web'
    data = web / 'data'
    notices = web / 'notices'
    data.mkdir(parents=True)
    notices.mkdir()
    shutil.copyfile(HERE / 'holm.json', stage / 'holm.json')
    for name in ['logo.svg', 'favicon/favicon-96x96.png']:
        shutil.copyfile(ROOT / 'public' / name, web / ('logo.svg' if name.endswith('svg') else 'icon.png'))
    for name in ['logo-dark.svg','deepwiki.svg','context7.svg','mcp.svg','mcp-dark.svg','book-cover.jpg']:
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
    shutil.copytree(HERE/'api',stage/'api')
    (stage/'api/catalog-mode.json').write_bytes(encoded({'community':include_community,'directories':include_directories}))
    if include_community or include_directories:
        shutil.copytree(HERE/'directories',data/'directories')
    else:
        (data/'directories').mkdir()
        (data/'directories/bots.json').write_text('[]')
        (data/'directories/teams.json').write_text('[]')
    for period,ranking in json.loads((HERE/'directories/leaderboard.json').read_bytes()).items():
        (data/f'leaderboard-{period}.json').write_bytes(encoded(ranking if include_community else {'period':period,'leaderboard':[]}))
    kinds=json.loads((HERE/'directories/kinds.json').read_bytes())
    index, buckets, ids = [], {}, set()
    metadata=json.loads((HERE/'metadata.json').read_bytes())['rows']
    csv.field_size_limit(4 * 1024 * 1024)
    with (ROOT / 'prompts.csv').open(encoding='utf-8-sig', newline='') as source:
        reader = csv.DictReader(source)
        if reader.fieldnames != ['act','prompt','for_devs','type','contributor']:
            raise ValueError('Review changed prompts.csv columns before packaging')
        for row in (reader if include_community else ()):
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
    # Keep vocabulary stable for existing member documents and subscriptions, not the source prompts.
    categories={r['category']['id']:r['category'] for r in metadata.values() if r.get('category')}
    tags={t['id']:t for r in metadata.values() for t in r.get('tags',[])}
    category_ids=sorted(categories)
    (stage/'api/bot-terms.json').write_bytes(encoded({'categories':category_ids,'tags':sorted(tags)}))
    if len(category_ids)>100: raise ValueError('Paginate the member subscription reader before increasing the category limit')
    (stage/'api/category-ids.txt').write_text('\n'.join(['',*category_ids,'']))
    (stage/'api/catalog-ids.txt').write_text('\n'.join(['',*sorted(ids),'']))
    if include_community and not index:
        raise ValueError('Empty catalog')
    chunks = {}
    for prefix, prompts in buckets.items():
        blob = encoded(prompts)
        filename = prefix + '-' + hashlib.sha256(blob).hexdigest()[:12] + '.json'
        (data / filename).write_bytes(blob)
        chunks[prefix] = filename
    (data / 'catalog.json').write_bytes(encoded({'entries':index,'chunks':chunks,'categories':list(categories.values()),'tags':list(tags.values())}))
    if include_community:
        (data/'terms.json').write_bytes(encoded({'entries':[],'chunks':{},'categories':list(categories.values()),'tags':list(tags.values())}))
    strings = json.loads((HERE / 'en.json').read_text())
    template=Template((HERE/'web/index.html').read_text())
    def shell(title,kind):
        return template.substitute(title=escape(title),entry='/'+assets['entry'],stylesheet='/'+css,modulepreload=preloads,skeleton_markup=loaders[kind],**{k:escape(v) for k,v in strings.items()})
    (web/'assets').mkdir()
    def dictionary(name, value):
        blob=encoded(value)
        filename=f'{name}-{hashlib.sha256(blob).hexdigest()[:20]}.json'
        (web/'assets'/filename).write_bytes(blob)
        return '/assets/'+filename
    # Build-selected public vocabulary only. Never take entries, chunks, a member
    # record or any runtime DS projection as input to the immutable dictionaries.
    def terms(rows,keys):
        return [{key:r[key] for key in keys if key in r} for r in rows]
    terms_url=dictionary('vocabulary',{'categories':terms(categories.values(),('id','name','slug','parentId')),
                                      'tags':terms(tags.values(),('id','name','slug','color'))})
    locale_urls={}
    for f in (ROOT/'messages').glob('*.json'):
        messages=json.loads(f.read_bytes()); selected={k:messages[k] for k in ['homepage','nav','brand','footer','prompts','common','search','discovery','heroIndustries','auth','settings','feed','categories','tags','user','vote','collection','bots','changeRequests','diff','promptmasters','subscription','seo','promptWritingGuide','selfHosting'] if k in messages}
        # This static guest port does not fetch live GitHub statistics.
        selected['homepage']['beStargazer']='GitHub · prompts.chat'
        locale_urls[f.stem]=dictionary('locale-'+f.stem, selected)
    dictionaries=stage/'dictionaries.json'
    dictionaries.write_bytes(encoded({'terms':terms_url,'locales':locale_urls}))
    subprocess.run(['node',str(HERE/'bundle.mjs'),str(web),*(['--include-community-catalog'] if include_community else []),*(['--include-directory-seeds'] if include_directories else [])],cwd=HERE,check=True)
    # Only fingerprinted build-time assets bypass the handler. HTML, the catalog,
    # and all account/publication APIs stay outside the immutable asset namespace.
    manifest=stage/'modules.json';assets=json.loads(manifest.read_bytes());manifest.unlink()
    modules=set(assets['modules'])
    if (assets['entry'] not in modules or not set(assets['preload'])<=modules or
        any(not re.fullmatch(r'assets/[\w.-]+-[A-Z0-9]{8}\.js',p) or not (web/p).is_file() for p in modules)):
        raise ValueError('Unexpected output in JavaScript manifest')
    css='assets/style-'+hashlib.sha256((web/'style.css').read_bytes()).hexdigest()[:20]+'.css'
    (web/'style.css').rename(web/css)
    # Old unversioned bookmarks/tools still resolve, without duplicating the payload.
    (web/'style.css').write_text(f'@import url("/{css}");')
    (web/'app.js').write_text(f'import "/{assets["entry"]}";')
    preloads=''.join(f'<link rel="modulepreload" href="/{p}">' for p in assets['preload'])
    fragments=stage/'loaders.json'
    loaders=json.loads(fragments.read_bytes()); fragments.unlink()
    (web/'index.html').write_text(shell('prompts.chat','generic'))
    listing=web/'prompts';listing.mkdir();(listing/'index.html').write_text(shell('Prompts · prompts.chat','list'))
    for kind in ('bots','teams','skills'):
        (stage/f'api/{kind}-shell.html').write_text(shell(f'{kind.title()} · prompts.chat',kind))
    (stage/'api/promptmasters-shell.html').write_text(shell('Promptmasters · prompts.chat','ranking'))
    (stage/'api/home-shell.html').write_text(shell('Prompt Library','home'))
    (stage/'api/prompt-detail-shell.html').write_text(shell('Prompt · prompts.chat','detail'))
    (web/'404.html').write_text(shell(strings['notFound'],'generic'))
    dictionaries.unlink()
    static_dictionaries={url.lstrip('/') for url in [terms_url,*locale_urls.values()]}
    confine_site(stage,modules|{css}|static_dictionaries,locale_urls)
    # Generate only generic identity assets, after moving all member content out of web/.
    shutil.copyfile(HERE/'holm.symbol.svg', stage/'holm.symbol.svg')
    subprocess.run(['holm', 'app', 'identity', 'generate', str(stage)], check=True)
    return len(index)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--include-community-catalog',action='store_true',help='Include the pinned upstream prompts and read-only directories')
    parser.add_argument('--no-directory-seeds',action='store_true',help='Do not include the small pinned bot/team directory snapshots')
    args=parser.parse_args()
    dist = HERE / 'dist'
    if dist.is_symlink() or (dist.exists() and not (dist / MARKER).is_file()):
        raise SystemExit('Refusing to replace unmanaged holm/dist')
    dist.mkdir(exist_ok=True)
    (dist / MARKER).touch()
    with tempfile.TemporaryDirectory(dir=dist) as temp:
        stage = Path(temp) / 'package'
        count = build(stage,args.include_community_catalog,not args.no_directory_seeds)
        target = dist / 'package'
        if target.exists():
            shutil.rmtree(target)
        stage.rename(target)
    print(f'Built {count:,} prompts in holm/dist/package')
