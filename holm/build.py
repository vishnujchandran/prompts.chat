"""Build the read-only Holm package from the upstream CSV; no network or npm needed."""
import csv
import hashlib
import json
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


def build(stage):
    web = stage / 'web'
    data = web / 'data'
    notices = web / 'notices'
    data.mkdir(parents=True)
    notices.mkdir()
    shutil.copyfile(HERE / 'holm.json', stage / 'holm.json')
    for name in ['logo.svg', 'favicon/favicon-96x96.png']:
        shutil.copyfile(ROOT / 'public' / name, web / ('logo.svg' if name.endswith('svg') else 'icon.png'))
    for name in ['LICENSE', 'LICENSE-CC0', 'LICENSE-MIT']:
        shutil.copyfile(ROOT / name, notices / (name + '.txt'))
    index, buckets, ids = [], {}, set()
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
            index.append({'id':key,'title':title,'author':author,'type':row['type'],
                          'excerpt':excerpt[:140] + ('…' if len(excerpt)>140 else '')})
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
    (web / 'strings.js').write_bytes(b'export default ' + encoded(strings) + b';\n')
    html = Template((HERE / 'web/index.html').read_text()).substitute(
        total=f'{len(index):,}', **{k:escape(v) for k,v in strings.items()})
    (web / 'index.html').write_text(html)
    for name in ['app.js', 'style.css']:
        shutil.copyfile(HERE / 'web' / name, web / name)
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
