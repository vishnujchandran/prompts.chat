import t from './strings.js';

const $ = (id) => document.getElementById(id);
const dialog = document.querySelector('dialog');
const pageSize = 18;
let catalog, entries = [], offset = 0, generation = 0, selectedText = null;
let lastChunk, lastOpener;
const fmt = (n) => n.toLocaleString('en');
const interpolate = (text, args) => text.replace(/\{(\w+)\}/g, (_, k) => args[k]);

async function json(path) {
  const response = await fetch('./data/' + path);
  if (!response.ok) throw Error('Catalog request failed');
  return response.json();
}
function node(tag, text, style) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (style) el.className = style;
  return el;
}
function drawPage() {
  const shown = entries.slice(offset, offset + pageSize);
  $('results').replaceChildren(...shown.map(p => {
    const item = document.createElement('li'), link = document.createElement('a');
    link.href = '#p=' + p.id;
    link.append(node('span',[t[p.type],p.author].filter(Boolean).join(' · '),'meta'),node('strong',p.title,'card-title'),node('span',p.excerpt,'excerpt'));
    item.append(link);
    return item;
  }));
  $('prev').disabled = offset === 0;
  $('next').disabled = offset + pageSize >= entries.length;
  $('range').textContent = shown.length ? interpolate(t.range,{start:fmt(offset+1),end:fmt(offset+shown.length),count:fmt(entries.length)}) : '';
  $('status').textContent = shown.length ? interpolate(t.count,{n:fmt(entries.length)}) : t.empty;
}
function filter() {
  if (!catalog) return;
  const terms = $('query').value.trim().toLowerCase().split(/\s+/).filter(Boolean), type = $('format').value;
  entries = catalog.entries.filter(p => (!type || p.type === type) && terms.every(term => p.search.includes(term)));
  offset = 0; drawPage();
}
$('query').addEventListener('input',filter);
$('format').addEventListener('change',filter);
$('prev').onclick = () => { offset = Math.max(0,offset-pageSize); drawPage(); };
$('next').onclick = () => { offset += pageSize; drawPage(); };

// Only the index and one content chunk need to stay in memory. Late fetches must
// not overwrite a newer selection or copy the wrong prompt after back/forward.
async function detail() {
  const ticket = ++generation;
  const hash = location.hash;
  selectedText = null;
  $('copy').disabled = true; $('copy-status').textContent = ''; $('retry-body').hidden = true;
  if (!hash) {
    if (dialog.open) dialog.close();
    if (lastOpener?.isConnected) lastOpener.focus();
    lastOpener = null; return;
  }
  if (!catalog) return;
  const id = /^#p=([a-f0-9]{24})$/.exec(hash)?.[1];
  const p = id && catalog.entries.find(row => row.id === id);
  $('detail-title').textContent = p ? p.title : t.notFound;
  $('detail-meta').textContent = p ? [t[p.type],p.author].filter(Boolean).join(' · ') : '';
  $('body').textContent = p ? t.loadingBody : '';
  if (!dialog.open) dialog.showModal();
  if (!p) return;
  try {
    const file = catalog.chunks[id.slice(0,2)];
    const contents = lastChunk?.file === file ? lastChunk.contents : await json(file);
    if (ticket !== generation) return;
    if (typeof contents[id] !== 'string') throw Error('Missing body');
    lastChunk = {file,contents}; selectedText = contents[id];
    $('body').textContent = selectedText; $('copy').disabled = false;
  } catch {
    if (ticket !== generation) return;
    $('body').textContent = t.bodyFailed; $('retry-body').hidden = false;
  }
}
$('results').addEventListener('click',event => {
  const link = event.target.closest('a');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); lastOpener = link;
  history.pushState({promptDetail:true},'',link.hash); detail();
});
function dismiss() {
  if (history.state?.promptDetail) history.back();
  else { history.replaceState(null,'',location.pathname+location.search); detail(); }
}
$('close').onclick = dismiss;
dialog.addEventListener('cancel',event => { event.preventDefault(); dismiss(); });
window.addEventListener('hashchange',detail);
$('retry-body').onclick = detail;
$('copy').onclick = async () => {
  if (selectedText === null) return;
  const ticket = generation;
  try {
    await navigator.clipboard.writeText(selectedText);
    if (ticket===generation) $('copy-status').textContent = t.copied;
  } catch {
    if (ticket!==generation) return;
    $('body').focus(); const range = document.createRange(); range.selectNodeContents($('body'));
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    $('copy-status').textContent = t.manual;
  }
};
async function load() {
  $('retry').hidden = true; $('status').textContent = t.loading;
  try {
    catalog = await json('catalog.json');
    for (const p of catalog.entries) p.search = [p.title,p.author,p.excerpt].join(' ').toLowerCase();
    filter(); detail();
  } catch { $('status').textContent = t.failed; $('retry').hidden = false; }
}
$('retry').onclick = load;
load();
