"""Disposable loopback node only. Set PROMPTS_TEST_HOME to the isolated node's temp HOME.
Never replace an existing roster. Run suites serially; restore the empty roster on exit.
"""
import atexit,json,os,secrets,subprocess,tempfile
from pathlib import Path
from urllib.parse import urlsplit,quote

class Roster:
    def __init__(self,origin,app):
        home=Path(os.environ['PROMPTS_TEST_HOME']).resolve(); db=home/'.holm/data.db';u=urlsplit(origin)
        if not (home.is_relative_to(Path(tempfile.gettempdir()).resolve()) and db.is_file() and u.scheme=='http' and u.hostname.endswith('.holm.localhost') and u.port):raise ValueError('Expected disposable loopback node')
        self.env={**os.environ,'HOME':str(home),'HOLM_DB_PATH':str(db)};self.app=app;self.value=None
        peers=self.run('peer','list');peers=peers.get('peers',[]) if isinstance(peers,dict) else peers
        assert any(p['name']=='local' and p['url']==f'http://127.0.0.1:{u.port}' for p in peers)
        info=self.run('@local','app','info',u.hostname)['app'];assert info['id']==app and info['url'].rstrip('/')==origin
        self.check();atexit.register(self.close)
    def run(self,*args):
        raw=subprocess.check_output(['holm',*args,'--format','json'],env=self.env,stderr=subprocess.DEVNULL)
        result=json.loads(raw);assert result['ok'];return result['data']
    def check(self):
        rows=self.run('@local','app','env','list',self.app)['vars'];var=next((v for v in rows if 'ORG_MEMBER_IDS' in v.values()),None)
        if (None if var is None else var['value'])!=self.value:raise RuntimeError('Refusing to change a pre-existing or externally changed roster')
    def set(self,ids):
        self.check();value=json.dumps(ids,separators=(',',':'));self.run('@local','app','env','set',self.app,'ORG_MEMBER_IDS',value);self.value=value
    def approve(self,ctx,origin):
        data=ctx.request.get(origin+'/api/access').json();member=data['memberId'];ids=json.loads(self.value or '[]');self.set([*ids,member] if member not in ids else ids);return member
    def close(self):
        if self.value is not None:
            self.check();self.run('@local','app','env','unset',self.app,'ORG_MEMBER_IDS');self.value=None

roster=None
def approve_dev(ctx,page,origin,app):
    global roster
    if roster is None:roster=Roster(origin,app)
    roster.approve(ctx,origin);page.reload()

def login(ctx,origin,app,label):
    p=ctx.new_page();p.goto(origin+'/auth/dev/login?redirect=/&app='+quote(app));p.locator('[name=first_name]').fill('Org');p.locator('[name=last_name]').fill(label);p.locator('[name=email]').fill(secrets.token_hex(8)+'@example.test');p.locator('button[type=submit]').click();p.wait_for_url(origin+'/');return p
