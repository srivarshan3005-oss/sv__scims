"""
Real-browser tests of the SCIMS FRONTEND (headless Chromium via Playwright) against the stand-in API in stub-api.js.
What this proves: the built React app behaves correctly in a real browser (pages, forms, emulated geolocation, Leaflet map,
language switch, mobile layout, accessibility incl. colour contrast).
What it does NOT prove: anything about the Spring Boot backend, PostgreSQL, real GPS hardware, real geocoding or routing providers.
Geolocation is EMULATED by Playwright (fixed test coordinates); it is not a GPS receiver.

Run (PowerShell):  cd frontend; npm run build; cd ..\\e2e; node stub-api.js     (leave running)
                   pip install playwright; playwright install chromium
                   python run_e2e.py
"""
import json, os, sys, time, re, urllib.request
from playwright.sync_api import sync_playwright

BASE = os.environ.get('E2E_BASE', 'http://localhost:5055/sv__scims')
AXE = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'node_modules', 'axe-core', 'axe.min.js')
PNG = bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5c60000000049454e44ae426082')
GEO = {'latitude': 11.0168, 'longitude': 76.9558, 'accuracy': 12}
results = []

def api_log():
    return json.load(urllib.request.urlopen('http://localhost:5055/api/__log'))

def check(name, fn):
    t = time.time()
    try:
        fn(); results.append((name, 'PASS', '')); print('PASS', name)
    except Exception as e:
        msg = str(e).splitlines()[0][:3000] if str(e) else repr(e)
        results.append((name, 'FAIL', msg)); print('FAIL', name, '->', msg)

def ctx(browser, width=1280, height=800, locale='en-US', geo=None, mobile=False):
    c = browser.new_context(viewport={'width': width, 'height': height}, locale=locale, is_mobile=mobile, has_touch=mobile,
                            geolocation=geo, permissions=['geolocation'] if geo else [])
    c.set_default_timeout(9000)
    c.route(re.compile(r'https?://(?!localhost).*'), lambda r: r.fulfill(status=200, content_type='image/png', body=PNG) if 'tile' in r.request.url else r.abort())
    return c

def login(page, portal, email, pw):
    page.goto(f'{BASE}/{portal}/login'); page.fill('input[type=email]', email); page.fill('input[type=password]', pw)
    page.click('button[type=submit]')

def axe(page):
    page.add_script_tag(path=AXE)
    return page.evaluate("async () => (await axe.run(document, {runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']})).violations.map(v => ({id:v.id, impact:v.impact, n:v.nodes.length, first:v.nodes[0].target.join(' ')}))")

def no_overflow(page):
    w = page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
    assert w[0] <= w[1] + 1, f'horizontal overflow {w}'

