import json, re, sys
sys.argv=['x']; 
exec(open('run_e2e.py').read().split('def main():')[0])   # reuse helpers
out = {}
def collect(page, u, theme=None):
    page.goto(f'{BASE}{u}'); page.wait_for_timeout(900)
    if theme:
        page.evaluate(f"() => {{ document.documentElement.setAttribute('data-theme','{theme}'); }}"); page.wait_for_timeout(200)
    page.add_script_tag(path=AXE)
    for v in page.evaluate("async () => (await axe.run(document, {runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']})).violations.flatMap(v => v.nodes.map(n => ({id:v.id, t:n.target.join(' '), m:(n.any[0]||n.all[0]||{message:''}).message})))"):
        out.setdefault(f"{v['id']} | {v['t']} | {v['m'][:150]}", []).append(u)
import os
MODE = os.environ.get('E2E_MODE', 'light'); LANGV = os.environ.get('E2E_LANG', 'en'); W = int(os.environ.get('E2E_W', '1280'))
def ctx2(b, **kw):
    c = ctx(b, W, 900 if W > 600 else 844, **kw)
    c.add_init_script("localStorage.setItem('scims.settings.v1', JSON.stringify({mode:'%s', lang:'%s'}))" % (MODE, LANGV)); return c
with sync_playwright() as p:
    b = p.chromium.launch()
    c = ctx2(b, geo=GEO); pg = c.new_page()
    for u in public_pages if 'public_pages' in dir() else []: pass
    pubs = ['/', '/login', '/citizen/login', '/citizen/register', '/admin/login', '/admin/enroll', '/subadmin/login', '/subadmin/enroll?token=inv-sub', '/forgot-password', '/reset-password?token=x', '/help', '/area-summary']
    for u in pubs: collect(pg, u)
    login(pg, 'citizen', 'c@example.test', 'Str0ng!Passw0rd-2'); pg.wait_for_url(re.compile('dashboard'))
    for u in ['/citizen/dashboard', '/citizen/complaints', '/citizen/complaints/new', '/citizen/map', '/account', '/notifications', '/citizen/profile', '/settings']: collect(pg, u)
    c.close()
    for portal, email, pw, pages in (('admin', 'admin@example.test', 'Admin-Test-Pass-1', ['/admin/dashboard', '/admin/complaints', '/admin/reports', '/admin/reports/pending', '/admin/reports/resolved', '/admin/invitations', '/admin/map', '/admin/categories']),
                                     ('subadmin', 'sub@example.test', 'Sub-Test-Pass-12', ['/subadmin/dashboard', '/subadmin/complaints', '/subadmin/reports/pending', '/subadmin/map'])):
        c = ctx2(b); pg = c.new_page(); login(pg, portal, email, pw); pg.wait_for_url(re.compile('dashboard'))
        for u in pages: collect(pg, u)
        c.close()
    b.close()
json.dump(out, open('/tmp/axe_all.json', 'w'), indent=1)
print(MODE, LANGV, W, '->', len(out), 'distinct violations')
for k, v in out.items(): print(k[:150], '<-', sorted(set(v))[:4])
