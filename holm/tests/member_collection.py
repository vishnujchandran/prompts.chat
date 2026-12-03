"""Member bookmark isolation on a disposable loopback Holm node with dev login enabled."""
import secrets,sys
from urllib.parse import urlsplit,quote
from org_fixture import approve_dev
from playwright.sync_api import sync_playwright,expect

origin,app=sys.argv[1:];u=urlsplit(origin)
assert u.scheme=='http' and u.hostname.endswith('.holm.localhost') and not(u.username or u.password or u.path or u.query or u.fragment)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def member(label):
        c=b.new_context();p=c.new_page();p.goto(origin+'/auth/dev/login?redirect=/&app='+quote(app));p.locator('[name=first_name]').fill('Audit');p.locator('[name=last_name]').fill(label);p.locator('[name=email]').fill(secrets.token_hex(7)+'@example.test');p.locator('button[type=submit]').click();p.wait_for_url(origin+'/');approve_dev(c,p,origin,app);expect(p.get_by_role('heading',name='Prompt Library')).to_be_visible();return c,p
    a,p=member('One');bc,q=member('Two');g=b.new_context();assert g.request.get(origin+'/api/collection').status==401
    q.goto(origin+'/collection');expect(q.get_by_text('Your collection is empty')).to_be_visible();p.goto(origin+'/prompts/?q=Linux+Terminal');p.get_by_role('link',name='Linux Terminal',exact=True).first.click();p.get_by_role('button',name='Add to Collection',exact=True).click();expect(p.get_by_role('button',name='In Collection')).to_be_visible();p.reload();expect(p.get_by_role('button',name='In Collection')).to_be_visible()
    p.goto(origin+'/collection');expect(p.get_by_role('link',name='Linux Terminal',exact=True)).to_be_visible();q.reload();expect(q.get_by_text('Your collection is empty')).to_be_visible();aid=a.request.get(origin+'/api/session').json()['member']['id'];assert bc.request.get(origin+'/api/collection',headers={'X-Member':aid}).status==403
    assert a.request.post(origin+'/api/collection',headers={'X-Member':aid,'Origin':'https://unrelated.invalid'},data={'promptId':'0'*24}).status==403
    p.get_by_role('link',name='Linux Terminal',exact=True).click();p.get_by_role('button',name='In Collection').click();expect(p.get_by_role('button',name='Add to Collection')).to_be_visible();p.goto(origin+'/collection');expect(p.get_by_text('Your collection is empty')).to_be_visible()
    avatar=p.get_by_role('button',name='Holm account');pic=a.request.get(origin+'/api/session').json()['member']['picture'];assert pic and urlsplit(pic).netloc=='';image=avatar.locator('img');expect(image).to_have_attribute('src',pic);assert image.evaluate('img=>img.complete && img.naturalWidth>0');avatar.click();expect(p.get_by_role('menuitem',name='Account',exact=True)).to_have_attribute('href',__import__('re').compile('/auth/account.*'));p.get_by_role('menuitem',name=__import__('re').compile('log ?out|sign out',__import__('re').I)).click();p.wait_for_url(origin+'/');assert a.request.get(origin+'/api/collection').status==401;expect(p.get_by_role('link',name='Browse Prompts',exact=True)).to_be_visible()
    p.goto(origin+'/prompts/?q=test');expect(p.get_by_role('link',name='Sign in')).to_have_attribute('href',__import__('re').compile('/auth/login.*'));print('PASS: two organization members, save/reload/remove, isolation, sign-out and locked library');b.close()
