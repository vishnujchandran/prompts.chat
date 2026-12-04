"""Hold first catalog fetch to test pre-JS shell, resolution and real retry."""
import asyncio, os, sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright, expect

async def run(origin):
    assert urlsplit(origin).hostname.endswith('.holm.localhost')
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        for width, motion in [(390, 'reduce'), (1280, 'no-preference')]:
            ctx = await browser.new_context(viewport={'width':width, 'height':810}, reduced_motion=motion)
            page = await ctx.new_page(); url = '/prompts?q=Linux+Terminal'
            for kind in ['list', 'detail']:
                release = asyncio.Event()
                async def hold(route):
                    await release.wait(); await route.continue_()
                await page.route('**/assets/locale-en-*.json', hold, times=1)
                await page.goto(origin+url, wait_until='domcontentloaded')
                status = page.get_by_role('status'); await expect(status).to_contain_text('Loading prompts')
                shapes = status.locator('[aria-hidden=true] [data-slot=skeleton]'); shape = shapes.first
                await expect(shape).to_be_visible(); assert await shapes.count() > (50 if kind=='list' else 10)
                assert await shape.evaluate('(el)=>getComputedStyle(el).backgroundColor') != 'rgba(0, 0, 0, 0)'
                assert (await shape.evaluate('(el)=>getComputedStyle(el).animationName')=='none') == (motion=='reduce')
                assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                if folder:=os.getenv('PROMPTS_QA'):
                    await page.screenshot(path=Path(folder)/f'loader-{kind}-{width}.png')
                release.set()
                await expect(page.locator('h1')).to_have_text('Prompts' if kind=='list' else 'Linux Terminal')
                if kind=='list': url=await page.get_by_role('link',name='Linux Terminal',exact=True).first.get_attribute('href')
                else: await expect(page.locator('article button:has(svg.lucide-copy)').first).to_be_visible()
            await page.route('**/assets/locale-en-*.json',lambda r:r.abort(),times=1)
            await page.goto(origin+'/prompts'); await page.get_by_role('button',name='Try again').click()
            await expect(page.locator('h1')).to_have_text('Prompts'); await ctx.close()
        await browser.close()
    print('PASS list/detail loader, resolution, reduced motion, no horizontal overflow, retry on phone and desktop')

if __name__=='__main__': asyncio.run(run(sys.argv[1]))
