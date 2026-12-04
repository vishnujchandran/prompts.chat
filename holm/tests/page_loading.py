"""Measure real initial and post-mount pending layouts on an isolated Holm app."""
import asyncio,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright,expect

async def verify(origin):
    assert urlsplit(origin).hostname.endswith('.holm.localhost')
    async with async_playwright() as pw:
        browser=await pw.chromium.launch()
        for width,height in [(390,844),(820,900),(1440,900)]:
            ctx=await browser.new_context(viewport={'width':width,'height':height}, reduced_motion='reduce')
            for route in ('/categories','/skills','/promptmasters','/tags','/collection','/discover','/bots','/prompts/new','/prompts'):
                p=await ctx.new_page();release=asyncio.Event();rank=asyncio.Event()
                async def hold(r): await release.wait();await r.continue_()
                async def wait_rank(r): await rank.wait();await r.continue_()
                await p.route('**/assets/locale-en-*.json',hold,times=1)
                if route=='/promptmasters': await p.route('**/api/leaderboard?*',wait_rank)
                await p.goto(origin+route,wait_until='domcontentloaded')
                shell=p.locator('#root > .prompt-loading');await expect(shell).to_be_visible()
                box=await shell.bounding_box();assert box['width']==width and box['height']>=height,(route,box)
                assert await shell.locator('[data-slot=skeleton]').count()>4
                assert await p.evaluate('document.documentElement.scrollWidth===innerWidth')
                if folder:=os.getenv('PROMPTS_QA'):
                    if route in ('/categories','/skills','/promptmasters'):await p.screenshot(path=Path(folder)/f'{route[1:]}-{width}.png')
                release.set();await expect(shell).to_have_count(0)
                if route=='/promptmasters':
                    next_loader=p.locator('main .page-placeholder[data-layout=rows]');await expect(next_loader).to_be_visible();box=await next_loader.bounding_box();assert box['width']==width and box['height']>=height-48;rank.set()
                await expect(p.locator('main h1').first).to_be_attached();await p.close()
            await ctx.close()
        await browser.close()
    print('PASS viewport coverage on nine routes at mobile/tablet/desktop sizes, including the leaderboard data wait')

if __name__=='__main__':asyncio.run(verify(sys.argv[1]))
