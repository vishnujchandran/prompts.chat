"""Local category/feed and reference-page journeys. Requires a disposable Holm dev login."""
import os
import re
import secrets
import sys
from pathlib import Path
from urllib.parse import quote, urlsplit

from org_fixture import approve_dev
from playwright.sync_api import expect, sync_playwright

origin, app = sys.argv[1:]
u = urlsplit(origin)
assert u.scheme == 'http' and u.hostname.endswith('.holm.localhost')
assert not (u.username or u.password or u.path or u.query or u.fragment)
width = int(os.getenv('PROMPTS_VIEWPORT', '1280'))


def member(browser):
    ctx = browser.new_context(viewport={'width': width, 'height': 800}, permissions=['clipboard-read','clipboard-write'])
    page = ctx.new_page()
    page.goto(origin + '/auth/dev/login?redirect=/&app=' + quote(app))
    page.locator('[name=first_name]').fill('Feed')
    page.locator('[name=last_name]').fill('Tester')
    page.locator('[name=email]').fill(secrets.token_hex(8) + '@example.test')
    page.locator('button[type=submit]').click()
    page.wait_for_url(origin + '/')
    approve_dev(ctx,page,origin,app)
    expect(page.locator('h1')).to_have_text('Prompt Library')
    return ctx, page


def shot(p, name):
    if dest := os.getenv('PROMPTS_QA'):
        Path(dest).mkdir(parents=True, exist_ok=True)
        p.screenshot(path=Path(dest)/f'{name}-{width}.png', mask=[p.locator('header img')])


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    a,p = member(browser)
    other,q = member(browser)
    guest = browser.new_context()
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    p.locator('main a[href="/feed"]').click()
    expect(p.get_by_text('No prompts in your feed')).to_be_visible()
    p.get_by_role('link', name='View All Categories').click()
    expect(p.locator('h1')).to_have_text('Prompt Categories')
    p.get_by_role('link', name='Coding', exact=True).click()
    expect(p.locator('h1')).to_contain_text('Coding')
    sub = p.get_by_role('button', name='Subscribe', exact=True)
    sub.click()
    expect(p.get_by_role('button', name='Subscribed', exact=True)).to_be_visible()
    p.reload()
    expect(p.get_by_role('button', name='Subscribed', exact=True)).to_be_visible()
    shot(p,'category')
    p.goto(origin+'/feed')
    expect(p.locator('main a[href="/categories/coding"]')).to_be_visible()
    card = p.locator('main a[href^="/prompts/"]').first
    expect(card).to_be_visible()
    shot(p,'feed')
    card.click()
    expect(p.locator('article h1')).to_be_visible()
    q.goto(origin+'/feed')
    expect(q.get_by_text('No prompts in your feed')).to_be_visible()
    assert guest.request.get(origin+'/api/me/subscriptions').status == 401
    member_id = a.request.get(origin+'/api/session').json()['member']['id']
    headers = {'X-Member':member_id,'Origin':origin}
    assert other.request.get(origin+'/api/me/subscriptions', headers=headers).status == 403
    [category] = a.request.get(origin+'/api/me/subscriptions', headers=headers).json()['ids']
    api = f'{origin}/api/categories/{category}/subscribe'
    assert a.request.delete(api, headers={**headers,'Origin':'https://example.invalid'}).status == 403
    p.goto(origin+'/categories/coding')
    p.get_by_role('button', name='Subscribed', exact=True).click()
    expect(sub).to_be_visible()
    search = p.get_by_role('searchbox').filter(visible=True)
    search.fill('not-a-real-prompt-8721')
    search.press('Enter')
    expect(p.get_by_text('No prompts found', exact=True)).to_be_visible()
    p.goto(origin+'/feed')
    expect(p.get_by_text('No prompts in your feed')).to_be_visible()
    p.goto(origin+'/tags')
    p.locator('main a[href^="/tags/"]').first.click()
    p.get_by_role('link', name='Next', exact=True).click()
    expect(p).to_have_url(re.compile('page=2'))
    p.reload()
    p.get_by_role('link', name='Previous', exact=True).click()
    expect(p.locator('main h1')).to_be_visible()

    p.goto(origin+'/prompts/new')
    with p.expect_popup() as popup:
        p.locator('main a[href="/how-to-write-effective-prompts"]').click()
    guide = popup.value
    expect(guide.locator('h1')).to_have_text('How to Write Great Prompts')
    panel = guide.get_by_role('button', name=re.compile('Role-Playing'))
    panel.click()
    example = guide.locator('main div.relative.group:has(button[title="Copy"])').first
    code = example.locator('code').inner_text()
    example.get_by_title('Copy').click()
    assert guide.evaluate('navigator.clipboard.readText()') == code
    panel.click()
    guide.close()
    p.goto(origin+'/presentation')
    expect(p.get_by_text(re.compile(r'^1 / \d+$'))).to_be_visible()
    p.keyboard.press('ArrowRight')
    expect(p.get_by_text(re.compile(r'^2 / \d+$'))).to_be_visible()
    p.keyboard.press('ArrowLeft')
    expect(p.get_by_role('button',name='Previous')).to_be_disabled()
    p.goto(origin+'/docs')
    expect(p).to_have_url(origin+'/docs/self-hosting')
    expect(p.locator('h1')).to_have_text('Self-Hosting Guide')
    assert not errors,errors
    browser.close()
    print(f'PASS {width}px: subscriptions, member isolation, feed, taxonomy search/pages, guide copy, slides and self-host docs')
