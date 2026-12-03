"""Compare every packaged body against its pinned CSV field, not the preview."""
import csv
import hashlib
import json
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]


class CatalogTests(unittest.TestCase):
    def test_packaged_catalog(self):
        csv.field_size_limit(4 * 1024 * 1024)
        self.assertFalse((HERE/'dist/package/web/data/catalog.json').exists())
        data = HERE / 'dist/package/api/delivery/data'
        catalog = json.loads((data / 'catalog.json').read_bytes())
        chunks = {prefix: json.loads((data / file).read_bytes()) for prefix,file in catalog['chunks'].items()}
        with (HERE.parent/'prompts.csv').open(encoding='utf-8-sig',newline='') as source:
            rows=list(csv.DictReader(source))
        self.assertEqual(len(rows),len(catalog['entries']))
        seen=set()
        for r,p in zip(rows,catalog['entries']):
            key=p['id']
            self.assertNotIn(key,seen); seen.add(key)
            self.assertEqual((p['title'],p['author'],p['type']),(r['act'],r['contributor'],r['type']))
            self.assertEqual(chunks[key[:2]][key],r['prompt'])
            self.assertNotIn('prompt',p)
        for prefix,file in catalog['chunks'].items():
            contents=(data/file).read_bytes()
            self.assertEqual(file,f'{prefix}-{hashlib.sha256(contents).hexdigest()[:12]}.json')

if __name__=='__main__':
    unittest.main()
