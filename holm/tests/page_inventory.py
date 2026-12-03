"""Fail if an upstream App Router page disappears from the adapter parity ledger."""
from pathlib import Path
import re
from collections import Counter

holm=Path(__file__).resolve().parents[1]
base=holm.parent/'src/app'
pages={'/'+'/'.join(p for p in f.parent.relative_to(base).parts if not p.startswith('(')) for f in base.rglob('page.tsx')}
rows=re.findall(r'^\| `(/[^`]*?)` \| ([^|]+?) \|', (holm/'PARITY.md').read_text(), re.M)
assert len(rows)==len(dict(rows)), 'duplicate page rows'
assert set(dict(rows))==pages, f'missing: {pages-set(dict(rows))}; obsolete: {set(dict(rows))-pages}'
print(f'{len(rows)} source pages accounted for (inventory, not end-to-end passes): {dict(Counter(s for _,s in rows))}')