def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        # ---- landing & portals
        c = ctx(b); pg = c.new_page()
        def t_landing():
            pg.goto(f'{BASE}/'); pg.wait_for_selector('a[href*="/citizen/"]')
            hrefs = pg.eval_on_selector_all('a', 'els => els.map(e => e.getAttribute("href"))')
            for want in ('/citizen/login', '/admin/login', '/subadmin/login'):
                assert any(h and h.endswith(want) for h in hrefs), f'missing link {want}'
        check('landing page links to Citizen, Admin and Sub Admin sign-in', t_landing)
        def t_chooser():
            pg.goto(f'{BASE}/login'); pg.wait_for_selector('a[href$="/citizen/register"]')
            assert pg.locator('a[href$="/admin/enroll"]').count() >= 1 and pg.locator('a[href$="/subadmin/enroll"]').count() >= 1
            assert pg.locator('a[href$="/admin/register"], a[href$="/subadmin/register"]').count() == 0, 'public staff registration must not exist'
        check('portal chooser: citizen registers publicly, staff only enroll (no public staff registration)', t_chooser)
        def t_register_login():
            pg.goto(f'{BASE}/citizen/register'); pg.fill('input[name=fullName]', 'Test Citizen'); pg.fill('input[name=email]', 'c@example.test')
            pg.fill('input[name=password]', 'Str0ng!Passw0rd-2'); pg.fill('input[name=confirmPassword]', 'Str0ng!Passw0rd-2')
            pg.fill('input[name=phone]', '9876543210'); pg.fill('textarea[name=address]', '1 Test Street')
            pg.click('button[type=submit]'); pg.wait_for_url(re.compile(r'/citizen/login'), timeout=8000)
            pg.fill('input[type=email]', 'c@example.test'); pg.fill('input[type=password]', 'Str0ng!Passw0rd-2'); pg.click('button[type=submit]')
            pg.wait_for_url(re.compile(r'/citizen/dashboard'), timeout=8000)
        check('citizen registers then signs in and reaches the citizen dashboard', t_register_login)
        c.close()
        def t_wrong_portal():
            c2 = ctx(b); p2 = c2.new_page(); login(p2, 'admin', 'c@example.test', 'Str0ng!Passw0rd-2')
            p2.wait_for_selector('[role=alert]'); assert 'not' in p2.inner_text('[role=alert]').lower()
            assert '/dashboard' not in p2.url; c2.close()
        check('a citizen account is refused on the Admin sign-in page', t_wrong_portal)
        def t_staff_logins():
            for portal, email, pw, dash in (('admin', 'admin@example.test', 'Admin-Test-Pass-1', 'admin/dashboard'), ('subadmin', 'sub@example.test', 'Sub-Test-Pass-12', 'subadmin/dashboard')):
                c2 = ctx(b); p2 = c2.new_page(); login(p2, portal, email, pw); p2.wait_for_url(re.compile(dash), timeout=8000); c2.close()
        check('Admin and Sub Admin sign in on their own pages and reach their own dashboards', t_staff_logins)
        # ---- recovery & enrollment
        def t_recovery():
            c2 = ctx(b); p2 = c2.new_page(); p2.goto(f'{BASE}/forgot-password'); p2.fill('#fp-email', 'nobody@example.test'); p2.click('button[type=submit]')
            p2.wait_for_selector('[role=status], .alert-success, .alert-info'); 
            p2.goto(f'{BASE}/reset-password?token=bad'); p2.fill('#rp-pw', 'Str0ng!Passw0rd-3'); p2.locator('input[type=password]').nth(1).fill('Str0ng!Passw0rd-3'); p2.click('button[type=submit]')
            p2.wait_for_selector('[role=alert]'); c2.close()
        check('forgot-password gives a neutral answer; an invalid reset link is rejected', t_recovery)
        def t_enroll():
            c2 = ctx(b); p2 = c2.new_page(); p2.goto(f'{BASE}/subadmin/enroll?token=nope'); p2.wait_for_selector('[role=alert]')
            p2.goto(f'{BASE}/subadmin/enroll?token=inv-sub'); p2.wait_for_selector('#en-name'); assert 'Roads Department' in p2.inner_text('body')
            p2.fill('#en-name', 'New Sub'); p2.fill('#en-email', 'newsub@example.test'); p2.fill('#en-pw', 'Str0ng!Passw0rd-4'); p2.fill('input[name=confirm]', 'Str0ng!Passw0rd-4'); p2.click('button[type=submit]')
            p2.wait_for_url(re.compile(r'/subadmin/login'), timeout=8000); c2.close()
        check('Sub Admin enrollment: bad token rejected; valid invitation shows the department and completes', t_enroll)
        # ---- complaint form with emulated GPS
        c = ctx(b, geo=GEO); pg = c.new_page(); login(pg, 'citizen', 'c@example.test', 'Str0ng!Passw0rd-2'); pg.wait_for_url(re.compile(r'/citizen/dashboard'))
        def t_gps():
            pg.goto(f'{BASE}/citizen/complaints/new')
            pg.wait_for_selector('[data-testid=location-source]', timeout=10000)
            pg.wait_for_selector('.leaflet-marker-icon', timeout=10000)
            txt = pg.inner_text('body'); assert '11.016800' in txt and '76.955800' in txt, 'coordinates not shown'
            assert re.search(r'12\s*m', txt), 'device accuracy (12 m, as emulated) not shown'
            pg.wait_for_selector('[data-testid=resolved-address]:has-text("Test Road")')
        check('complaint form (emulated geolocation): marker, coordinates, accuracy and address appear with no click', t_gps)
        def t_submit():
            pg.fill('input[name=title]', 'Deep pothole near the school'); pg.fill('textarea[name=description]', 'A very deep pothole that damages vehicles every single day.')
            pg.select_option('select[name=categoryId]', '1'); pg.wait_for_selector('select[name=subcategoryId]'); pg.select_option('select[name=subcategoryId]', '11')
            pg.click('button[type=submit]'); pg.wait_for_url(re.compile(r'/citizen/complaints/\d+'), timeout=10000)
            saved = json.load(urllib.request.urlopen('http://localhost:5055/api/__complaints')); last = list(saved.values())[-1]
            assert abs(last['latitude'] - 11.0168) < 1e-6 and abs(last['longitude'] - 76.9558) < 1e-6, last
            assert last['locationSource'] == 'GPS' and last['subcategoryId'] == 11 and last['locality'] == 'Test Ward'
        check('submitting without typing any address stores the GPS coordinates, source GPS, locality and subcategory', t_submit)
        def t_track():
            pg.wait_for_selector('a[href*="google.com/maps"]'); g = pg.get_attribute('a[href*="google.com/maps"]', 'href')
            assert '11.0168,76.9558' in g, g
            a = pg.locator('a[href*="maps.apple.com"]'); assert a.count() >= 1 and '11.0168,76.9558' in a.first.get_attribute('href')
            assert 'cycl' not in (a.first.get_attribute('href') or '')
        check('tracking page: Google and Apple Maps links carry the real complaint coordinates', t_track)
        def t_route():
            pg.click('button:has-text("Driving"), [data-testid=mode-driving]') if pg.locator('[data-testid=mode-driving]').count() else None
            btn = pg.locator('button', has_text=re.compile(r'directions', re.I)).first; btn.click()
            pg.wait_for_selector('[data-testid=route-summary]', timeout=10000)
            s = pg.inner_text('[data-testid=route-summary]'); assert '1.23 km' in s and '5 min' in s, s
            assert pg.locator('path.leaflet-interactive').count() >= 1, 'route line not drawn'
        check('directions use the routing answer: 1.23 km / 5 min exactly as returned, route line drawn', t_route)
        c.close()
        def t_denied():
            c2 = ctx(b); p2 = c2.new_page(); login(p2, 'citizen', 'c@example.test', 'Str0ng!Passw0rd-2'); p2.wait_for_url(re.compile(r'/citizen/dashboard'))
            p2.goto(f'{BASE}/citizen/complaints/new'); p2.wait_for_selector('[role=alert]', timeout=10000)
            assert p2.locator('[data-testid=location-source]').count() == 0 and p2.locator('.leaflet-marker-icon').count() == 0
            p2.fill('#scims-addr-search', 'Searched Place'); p2.keyboard.press('Enter'); p2.wait_for_selector('[role=region] li button'); assert '/citizen/complaints/new' in p2.url, 'Enter must not submit the complaint'; p2.click('[role=region] li button')
            p2.wait_for_selector('[data-testid=location-source]'); assert 'Searched' in p2.inner_text('body') or '11.05' in p2.inner_text('body'); c2.close()
        check('location permission denied: no marker or location is invented; address search is the fallback', t_denied)
        # ---- language
        def t_lang():
            c2 = ctx(b); p2 = c2.new_page(); p2.goto(f'{BASE}/login'); before = p2.inner_text('body')
            p2.goto(f'{BASE}/'); p2.locator('button[aria-label*="anguage"]').first.click(); p2.wait_for_timeout(400)
            after = p2.inner_text('body'); assert re.search(r'[\u0b80-\u0bff]', after), 'no Tamil text after switching'
            p2.reload(); assert re.search(r'[\u0b80-\u0bff]', p2.inner_text('body')), 'language not remembered after reload'; c2.close()
        check('Tamil / English switch works and is remembered after reload', t_lang)
        # ---- mobile layout + accessibility on many pages
        public_pages = ['/', '/login', '/citizen/login', '/citizen/register', '/admin/login', '/admin/enroll', '/subadmin/login', '/subadmin/enroll?token=inv-sub', '/forgot-password', '/reset-password?token=x', '/help', '/area-summary']
        def t_mobile_public():
            c2 = ctx(b, 390, 844, mobile=True); p2 = c2.new_page(); bad = []
            for u in public_pages:
                p2.goto(f'{BASE}{u}'); p2.wait_for_timeout(500)
                try: no_overflow(p2)
                except AssertionError as e: bad.append(f'{u}: {e}')
            c2.close(); assert not bad, '; '.join(bad)
        check('390 px phone layout: no horizontal scrolling on 12 public pages', t_mobile_public)
        def t_axe_public(width, lang):
            def f():
                c2 = ctx(b, width, 900, locale=lang); p2 = c2.new_page(); bad = []
                for u in public_pages:
                    p2.goto(f'{BASE}{u}'); p2.wait_for_timeout(500)
                    v = axe(p2)
                    bad += [f'{u}: {x["id"]} ({x["impact"]}) {x["first"]}' for x in v]
                c2.close(); assert not bad, ' | '.join(bad[:6])
            return f
        check('axe-core (WCAG 2.0/2.1 A+AA incl. colour contrast), 12 public pages, desktop', t_axe_public(1280, 'en-US'))
        check('axe-core (WCAG 2.0/2.1 A+AA incl. colour contrast), 12 public pages, phone width', t_axe_public(390, 'en-US'))
        def t_signed_in_pages():
            c2 = ctx(b, 390, 844, mobile=True, geo=GEO); p2 = c2.new_page(); login(p2, 'citizen', 'c@example.test', 'Str0ng!Passw0rd-2'); p2.wait_for_url(re.compile(r'/citizen/dashboard'))
            bad = []
            for u in ['/citizen/dashboard', '/citizen/complaints', '/citizen/complaints/new', '/citizen/map', '/account', '/notifications', '/citizen/profile', '/settings']:
                p2.goto(f'{BASE}{u}'); p2.wait_for_timeout(900)
                try: no_overflow(p2)
                except AssertionError as e: bad.append(f'{u} overflow: {e}')
                bad += [f'{u}: {x["id"]} ({x["impact"]}) {x["first"]}' for x in axe(p2)]
            c2.close(); assert not bad, ' | '.join(bad[:8])
        check('citizen pages on a 390 px phone: no overflow and no axe violations (8 pages)', t_signed_in_pages)
        def t_staff_pages():
            bad = []
            for portal, email, pw, pages in (('admin', 'admin@example.test', 'Admin-Test-Pass-1', ['/admin/dashboard', '/admin/complaints', '/admin/reports', '/admin/reports/pending', '/admin/reports/resolved', '/admin/invitations', '/admin/map', '/admin/categories']),
                                             ('subadmin', 'sub@example.test', 'Sub-Test-Pass-12', ['/subadmin/dashboard', '/subadmin/complaints', '/subadmin/reports/pending', '/subadmin/map'])):
                c2 = ctx(b, 390, 844, mobile=True); p2 = c2.new_page(); login(p2, portal, email, pw); p2.wait_for_url(re.compile('dashboard'))
                for u in pages:
                    p2.goto(f'{BASE}{u}'); p2.wait_for_timeout(900)
                    try: no_overflow(p2)
                    except AssertionError as e: bad.append(f'{u} overflow: {e}')
                    bad += [f'{u}: {x["id"]} ({x["impact"]}) {x["first"]}' for x in axe(p2)]
                c2.close()
            assert not bad, ' | '.join(bad[:8])
        check('Admin and Sub Admin pages on a 390 px phone: no overflow and no axe violations (12 pages)', t_staff_pages)
        b.close()
    ok = sum(1 for r in results if r[1] == 'PASS')
    with open(os.path.join(os.path.dirname(__file__), 'E2E_RESULTS.md'), 'w', encoding='utf-8') as f:
        f.write('# Browser test results (frontend only, stand-in API, emulated geolocation)\n\n| Check | Result | Detail |\n|---|---|---|\n')
        for n, s, d in results: f.write(f'| {n} | {s} | {d.replace("|", "/")} |\n')
        f.write(f'\n{ok} of {len(results)} passed. Run on {time.strftime("%Y-%m-%d")}.\n')
    print(f'{ok}/{len(results)} passed'); sys.exit(0 if ok == len(results) else 1)

main()
