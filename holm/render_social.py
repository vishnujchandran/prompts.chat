"""Optional maintainer step: render the generic public share card; no accounts or prompt data."""
from base64 import b64encode
from pathlib import Path
from playwright.sync_api import sync_playwright

holm = Path(__file__).resolve().parent
logo = b64encode((holm.parent/'public/logo.svg').read_bytes()).decode()
font = b64encode((holm/'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').read_bytes()).decode()
output = holm/'assets/prompt-library-card.png'
output.parent.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width':1200,'height':630},device_scale_factor=1)
    page.set_content(f'''<style>@font-face{{font-family:Inter;src:url(data:font/woff2;base64,{font});font-weight:100 900}}*{{box-sizing:border-box}}body{{margin:0;background:#fafafa;color:#151515;font:500 28px Inter,sans-serif}}main{{height:630px;display:flex;align-items:center;gap:64px;padding:76px}}img{{width:246px;height:246px;object-fit:contain}}h1{{font-size:92px;letter-spacing:-6px;line-height:1;margin:0 0 18px}}p{{margin:0;color:#45454c}}footer{{position:absolute;bottom:48px;left:76px;right:76px;border-top:1px solid #ccc;padding-top:16px;font-size:21px;color:#555}}</style><main><img alt="" src="data:image/svg+xml;base64,{logo}"><div><h1>prompts.chat</h1><p>Self-hosted prompt library</p></div></main><footer>Holm adapter</footer>''');page.evaluate('document.fonts.ready');page.locator('img').evaluate('img=>img.decode()');page.screenshot(path=output);browser.close()
