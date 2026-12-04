"""Pause the public catalog to measure all three directory shells before mount."""
import asyncio, os, sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright, expect

async def run(origin):
    assert urlsplit(origin).hostname.endswith('.holm.localhost')
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        for width, height, columns in [(390,844,1),(820,900,2),(1440,900,3)]:
            ctx = await browser.new_context(viewport={'width':width,'height':height}, reduced_motion='reduce')
            for path, kind in [('/bots/teams','teams'),('/bots','bots'),('/skills','skills')]:
                page=await ctx.new_page(); release=asyncio.Event()
                async def hold(route):
                    await release.wait(); await route.continue_()
                await page.route('**/assets/locale-en-*.json',hold,times=1)
                await page.goto(origin+path+'/?q=',wait_until='domcontentloaded')
                shell=page.locator(f'[data-loading-page="{kind}"]'); await expect(shell).to_be_visible()
                box=await shell.bounding_box(); assert box['width']==width and box['height']>=height,(path,box)
                grid=shell.locator('.grid'); before=await grid.bounding_box()
                assert await grid.evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==columns
                assert await page.evaluate('document.documentElement.scrollWidth===innerWidth')
                if dest:=os.getenv('PROMPTS_QA'): await page.screenshot(path=Path(dest)/f'{kind}-{width}.png')
                release.set(); await expect(page.get_by_role('heading',name={'teams':'Bot Teams','bots':'Bots','skills':'Agent Skills'}[kind],exact=True)).to_be_visible()
                await expect(shell).to_have_count(0)
                actual=page.locator('main h1').first.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," container ")][1]')
                await expect(actual).to_be_visible(); after=await actual.evaluate('(e)=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e),l=parseFloat(s.paddingLeft),p=parseFloat(s.paddingRight);return {x:r.x+l,width:r.width-l-p}}')
                assert abs(before['x']-after['x'])<=1 and abs(before['width']-after['width'])<=1,(before,after)
                await page.close()
            await ctx.close()
        await browser.close()
    print('PASS Teams, Bots and Skills: viewport coverage, 1/2/3 columns, grid aligned to loaded directory, no overflow')

if __name__=='__main__': asyncio.run(run(sys.argv[1]))
