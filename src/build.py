"""iTOP Pavers static site generator.

    python3 src/build.py   ->   dist/   (one folder per page + assets, sitemap, robots, llms.txt, vercel.json)

All facts and copy live in src/site_data.py. The visible HTML and the JSON-LD are both rendered
from it, so the NAP, services and town list cannot drift apart. Never edit dist/ by hand.
"""
import datetime, hashlib, html, json, pathlib, re, shutil, sys

R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R / 'src'))
from site_data import *  # noqa: E402,F401,F403

D = R / 'dist'
TODAY = datetime.date.today().isoformat()
YEAR = datetime.date.today().year
e = lambda s: html.escape(str(s), quote=True)
U = lambda p: SITE_URL + p
BID = U('/#business')
read = lambda p: (R / p).read_text(encoding='utf-8')
Q = '"'

# ------------------------------------------------------------------ assets & helpers
vb, o_p, d_p = (read(f'assets/logo/{n}.txt').strip() for n in ('vb', 'o', 'd'))
m_p, mvb = (read(f'assets/logo/{n}.txt').strip() for n in ('m', 'mvb'))
LOGO_ORANGE = '#FB5D00'   # exact color of the official logo artwork (old site ITOPPAVERS-LOGO files)
LOGO_SYMBOL = (f'<symbol id="logo" viewBox="{vb}"><path fill="{LOGO_ORANGE}" fill-rule="evenodd" d="{o_p}"/><path fill="currentColor" fill-rule="evenodd" d="{d_p}"/></symbol>'
               f'<symbol id="mark" viewBox="{mvb}"><path fill="currentColor" fill-rule="evenodd" d="{m_p}"/></symbol>')
SPRITE = read('src/sprite.svg').replace('{{LOGO_SYMBOL}}', LOGO_SYMBOL)
CSS = read('src/styles.css')
APP = read('src/app.js')
ANA = read('src/analytics.js')
VER = hashlib.md5((CSS + APP + ANA).encode()).hexdigest()[:8]
def ic(n, cls=''): return f'<svg{" class=" + Q + cls + Q if cls else ""} aria-hidden="true"><use href="#{n}"/></svg>'
ARROW = ic('i-arrow')
# photo URLs carry a hash of the photo folder, so browsers refetch as soon as photos change (e.g. new watermarks)
IMGV = hashlib.md5(b''.join(f.read_bytes() for f in sorted((R / 'assets' / 'photos').glob('*.webp')))).hexdigest()[:8]
ICONV = hashlib.md5(b''.join((R / 'assets' / 'brand' / f).read_bytes() for f in ('favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'))).hexdigest()[:8]
def img(name, sm=True): return f'/img/{name}{"-sm" if sm else ""}.webp?v={IMGV}'
def img_big(name): return img(name, not (R / 'assets' / 'photos' / f'{name}.webp').exists())  # full size when it exists, else the small copy
def tex(cid, col, t=False): return f'/img/pavers/{cid}-{col}{"-t" if t else ""}.webp'
def svc_url(s): return f'/services/{s["slug"]}/'
PAVERS = [s for s in SERVICES if s['group'] == 'Pavers']
# Tremron's own installation pattern diagrams (image + layout PDF), collected from tremron.com product pages
_TP = json.loads((R / 'assets' / 'pavers' / 'patterns' / 'patterns.json').read_text(encoding='utf-8'))
def _tp_src(f):  # content-hashed: /img is cached for 30 days, and a stale 404 for these files stuck in browsers (2026-12-13)
    fp = R / 'assets' / 'pavers' / 'patterns' / f
    return f'/img/pavers/patterns/{f}?v=' + (hashlib.md5(fp.read_bytes()).hexdigest()[:8] if fp.exists() else '0')
for _c in COLLS: _c['tp'] = [dict(name=html.unescape(x['name']), pdf=x['pdf'], file=x['file'], src=_tp_src(x['file'])) for x in _TP.get(_c['id'], [])]
TR = json.loads((R / 'assets' / 'tremron' / 'tremron.json').read_text(encoding='utf-8'))
def trimg(f): return f'/img/tremron/{f}'
for _c in COLLS: _c['ph'] = [dict(src=trimg(x['img']), th=trimg(x['thumb']), color=x['color']) for x in TR.get(_c['id'], {}).get('photos', [])]
def coll_url(c): return f'/styles/{c["id"]}/'
LIVING = [s for s in SERVICES if s['group'] == 'Outdoor Living']
SITEMAP = []
def towns_inline(): return ', '.join(TOWN_NAMES[:-1]) + ' and ' + TOWN_NAMES[-1]
def hours_html(): return '<dl class="hours">' + ''.join(f'<dt>{d}</dt><dd>{t}</dd>' for d, t in BIZ['hours']) + '</dl>'

# ------------------------------------------------------------------ JSON-LD (generated from site_data)
def city(n): return {'@type': 'City', 'name': f'{n}, FL'}
def business_node():
    return {
        '@type': 'HomeAndConstructionBusiness', '@id': BID, 'name': BIZ['name'], 'legalName': BIZ['legal_name'], 'url': U('/'),
        'logo': {'@type': 'ImageObject', 'url': U('/assets/logo-512.png'), 'width': 512, 'height': 512},
        'image': [U(img('driveway-gated', False)), U(img('patio-firepit-lake')), U(img('pool-deck'))],
        'telephone': BIZ['phone_e164'], 'email': BIZ['email'],
        'address': {'@type': 'PostalAddress', 'streetAddress': BIZ['street'], 'addressLocality': BIZ['city'], 'addressRegion': BIZ['region'], 'postalCode': BIZ['zip'], 'addressCountry': BIZ['country']},
        'openingHoursSpecification': [{'@type': 'OpeningHoursSpecification', 'dayOfWeek': d, 'opens': o, 'closes': c} for d, o, c in BIZ['hours_spec']],
        'areaServed': [city(n) for n in TOWN_NAMES],
        'description': f'{BIZ["name"]} designs and builds paver patios, driveways, pool decks, walkways and outdoor living spaces across Northeast Florida. Licensed & insured Florida contractor {BIZ["licence"]}.',
        'slogan': BIZ['slogan'],
        'hasCredential': {'@type': 'EducationalOccupationalCredential', 'credentialCategory': 'license', 'name': f'Florida contractor licence {BIZ["licence"]}',
                          'recognizedBy': {'@type': 'GovernmentOrganization', 'name': 'Florida Department of Business and Professional Regulation'}},
        'knowsAbout': [s['name'] for s in SERVICES] + ['Tremron pavers', 'Belgard pavers', 'Paver installation', 'Paver sealing'],
        'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Paver and outdoor living services', 'itemListElement': [{'@type': 'Offer', 'itemOffered': {'@id': U(svc_url(s)) + '#service'}} for s in SERVICES]},
        'brand': [{'@type': 'Brand', 'name': 'Tremron'}, {'@type': 'Brand', 'name': 'Belgard'}],
        'sameAs': [u for u in (BIZ['instagram'], BIZ['facebook']) if u],
        # TODO(client): geo, priceRange, foundingDate, Google Business Profile URL in sameAs
    }
def website_node(): return {'@type': 'WebSite', '@id': U('/#website'), 'url': U('/'), 'name': BIZ['name'], 'publisher': {'@id': BID}, 'inLanguage': 'en-US'}
def service_node(s):
    n = {'@type': 'Service', '@id': U(svc_url(s)) + '#service', 'name': s['name'], 'serviceType': s['name'], 'url': U(svc_url(s)),
         'description': s['answer'], 'provider': {'@id': BID}, 'areaServed': [city(t) for t in TOWN_NAMES]}
    if s.get('img'): n['image'] = U(img(s['img']))
    return n
def faq_node(qas, path): return {'@type': 'FAQPage', '@id': U(path) + '#faq', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in qas]}
def crumbs_node(crumbs): return {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': U(p)} for i, (n, p) in enumerate(crumbs)]}
def webpage_node(path, title, desc): return {'@type': 'WebPage', '@id': U(path) + '#webpage', 'url': U(path), 'name': title, 'description': desc, 'isPartOf': {'@id': U('/#website')}, 'about': {'@id': BID}, 'inLanguage': 'en-US'}
def ld(nodes):
    s = json.dumps({'@context': 'https://schema.org', '@graph': nodes}, ensure_ascii=False, separators=(',', ':'))
    json.loads(s)
    return '<script type="application/ld+json">' + s.replace('</', '<\\/') + '</script>'

# ------------------------------------------------------------------ shell
def head(path, title, desc, nodes, noindex=False, og_img='/assets/og-image.jpg'):
    canon = U(path if path != '/404.html' else '/')
    robots = 'noindex,follow' if noindex else 'index,follow,max-image-preview:large'
    return f'''<!doctype html>
<html lang="en"{f' data-ga="{e(ANALYTICS["ga4"])}"' if ANALYTICS['ga4'] else ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{canon}">
<meta name="robots" content="{robots}">
<meta name="theme-color" content="#092947">
<meta property="og:type" content="website"><meta property="og:site_name" content="{BIZ['name']}"><meta property="og:locale" content="en_US">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{canon}">
<meta property="og:image" content="{U(og_img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="iTOP Pavers, paver contractor in Northeast Florida">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(title)}"><meta name="twitter:description" content="{e(desc)}"><meta name="twitter:image" content="{U(og_img)}">
<link rel="icon" href="/favicon.svg?v={ICONV}" type="image/svg+xml"><link rel="icon" href="/favicon-32.png?v={ICONV}" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v={ICONV}"><link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/fonts/inter-tight-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/inter-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v={VER}">
{ld(nodes)}
</head>'''

def ml_photo(s):
    """Menu tile: big photo, title only (client 2026-12-15: menus were "a lot of information")."""
    src = img(s['img']) if s['img'] else tex('olde-towne', 'sand-dune', True)
    return f'<a class="ml" href="{svc_url(s)}"><img class="mp" src="{src}" alt="" loading="lazy" decoding="async"><b>{e(s["nav"])}</b></a>'
NAV = [('styles', '/styles/', 'Paver Styles'), ('projects', '/projects/', 'Projects'), ('about', '/about/', 'About'), ('faq', '/faq/', 'FAQ')]
def social():
    """Social icons; a link with no URL is left out (client 2026-12-15: the old links were wrong)."""
    out = ''
    if BIZ['facebook']: out += f'<a href="{BIZ["facebook"]}" target="_blank" rel="noopener" aria-label="iTOP Pavers on Facebook">{ic("i-fb")}</a>'
    if BIZ['instagram']: out += f'<a href="{BIZ["instagram"]}" target="_blank" rel="noopener" aria-label="iTOP Pavers on Instagram">{ic("i-ig")}</a>'
    return out

def header(active=''):
    act = lambda k: ' data-active="1" aria-current="page"' if k == active else ''
    # About carries a small dropdown with the subcontractor page (2026-12-14: easier to find, the bar stays the same)
    dd = lambda: f'<ul class="dd" aria-label="About"><li><a href="/about/">About iTOP Pavers</a></li><li><a href="/subcontractors/">Become a Sub Contractor<small>Join our crew</small></a></li></ul>'
    links = ''.join(f'<li class="has-dd"><a class="nl" href="{h}"{act(k)}>{t}{ic("i-chev", "chev")}</a>{dd()}</li>' if k == 'about'
                    else f'<li><a class="nl" href="{h}"{act(k)}>{t}</a></li>' for k, h, t in NAV)
    grp = lambda g: ' data-active="1"' if active == g else ''
    return f'''<a class="skip" href="#main">Skip to content</a>
<header class="top" id="hdr">
  <div class="bar">
    <div class="wrap">
      <a class="brand" href="/" aria-label="{BIZ['name']} home"><svg class="logo" role="img" aria-label="{BIZ['name']}"><use href="#logo"/></svg></a>
      <nav class="mainnav" aria-label="Main">
        <span class="nl-ind" aria-hidden="true"></span>
        <ul class="menu">
          <li class="has-mega"><button class="nl" type="button" data-mega="mm-pavers" aria-expanded="false" aria-controls="mm-pavers"{grp('Pavers')}>Pavers{ic('i-chev', 'chev')}</button></li>
          <li class="has-mega"><button class="nl" type="button" data-mega="mm-living" aria-expanded="false" aria-controls="mm-living"{grp('Outdoor Living')}>Outdoor Living{ic('i-chev', 'chev')}</button></li>
          {links}
        </ul>
      </nav>
      <div class="bar-r">
        <a class="callbox" href="tel:{BIZ['phone_e164']}"><span class="ci">{ic('i-phone')}</span><span><small>Call us</small><b>{BIZ['phone']}</b></span></a>
        <a class="wabtn" href="{BIZ['whatsapp']}" target="_blank" rel="noopener" aria-label="Message iTOP Pavers on WhatsApp" title="WhatsApp">{ic('i-wa')}</a>
        <a class="btn btn-primary" href="/get-a-quote/">Free estimate {ARROW}</a>
      </div>
      <button class="burger" type="button" aria-expanded="false" aria-controls="mnav" aria-label="Open menu"><span></span><span></span><span></span></button>
      <div class="prog" aria-hidden="true"></div>
    </div>
  </div>
  <div class="mega" id="mm-pavers" role="region" aria-label="Paver services">
    <div class="wrap mega-in">
      <div><p class="mega-h">Paver services</p><div class="mega-grid">{''.join(ml_photo(s) for s in PAVERS)}</div></div>
      <a class="mega-feature photo" href="/styles/"><img src="{img('driveway-gated', False)}" alt="" loading="lazy" decoding="async"><b>Choose your pavers</b><span class="fl">Browse paver styles {ARROW}</span></a>
    </div>
  </div>
  <div class="mega" id="mm-living" role="region" aria-label="Outdoor living services">
    <div class="wrap mega-in">
      <div><p class="mega-h">Outdoor living</p><div class="mega-grid">{''.join(ml_photo(s) for s in LIVING)}</div></div>
      <a class="mega-feature photo" href="/get-a-quote/"><img src="{img('screen-enclosure', False)}" alt="" loading="lazy" decoding="async"><b>Plan the whole backyard with one team</b><span class="fl">Book a free visit {ARROW}</span></a>
    </div>
  </div>
</header>
<div class="scrim" aria-hidden="true"></div>
<div class="mnav" id="mnav" aria-label="Menu">
  <div class="mnav-in">
    <details class="macc"><summary>Pavers{ic('i-chev')}</summary><ul>{''.join(f'<li><a href="{svc_url(s)}">{e(s["nav"])}</a></li>' for s in PAVERS)}</ul></details>
    <details class="macc"><summary>Outdoor Living{ic('i-chev')}</summary><ul>{''.join(f'<li><a href="{svc_url(s)}">{e(s["nav"])}</a></li>' for s in LIVING)}</ul></details>
    {''.join(f'<a class="mlink" href="{h}">{t}{ic("i-arrow")}</a>' for k, h, t in NAV)}
    <a class="mlink" href="/subcontractors/">Become a Sub Contractor{ic('i-arrow')}</a>
    <a class="mlink" href="/service-area/">Service Area{ic('i-arrow')}</a>
    <a class="mlink" href="/contact/">Contact{ic('i-arrow')}</a>
    <div class="mnav-foot">
      <div class="mcall"><a class="mphone" href="tel:{BIZ['phone_e164']}"><span class="ci">{ic('i-phone')}</span><span><small>Call</small><b>{BIZ['phone']}</b></span></a>
        <a class="mphone mwa" href="{BIZ['whatsapp']}" target="_blank" rel="noopener" aria-label="Message iTOP Pavers on WhatsApp"><span class="ci">{ic('i-wa')}</span><span><small>Message us</small><b>WhatsApp</b></span></a></div>
      <a class="btn btn-primary" href="/get-a-quote/">Get a free estimate {ARROW}</a>
      {'<div class="social" style="justify-content:center;margin-top:6px">' + social() + '</div>' if social() else ''}
      <p>Licensed & insured · {BIZ['licence']} · {BIZ['days']}</p>
    </div>
  </div>
</div>'''

def footer():
    li = lambda h, t: f'<li><a href="{h}">{e(t)}</a></li>'
    col = lambda t, items: f'<div><p class="fh">{t}</p><ul>{"".join(items)}</ul></div>'
    return f'''<footer>
  <div class="wrap">
    <div class="f-brand">
      <a class="brand" href="/" aria-label="{BIZ['name']} home"><svg class="logo" role="img" aria-label="{BIZ['name']}"><use href="#logo"/></svg></a>
      <p>Paver driveways, patios, pool decks and outdoor living across Northeast Florida. Licensed & insured Florida contractor {BIZ['licence']}.</p>
      {'<div class="social">' + social() + '</div>' if social() else ''}
    </div>
    {col('Pavers', [li(svc_url(s), s['nav']) for s in PAVERS])}
    {col('Outdoor living', [li(svc_url(s), s['nav']) for s in LIVING])}
    <div><p class="fh">Catalogs</p><ul>{''.join(f'<li><a href="{u}" target="_blank" rel="noopener">{e(t)}</a></li>' for t, u in FOOT_CATALOGS)}<li><a href="/styles/">Tremron paver styles</a></li></ul></div>
    {col('Company', [li('/about/', 'About iTOP Pavers'), li('/projects/', 'Projects'), li('/styles/', 'Paver styles'), li('/service-area/', 'Service area'), li('/faq/', 'FAQ'), li('/contact/', 'Contact'), li('/get-a-quote/', 'Free estimate'), li('/subcontractors/', 'Become a Sub Contractor')])}
    <div class="f-contact"><p class="fh">Contact</p>
      <address class="nap"><a href="tel:{BIZ['phone_e164']}">{BIZ['phone']}</a><a href="{BIZ['whatsapp']}" target="_blank" rel="noopener" aria-label="Message iTOP Pavers on WhatsApp">WhatsApp us</a><a href="mailto:{BIZ['email']}">{BIZ['email']}</a><span>{e(BIZ['street'])}<br>{BIZ['city']}, {BIZ['region']} {BIZ['zip']}</span></address>
      {hours_html()}
    </div>
    <div class="legal"><span>© {YEAR} {BIZ['legal_name']} · Licensed & insured Florida contractor {BIZ['licence']}</span><span><a href="/privacy-policy/">Privacy Policy</a> · <a href="/terms-of-use/">Terms of Use</a> · <a href="/cookie-policy/">Cookie Policy</a></span></div>
  </div>
</footer>
<nav class="mbar" aria-label="Quick actions"><a href="tel:{BIZ['phone_e164']}">{ic('i-phone')}Call</a><a href="{BIZ['whatsapp']}" target="_blank" rel="noopener" aria-label="Message iTOP Pavers on WhatsApp">{ic('i-wa')}WhatsApp</a><a href="/get-a-quote/">Free estimate</a></nav>'''

LIGHTBOX = '''<div class="lb" id="lightbox" role="dialog" aria-modal="true" aria-label="Project photo" hidden>
  <figure></figure>
  <div class="lb-cap" id="lbCap" aria-live="polite"></div>
  <button class="lb-btn" id="lbClose" type="button" aria-label="Close">×</button>
  <button class="lb-btn" id="lbPrev" type="button" aria-label="Previous photo"><svg aria-hidden="true"><use href="#i-right"/></svg></button>
  <button class="lb-btn" id="lbNext" type="button" aria-label="Next photo"><svg aria-hidden="true"><use href="#i-right"/></svg></button>
</div>'''

_AV = {}
def asset_v(doc):
    """Assets are served immutable for a year, so a changed file needs a new URL (client saw the old hero video)."""
    def v(m):
        u = m.group(1); n = u.split('/')[-1]
        f = next((c for c in (R / 'assets' / 'brand' / n, R / 'assets' / 'video' / n, D / u.lstrip('/')) if u.count('/') == 2 and c.is_file()), None)
        if not f: return u
        if u not in _AV: _AV[u] = hashlib.md5(f.read_bytes()).hexdigest()[:8]
        return f'{u}?v={_AV[u]}'
    return re.sub(r'(/assets/[\w./-]+\.(?:mp4|webp|jpe?g|png|svg|gif|pdf))(?![?\w])', v, doc)

def no_dashes(doc):
    """Client rule (2026-11-17): no em or en dashes anywhere in the visible copy (they read as AI-written)."""
    doc = re.sub(r'\s*\u2014\s*', ', ', doc)
    doc = re.sub(r'(\d)\s*\u2013\s*(\d)', r'\1 to \2', doc)
    doc = re.sub(r'\s*\u2013\s*', ' to ', doc)
    return doc

def page(path, title, desc, main, nodes, active='', noindex=False, data=None, prio='0.6', sitemap=True, body=''):
    nodes = [website_node(), business_node(), webpage_node(path, title, desc)] + nodes
    js_data = f'<script type="application/json" id="site-data">{json.dumps(data, ensure_ascii=False)}</script>' if data else ''
    doc = f'''{head(path, title, desc, nodes, noindex)}
<body{f' class="{body}"' if body else ''} data-email="{BIZ['email']}">
{SPRITE}
{header(active)}
<main id="main">
{main}
</main>
{footer()}
{LIGHTBOX if 'data-gallery' in main else ''}
{js_data}
{intake_widgets()}
<script src="/assets/analytics.js?v={VER}" defer></script>
<script src="/assets/app.js?v={VER}" defer></script>
</body>
</html>
'''
    out = D / 'index.html' if path == '/' else (D / '404.html' if path == '/404.html' else D / path.strip('/') / 'index.html')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(asset_v(no_dashes(doc)), encoding='utf-8')
    if sitemap and not noindex: SITEMAP.append((path, prio))

# ------------------------------------------------------------------ building blocks
def crumbs_html(crumbs):
    items = ''.join(f'<li><a href="{p}">{e(n)}</a></li>' if i < len(crumbs) - 1 else f'<li aria-current="page">{e(n)}</li>' for i, (n, p) in enumerate(crumbs))
    return f'<nav class="crumbs" aria-label="Breadcrumb"><ol>{items}</ol></nav>'
def eyebrow(t): return f'<p class="eyebrow">{e(t)}</p>'
def photo_upload(fid):
    if INTAKE_PAUSED: return ''
    return f'''<div class="upl" data-upl>
      <input type="file" id="{fid}" accept="image/*" multiple class="upl-in" data-upl-in>
      <label for="{fid}" class="upl-drop">{ic('i-camera')}<span><b data-upl-t>Upload photos of your space</b><small data-upl-s>Optional. Add up to 8 photos so we can see the space before we visit.</small></span></label>
      <ul class="upl-grid" data-upl-grid hidden></ul>
    </div>'''

def consent(fid):
    return (f'<label class="consent" for="{fid}"><input type="checkbox" id="{fid}" name="sms_consent" value="yes" data-consent>'
            f'<span><span data-consent-text>{e(CONSENT)}</span> See our <a href="/privacy-policy/#sms">Privacy Policy</a> and <a href="/terms-of-use/#sms">Terms</a>.</span></label>')

def sim_dialog():
    steps = []
    for k, (key, q, kind, data) in enumerate(SIM):
        if kind == 'choice':
            body = ''.join(f'<label class="sim-o"><input type="radio" name="sim-{key}" value="{e(v)}"><span>{e(v)}</span></label>' for v in data)
            body = f'<div class="sim-opts" role="radiogroup" aria-label="{e(q)}">{body}</div>'
        elif kind == 'text':
            body = f'<div class="field"><label class="vh" for="sim-{key}">{e(q)}</label><input id="sim-{key}" name="sim-{key}" autocomplete="address-level2" placeholder="{e(data)}"></div>'
        else:
            body = f'''<p class="sim-sub">{e(data)}</p>
          <div class="field"><label for="sim-name">Full name <i>*</i></label><input id="sim-name" autocomplete="name"></div>
          <div class="field"><label for="sim-email">Email <i>*</i></label><input id="sim-email" type="email" autocomplete="email"></div>
          <div class="field"><label for="sim-phone">Phone <i>*</i></label><input id="sim-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="e.g. (904) 555-0100"></div>
          {consent('sim-consent')}'''
        steps.append(f'<fieldset class="sim-step" data-k="{key}" data-kind="{kind}"{"" if k == 0 else " hidden"}><legend>{e(q)}</legend>{body}<p class="sim-err" aria-live="polite"></p></fieldset>')
    return f'''<dialog class="sim" id="sim" aria-labelledby="sim-h" data-hook="{e(SIM_WEBHOOK)}">
  <div class="sim-top"><p class="sim-k">Estimate simulator</p><h2 id="sim-h">Answer a few questions to get your free quote</h2>
    <button type="button" class="sim-x" data-sim-x aria-label="Close">&times;</button>
    <div class="sim-bar" aria-hidden="true"><i></i></div></div>
  <form class="sim-body" id="simForm" novalidate><div class="hp" aria-hidden="true"><label for="simCo">Company</label><input id="simCo" name="company" tabindex="-1" autocomplete="off"></div>{''.join(steps)}</form>
  <div class="sim-nav"><button type="button" class="sim-prev" id="simPrev">Back</button><span class="sim-n" id="simN"></span><button type="submit" form="simForm" class="btn btn-primary" id="simNext">Next {ic('i-right')}</button></div>
  <p class="sim-foot">{ic('i-shield')}<span class="lic">Licensed &amp; insured Florida contractor </span>{BIZ['licence']} · <a href="{e(BIZ['google_reviews'])}" target="_blank" rel="noopener">Read our Google reviews</a></p>
</dialog>'''

def intake_widgets():
    """Chat + simulator on every page. TEMPORARY (INTAKE_PAUSED): only the client's GoHighLevel chat widget, as given."""
    if INTAKE_PAUSED:
        return (f'<script src="https://widgets.leadconnectorhq.com/loader.js" data-resources-url="https://widgets.leadconnectorhq.com/chat-widget/loader.js" '
                f'data-widget-id="{e(GHL_CHAT_WIDGET)}"></script>')
    return chat_widget() + '\n' + sim_dialog()

def chat_head():
    """Chat panel header. With the AI agent live (CHAT crm_widget_id + agent_name) it shows the agent: their avatar file
    when the client sends one (CHAT agent_avatar), otherwise the initial. No invented face."""
    if CHAT.get('crm_widget_id') and CHAT.get('agent_name'):
        av = (f'<img src="{e(CHAT["agent_avatar"])}" alt="" width="32" height="32">' if CHAT.get('agent_avatar')
              else f'<b class="chat-ini" aria-hidden="true">{e(CHAT["agent_name"][0])}</b>')
        return f'<span class="chat-av">{av}</span><div><b id="chatTitle">{e(CHAT["agent_name"])}</b><small>{e(CHAT.get("agent_role", ""))}</small></div>'
    return f'<span class="chat-av"><img src="/favicon.svg" alt="" width="24" height="24"></span><div><b id="chatTitle">iTOP Pavers</b><small>Our crew replies {e(BIZ["days"])}</small></div>'

def chat_widget():
    """Chat & voice, bottom right on every page (2026-12-10, user: same options as the iTop Pools site).
    With CHAT['crm_widget_id'] set, the orange button opens the CRM widget (AI chat + Voice AI) and this panel is the
    backup. Chat sends a message; Voice offers tap-to-call, WhatsApp, or a call-back request (request=callback)."""
    PH = '''<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" fill="currentColor"/></svg>'''
    return f'''<div class="chat" id="chat" data-hook="{e(CHAT['webhook'])}" data-crm="{e(CHAT['crm_widget_id'])}">
  <div class="chat-p" id="chatPanel" role="dialog" aria-labelledby="chatTitle" hidden>
    <div class="chat-h">{chat_head()}<button type="button" class="chat-x" id="chatClose" aria-label="Close chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
    <div class="chat-tabs" role="tablist" aria-label="How would you like to reach us?">
      <button type="button" role="tab" id="chatTabC" aria-selected="true" aria-controls="chatPaneC"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Chat</button>
      <button type="button" role="tab" id="chatTabV" aria-selected="false" aria-controls="chatPaneV" tabindex="-1">{PH}Voice</button>
    </div>
    <div class="chat-b" id="chatPaneC" role="tabpanel" aria-labelledby="chatTabC">
      <p class="chat-msg">Hi there. Questions about pavers, a patio or a free estimate? Send us a message and someone from our crew will get back to you.</p>
      <div class="chat-quick"><a href="/get-a-quote/">Get a free estimate</a><a href="tel:{BIZ['phone_e164']}">Call {e(BIZ['phone'])}</a></div>
      <form class="chat-f" id="chatForm" novalidate>
        <div class="hp" aria-hidden="true"><label for="chatCo">Company</label><input id="chatCo" name="company" tabindex="-1" autocomplete="off"></div>
        <label for="chatName">Your name</label><input id="chatName" name="name" autocomplete="name" autocapitalize="words" enterkeyhint="next">
        <label for="chatPhone">Mobile number</label><input id="chatPhone" name="tel" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next">
        <label for="chatMsg">How can we help?</label><textarea id="chatMsg" name="message" rows="3"></textarea>
        {consent('chatConsent')}
        <p class="chat-err" id="chatErr" role="alert"></p>
        <button type="submit" class="btn btn-primary" id="chatSend">Send message</button>
      </form>
      <div class="chat-done" id="chatDone" hidden></div>
    </div>
    <div class="chat-b" id="chatPaneV" role="tabpanel" aria-labelledby="chatTabV" hidden>
      <p class="chat-msg">Prefer to talk? Ask about pavers, colors, patterns or prices, or book your free on-site estimate by phone.</p>
      <div class="chat-acts">
        <a class="chat-act pri" href="tel:{BIZ['phone_e164']}" data-t="voice_call"><i>{PH}</i><span><b>Call {e(BIZ['phone'])}</b><small>Talk to our team now</small></span></a>
        <a class="chat-act" href="{e(BIZ['whatsapp'])}" target="_blank" rel="noopener"><i class="wa">{ic('i-wa')}</i><span><b>WhatsApp us</b><small>Voice note, photos or a quick message</small></span></a>
      </div>
      <form class="chat-f" id="cbForm" novalidate>
        <p class="chat-or">Or have us call you</p>
        <div class="hp" aria-hidden="true"><label for="cbCo">Company</label><input id="cbCo" name="company" tabindex="-1" autocomplete="off"></div>
        <label for="cbName">Your name</label><input id="cbName" name="name" autocomplete="name" autocapitalize="words" enterkeyhint="next">
        <label for="cbPhone">Mobile number</label><input id="cbPhone" name="tel" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="send">
        {consent('cbConsent')}
        <p class="chat-err" id="cbErr" role="alert"></p>
        <button type="submit" class="btn btn-primary" id="cbSend">Call me back</button>
      </form>
      <div class="chat-done" id="cbDone" hidden></div>
    </div>
  </div>
  <button type="button" class="chat-btn" id="chatBtn" aria-expanded="false" aria-controls="chatPanel" aria-label="Chat or talk with iTOP Pavers"><svg class="chat-i-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z" fill="currentColor"/></svg><svg class="chat-i-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
</div>'''

def sec_head(eb, h2, lede, hid=None):
    idattr = f' id="{hid}"' if hid else ''
    return f'<div class="sec-head"><div>{eyebrow(eb)}<h2 class="display"{idattr}>{h2}</h2></div><p class="lede">{lede}</p></div>'

PAVER_EDGE = ''  # brick edge strip removed (read as decorative/AI); sections meet on a clean straight line

# client 2026-11-21: "Licensed & insured contractor"
TRUST = [('i-shield', f'Licensed & insured · {BIZ["licence"]}'), ('i-team', 'One crew, start to finish'),
         ('i-pin', 'Jacksonville & Northeast Florida'), ('i-clock', f'{BIZ["experience"]} building')]
def trust_bar():
    """Four short proof points, one line each; the only place these claims appear on the home page (client 2026-12-15)."""
    return '<section class="trust light" aria-label="Why homeowners choose iTOP Pavers"><div class="wrap trust-in">' + ''.join(
        f'<p class="tcard">{ic(i, "tic")}<span>{e(t)}</span></p>' for i, t in TRUST) + '</div></section>'

def svc_card(s, h='h3'):
    alt = s['name'] if s.get('img_note') else f'{s["name"]} by iTOP Pavers'
    vis = (f'<span class="svc-ph"><img src="{img(s["img"])}" alt="{e(alt)}" loading="lazy" decoding="async"></span>' if s['img'] else ic(s['icon'], 'ic'))
    return f'<a class="svc" href="{svc_url(s)}">{ic("i-arrow", "go")}{vis}<{h}>{e(s["nav"])}</{h}><p>{e(s["card"])}</p></a>'

def services_section(h2='Built by the space you want to use.', lede='From the driveway that greets you to the pool deck you live on all summer. One local crew, one point of contact, one standard of finish.'):
    return f'''<section id="services" class="light" aria-labelledby="svc-h">
  <div class="wrap">
    {sec_head('Services', h2, lede, 'svc-h')}
    <div class="svc-group"><h3>Pavers</h3><div class="svc-grid">{''.join(svc_card(s, 'h4') for s in PAVERS)}</div></div>
    <div class="svc-group" id="living"><h3>Outdoor living</h3><div class="svc-grid">{''.join(svc_card(s, 'h4') for s in LIVING)}</div></div>
  </div>
</section>'''

def proj_tile(p, i):
    return (f'<button type="button" class="proj{" big" if p.get("big") else ""}" data-i="{i}" data-f="{e(p["t"])}" data-img="{p["img"]}" data-full="{p.get("full", 0)}" data-title="{e(p["title"])}" data-sub="{e(p["sub"])}"{' data-ex="1"' if p.get("ex") else ""} aria-label="View photo: {e(p["title"])}">'
            f'<img src="{img(p["img"])}" alt="{e(p["title"])}{"" if p.get("ex") else ": " + e(p["sub"]) + ", by iTOP Pavers"}" loading="lazy" decoding="async">'
            f'<span class="pc"><small>{e(p["t"])}</small><b>{e(p["title"])}</b><span>{e(p["sub"])}</span></span>{ic("i-arrow", "zoom")}</button>')
def projects_block(items, filters=True):
    f = ''
    if filters:
        f = '<div class="filters" id="filters" role="group" aria-label="Filter projects">' + ''.join(
            f'<button class="chip" type="button" data-f="{k}" aria-pressed="{str(i == 0).lower()}">{l}<span>{len(items) if k == "All" else sum(1 for p in items if p["t"] == k)}</span></button>' for i, (k, l) in enumerate(PROJ_FILTERS)) + '</div>'
    return '<div class="gallery" data-gallery>' + f + '<div class="proj-grid" id="projGrid">' + ''.join(proj_tile(p, i) for i, p in enumerate(items)) + '</div></div>'

def gtile(src, full, title, sub, cat, dup=False):
    return (f'<button type="button" class="gt" data-src="{full}" data-title="{e(title)}" data-sub="{e(sub)}" data-f="{e(cat)}"{" data-dup=\"1\" aria-hidden=\"true\" tabindex=\"-1\"" if dup else ""} aria-label="View photo: {e(title)}">'
            f'<img src="{src}" alt="{"" if dup else e(title)}" loading="lazy" decoding="async"><span><b>{e(title)}</b><small>{e(sub)}</small></span></button>')
def inspo_items(cats=None):
    sel = [x for x in INSPO if not cats or x['t'] in cats]
    if cats: sel.sort(key=lambda x: cats.index(x['t']))  # the page's own category first
    return [dict(t=x['t'], img=x['img'], title=x['title'], sub='', full=1, ex=1) for x in sel]

def inspo_block(cats=None, strip=False):
    items = inspo_items(cats)
    tiles = ''.join(proj_tile(p, i) for i, p in enumerate(items))
    if strip:
        return f'<div class="gallery" data-gallery><div class="strip-wrap"><div class="proj-grid">{tiles}</div></div></div>'
    present = [c for c in INSPO_CATS if any(x['t'] == c for x in items)]
    chips = f'<button class="chip" type="button" data-f="All" aria-pressed="true">All ideas<span>{len(items)}</span></button>' + ''.join(
        f'<button class="chip" type="button" data-f="{e(c)}" aria-pressed="false">{e(c)}<span>{sum(1 for x in items if x["t"] == c)}</span></button>' for c in present)
    return f'<div class="gallery" data-gallery><div class="filters" role="group" aria-label="Filter design ideas">{chips}</div><div class="proj-grid inspo-grid">{tiles}</div></div>'

def process_section(light=False):
    steps = ''.join(f'<li class="step"><div class="n">0{i + 1}</div><h3>{e(t)}</h3><p>{e(d)}</p></li>' for i, (t, d) in enumerate(PROCESS))
    return f'''<section class="process{' light' if light else ''}" id="process" aria-labelledby="proc-h">
  <div class="wrap">
    <div class="sec-intro center"><h2 class="display" id="proc-h">Four steps. No <em class="ser">surprises</em>.</h2></div>
    <ol class="steps" id="steps">{steps}</ol>
  </div>
</section>'''

def wa_links(h):
    return h.replace(f'Call or WhatsApp {BIZ["phone"]}', f'<a href="tel:{BIZ["phone_e164"]}">Call</a> or <a href="{e(BIZ["whatsapp"])}" target="_blank" rel="noopener">WhatsApp</a> {BIZ["phone"]}')

def faq_list(qas):
    return '<div class="faq">' + ''.join(f'<details class="qa"{" open" if i == 0 else ""}><summary><h3>{e(q)}</h3>{ic("i-chev")}</summary><div class="qa-a"><p>{wa_links(e(a))}</p></div></details>' for i, (q, a) in enumerate(qas)) + '</div>'

def map_svg():
    W, H, L0, L1, A0, A1, T = 640, 400, -81.88, -81.10, 29.52, 30.74, 14
    def P(lat, lon):
        bx, by = (lon - L0) / (L1 - L0), (A1 - lat) / (A1 - A0); sc = .74 + .26 * by
        return (W / 2 + (bx - .5) * 560 * sc, 34 + by * 300)
    f = lambda pt: f'{pt[0]:.1f},{pt[1]:.1f}'
    coast = [(30.74, -81.452), (30.62, -81.432), (30.52, -81.42), (30.40, -81.403), (30.33, -81.393), (30.28, -81.385), (30.20, -81.37), (30.10, -81.35), (30.00, -81.322), (29.90, -81.292), (29.80, -81.255), (29.67, -81.212), (29.58, -81.172), (29.52, -81.150)]
    river = [(30.40, -81.42), (30.39, -81.52), (30.36, -81.60), (30.32, -81.65), (30.27, -81.675), (30.18, -81.69), (30.08, -81.68), (29.98, -81.645), (29.86, -81.61), (29.76, -81.60), (29.66, -81.64)]
    nw, sw, se = P(A1, L0), P(A0, L0), P(A0, L1)
    land = ' '.join(f(p) for p in [nw] + [P(a, b) for a, b in coast] + [sw])
    grid = ''
    for i in range(1, 10):
        lo = L0 + (L1 - L0) * i / 10; a, b = P(A1, lo), P(A0, lo); grid += f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}"/>'
    for i in range(1, 8):
        la = A0 + (A1 - A0) * i / 8; a, b = P(la, L0), P(la, L1); grid += f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}"/>'
    pins = [dict(name=t[0], p=P(t[1], t[2]), show=t[3], side=t[4], office=False) for t in TOWNS] + [dict(name='iTOP office', p=P(*OFFICE_LL), show=1, side='r', office=True)]
    out = ''
    for o in sorted(pins, key=lambda o: o['p'][1]):
        x, y = o['p']; hgt = 44 if o['office'] else 24
        tx = x - 9 if o['side'] == 'l' else x + 9
        lab = f'<text class="{"" if o["show"] else "hidel"}" x="{tx:.1f}" y="{y - hgt + 4:.1f}" text-anchor="{"end" if o["side"] == "l" else "start"}">{e(o["name"])}</text>'
        headm = (f'<use href="#mark" x="{x - 12:.1f}" y="{y - hgt - 14:.1f}" width="24" height="24" style="color:#EA680F"/>' if o['office']
                 else f'<rect class="head" x="{x - 4.5:.1f}" y="{y - hgt - 4.5:.1f}" width="9" height="9" transform="rotate(45 {x:.1f} {y - hgt:.1f})" fill="#EA680F"/>')
        out += (f'<g class="town{" office" if o["office"] else ""}" data-town="{e(o["name"])}"><ellipse cx="{x:.1f}" cy="{y:.1f}" rx="6" ry="2.6" fill="rgba(22,32,47,.18)"/>'
                f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{x:.1f}" y2="{y - hgt:.1f}" stroke="{"#EA680F" if o["office"] else "#5b6676"}" stroke-width="{2.5 if o["office"] else 1.5}"/>{headm}{lab}</g>')
    def lbl(la, lo, t, c, extra=''):
        x, y = P(la, lo); return f'<text x="{x:.1f}" y="{y:.1f}" fill="{c}" font-size="11" text-anchor="middle" font-family="Inter Tight, Inter, sans-serif"{extra}>{t}</text>'
    rv = ' '.join(f(P(a, b)) for a, b in river)
    return (f'<svg viewBox="0 0 {W} {H + T + 10}" role="img" aria-label="Map of the iTOP Pavers service area in Northeast Florida: {e(towns_inline())}, with the office in Jacksonville.">'
            '<defs><linearGradient id="og" x1="0" x2="1"><stop offset="0" stop-color="#dfeaf0"/><stop offset="1" stop-color="#d3e2ea"/></linearGradient><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f3ec"/><stop offset="1" stop-color="#efe8dc"/></linearGradient></defs>'
            f'<polygon points="{f(sw)} {f(se)} {se[0]:.1f},{se[1] + T:.1f} {sw[0]:.1f},{sw[1] + T:.1f}" fill="#e2d9ca"/>'
            f'<polygon points="{" ".join(f(P(a, b)) for a, b in [(A1, L0), (A1, L1), (A0, L1), (A0, L0)])}" fill="url(#og)"/>'
            f'<polygon points="{land}" fill="url(#lg)" stroke="#cdbfa8" stroke-width="1.2"/><g stroke="rgba(22,32,47,.05)" stroke-width="1">{grid}</g>'
            f'<polyline points="{rv}" fill="none" stroke="#b9d3df" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<polyline points="{rv}" fill="none" stroke="#8fb7c8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
            + lbl(30.47, -81.27, 'ATLANTIC', '#8aa7b4', ' font-weight="700" letter-spacing="3"') + lbl(30.43, -81.27, 'OCEAN', '#8aa7b4', ' font-weight="700" letter-spacing="3"')
            + lbl(29.70, -81.74, 'St. Johns River', '#7d98a4', ' font-style="italic"') + out + '</svg>')

def areas_section():
    """Home 'Where we work' (client 2026-12-13: the old site's 13 areas, prominent; 2026-12-15: calmer). Names only,
    Jacksonville first as the office town, a ZIP check and the office address. The map lives on /service-area/."""
    pages = {c['name']: city_url(c) for c in CITIES}
    def tile(t):
        n = t[0]; hq = n == BIZ['city']
        label = f'<b>{e(n)}</b>' + ('<small>Our office is here</small>' if hq else '')
        cls = ' class="hq"' if hq else ''
        if n in pages: return f'<li{cls} data-town="{e(n)}"><a href="{pages[n]}">{label}</a></li>'
        return f'<li{cls} data-town="{e(n)}"><span>{label}</span></li>'
    import urllib.parse as _up
    q = _up.quote_plus(f'{BIZ["name"]}, {ADDRESS_ONE_LINE}')
    return f"""<section class="areas-sec light sand" id="areas" aria-labelledby="areas-h" data-zips="{SERVICE_ZIPS}"><div class="wrap">
      <div class="sec-intro center"><h2 class="display" id="areas-h">Where we <em class="ser">work</em>.</h2>
        <p class="lede">Our own crew builds in {len(TOWN_NAMES)} communities across Northeast Florida.</p></div>
      <ul class="area-tiles" id="towns">{''.join(tile(t) for t in TOWNS)}</ul>
      <div class="areas-foot">
        <form class="zipchk" id="zipchk" novalidate><label for="zipIn">Do we work in your area?</label>
          <div class="zipchk-row"><input id="zipIn" name="zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" placeholder="Your ZIP code"><button class="btn btn-primary" type="submit">Check</button></div>
          <p class="zipchk-out" id="zipOut" role="status" aria-live="polite">Not listed? Call {BIZ['phone']} and we will tell you whether we can take on your project.</p></form>
      </div>
    </div></section>"""

def memories_section():
    """'Make memories & cherish moments' band from the old site (user 2026-12-16). Old-site staged photo, so it is labelled Example design."""
    return f"""<section class="mem" id="memories" aria-labelledby="mem-h"><div class="mem-in">
      <figure class="mem-ph"><img src="{img('family-pool-example', False)}" srcset="{img('family-pool-example')} 640w, {img('family-pool-example', False)} 1600w" sizes="(max-width:900px) 100vw, 60vw" width="1600" height="900" alt="Family relaxing on a paver pool deck" loading="lazy" decoding="async"></figure>
      <div class="mem-copy"><h2 class="display" id="mem-h">Make memories &amp; cherish <em class="ser">moments</em>.</h2>
        <p class="lede">Outdoor spaces made for laughter, connection and unforgettable days.</p>
        <div class="ctas"><a class="btn btn-primary" href="/get-a-quote/">Plan your space {ARROW}</a></div></div>
    </div></section>"""

def comfort_section():
    """'Comfort & style' band from the old site, right above the estimate form (user 2026-12-16). Example design photo."""
    return f"""<section class="mem rev light sand" id="comfort" aria-labelledby="cmf-h"><div class="mem-in">
      <div class="mem-copy"><h2 class="display" id="cmf-h">Comfort &amp; <em class="ser">style</em>.</h2>
        <p class="lede">True luxury is having your favorite space at home.</p></div>
      <figure class="mem-ph"><img src="{img('ex-lounge-around-a-fire-table', False)}" srcset="{img('ex-lounge-around-a-fire-table')} 640w, {img('ex-lounge-around-a-fire-table', False)} 1600w" sizes="(max-width:900px) 100vw, 60vw" width="1600" height="1067" alt="Patio lounge with a sectional around a fire table at dusk" loading="lazy" decoding="async"></figure>
    </div></section>"""

def location_section():
    """Office + Google map on the home page (user 2026-12-16: keep the office location on the main page)."""
    import urllib.parse as _up
    q = _up.quote_plus(f'{BIZ["name"]}, {ADDRESS_ONE_LINE}')
    return f"""<section class="loc light" id="location" aria-labelledby="loc-h"><div class="wrap loc-in">
      <div class="loc-copy"><span class="loc-ic">{ic('i-pin')}</span><h2 class="display" id="loc-h">Rooted in <em class="ser">Jacksonville</em>.</h2>
        <p class="lede">Visit our office or invite us to your property.</p>
        <address class="loc-addr"><b>{e(BIZ['name'])}</b><span>{e(BIZ['street'])}</span><span>{BIZ['city']}, {BIZ['region']} {BIZ['zip']}</span><span>{BIZ['days']}</span></address>
        <div class="ctas"><a class="btn btn-primary" href="https://www.google.com/maps/dir/?api=1&amp;destination={q}" target="_blank" rel="noopener">Get directions {ARROW}</a></div></div>
      <div class="loc-map"><iframe title="Map: {e(BIZ['name'])}, {e(ADDRESS_ONE_LINE)}" src="https://www.google.com/maps?q={q}&amp;z=14&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
        <a class="loc-card" href="https://www.google.com/maps/search/?api=1&amp;query={q}" target="_blank" rel="noopener">{ic('i-pin')}<span><b>{e(BIZ['name'])}</b><small>{e(BIZ['street'])}, {BIZ['city']}</small></span></a></div>
    </div></section>"""

def towns_list(): return '<ul class="towns" id="towns">' + ''.join(f'<li class="{"hq" if n == "Jacksonville" else ""}" data-town="{e(n)}" tabindex="0">{e(n)}</li>' for n in TOWN_NAMES) + '</ul>'

def area_card(h='h2', more=True):
    ml = f'<p class="more-link"><a href="/service-area/">More about our service area {ARROW}</a></p>' if more else ''
    return f'''<div class="card" id="area">
        {eyebrow('Service area')}
        <{h} class="display" style="font-size:clamp(26px,3vw,40px)">Rooted in Jacksonville.</{h}>
        <div class="map" id="map">{map_svg()}</div>
        {towns_list()}
        <dl class="addr"><dt>Office</dt><dd>{e(ADDRESS_ONE_LINE)}</dd><dt>Hours</dt><dd>{BIZ['days']}</dd></dl>
        {ml}
      </div>'''

GLOGO = ('<svg class="glogo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/>'
         '<path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/>'
         '<path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6.1z"/>'
         '<path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>')

def stars(rating=5):
    """Star row; a fractional rating fills the last star partly (CSS gradient)."""
    return f'<span class="stars" style="--p:{rating / 5 * 100:.0f}%" aria-hidden="true"><span>★★★★★</span></span>'

def reviews_section():
    """Real Google reviews (src/content/reviews.json; user 2026-12-16, from the client's Google Business Profile).
    Google-style cards in a swipe row with arrows. Rating shown, review count not (user 2026-11-12). No aggregateRating schema."""
    if not REVIEWS: return ''
    hue = lambda n: sum(map(ord, n)) * 47 % 360
    cards = ''.join(f'''<figure class="grv">
        <div class="grv-h"><span class="grv-av" style="--h:{hue(r["name"])}" aria-hidden="true">{e(r["name"][0])}</span><div class="grv-who"><b>{e(r["name"])}</b><small>{e(r.get("when", ""))}</small></div>{GLOGO}</div>
        {stars()}<span class="sr">5 out of 5 stars</span>
        <blockquote class="grv-q"><p>{e(r["text"])}</p></blockquote>
        <button type="button" class="grv-more" hidden aria-expanded="false">Read more</button>
        {f'<figcaption class="grv-tag">{ic("i-pin")}{e(r["project"])}</figcaption>' if r.get("project") else '<figcaption class="grv-tag">Google review</figcaption>'}
      </figure>''' for r in REVIEWS)
    rating = REVIEWS_DATA.get('rating')
    badge = (f'<a class="grv-badge" href="{e(GBP_REVIEWS_URL)}" target="_blank" rel="noopener">{GLOGO}<span class="grv-bn"><b>{rating}</b>{stars(rating)}</span><small>Google rating</small></a>'
             if rating else '')
    return f"""<section class="greviews light sand" id="reviews" aria-labelledby="grv-h"><div class="wrap">
      <div class="grv-top"><h2 class="display" id="grv-h">What homeowners <em class="ser">say</em>.</h2>{badge}</div>
      <div class="grv-row" id="grvRow" tabindex="0" role="region" aria-label="Google reviews, scroll sideways for more">{cards}</div>
      <div class="grv-foot">
        <div class="grv-arrows"><button type="button" class="grv-arr" id="grvPrev" aria-label="Previous reviews">{ic('i-right')}</button><button type="button" class="grv-arr" id="grvNext" aria-label="Next reviews">{ic('i-right')}</button></div>
        <p class="grv-links"><a class="btn btn-ghost" href="{e(GBP_REVIEWS_URL)}" target="_blank" rel="noopener">Read all reviews {ARROW}</a><a class="grv-write" href="{e(GBP_WRITE_REVIEW_URL)}" target="_blank" rel="noopener">Leave us a review</a></p>
      </div>
    </div></section>"""

def quote_proof(reviews=True):
    """Warranty / financing / offer / languages and real Google reviews beside the form, only once the client supplies them (PROMISES, REVIEWS)."""
    lab = dict(warranty='Warranty', financing='Financing', offer='Offer', languages='Languages')
    pr = ''.join(f'<li><b>{lab[k]}</b><span>{e(v)}</span></li>' for k, v in PROMISES.items() if v)
    rv = '' if not reviews else ''.join(f'<figure class="qrev"><blockquote>“{e(r["text"])}”</blockquote><figcaption>{e(r["name"])}{", " + e(r["city"]) if r.get("city") else ""}{" · " + e(r["project"]) if r.get("project") else ""}</figcaption></figure>' for r in REVIEWS[:2])
    out = f'<ul class="qpromise">{pr}</ul>' if pr else ''
    if rv: out += f'<div class="qrevs"><p class="qrevs-h">From our Google reviews</p>{rv}<a class="more-link" href="{BIZ["google_reviews"]}" target="_blank" rel="noopener">Read all our Google reviews</a></div>'
    return out

def intake_paused_section(h='h2'):
    """TEMPORARY (INTAKE_PAUSED): stands where the estimate form was. No fields; the chat widget, a call or WhatsApp."""
    return f"""<section class="quote light" id="quote" aria-labelledby="quote-h">
    <div class="wrap quote-in">
      <div class="quote-copy">
        {eyebrow('Free estimate')}
        <{h} class="display" id="quote-h">Let’s plan your outdoor space.</{h}>
        <p class="lede">Chat with us or give us a call for your free estimate.</p>
        <div class="ctas"><button type="button" class="btn btn-primary" data-chat>Chat with us {ARROW}</button><a class="btn btn-ghost" href="tel:{BIZ['phone_e164']}">{ic('i-phone')}{BIZ['phone']}</a><a class="btn btn-ghost" href="{BIZ['whatsapp']}" target="_blank" rel="noopener">WhatsApp</a></div>
      </div>
      <ul class="contact-list">
        <li>{ic('i-mail')}<a class="sel" href="mailto:{BIZ['email']}">{BIZ['email']}</a></li>
        <li>{ic('i-pin')}<span>{e(ADDRESS_ONE_LINE)}</span></li>
        <li>{ic('i-clock')}<span>{BIZ['days']}</span></li>
        <li>{ic('i-shield')}<span>Licensed & insured Florida contractor <b>{BIZ['licence']}</b></span></li>
      </ul>
    </div>
  </section>"""

def quote_form(h='h2', reviews=True):
    if INTAKE_PAUSED: return intake_paused_section(h)
    types = ''.join(f'<label class="opt"><input type="radio" name="type" value="{e(t)}"><span>{e(t)}</span></label>' for t in QUOTE_TYPES)
    radios = lambda name, vals: ''.join(f'<label class="opt"><input type="radio" name="{name}" value="{e(v)}"><span>{e(v).replace(' sq ft', '&nbsp;sq&nbsp;ft')}</span></label>' for v in vals)
    return f"""<section class="quote light" id="quote" aria-labelledby="quote-h" data-hook="{e(QUOTE['webhook'])}" data-zips="{SERVICE_ZIPS}">
    <div class="wrap quote-in">
      <div class="quote-copy">
        {eyebrow('Free estimate')}
        <{h} class="display" id="quote-h">Let’s plan your outdoor space.</{h}>
        <p class="lede">We call you within one business day. <button type="button" class="linkish" data-sim="">Or try the simulator</button>.</p>
        <ul class="contact-list">
          <li>{ic('i-phone')}<a class="sel" href="tel:{BIZ['phone_e164']}">{BIZ['phone']}</a></li>
          <li>{ic('i-mail')}<a class="sel" href="mailto:{BIZ['email']}">{BIZ['email']}</a></li>
          <li>{ic('i-pin')}<span>{e(ADDRESS_ONE_LINE)}</span></li>
          <li>{ic('i-clock')}<span>{BIZ['days']}</span></li>
          <li>{ic('i-shield')}<span>Licensed & insured Florida contractor <b>{BIZ['licence']}</b></span></li>
        </ul>{quote_proof(reviews)}
      </div>
      <div class="qcard" id="qcard">
        <div class="qprog"><ol class="qsteps" id="qsteps"><li class="on"><i>1</i>Contact</li><li><i>2</i>Address</li><li><i>3</i>Project</li><li><i>4</i>Details</li></ol></div>
        <form id="qform" novalidate><div class="hp" aria-hidden="true"><label for="qCo">Company</label><input id="qCo" name="company" tabindex="-1" autocomplete="off"></div>
          <fieldset data-step="1">
            <legend>Who should we call?</legend>
            <div class="field"><label for="f-name">Full name <i>*</i></label><input id="f-name" aria-describedby="e-name" autocomplete="name"><span class="err" id="e-name"></span></div>
            <div class="frow">
              <div class="field"><label for="f-phone">Phone <i>*</i></label><input id="f-phone" aria-describedby="e-phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="e.g. (904) 555-0100"><span class="err" id="e-phone"></span></div>
              <div class="field"><label for="f-email">Email <i>*</i></label><input id="f-email" aria-describedby="e-email" type="email" autocomplete="email"><span class="err" id="e-email"></span></div>
            </div>
          </fieldset>
          <fieldset data-step="2" hidden>
            <legend>Where is the project?</legend>
            <div class="field"><label for="f-addr">Project address <i>*</i></label><input id="f-addr" aria-describedby="e-addr" autocomplete="street-address" placeholder="Street address, city"><span class="err" id="e-addr"></span></div>
            <div class="frow">
              <div class="field"><label for="f-zip">ZIP code <i>*</i></label><input id="f-zip" autocomplete="postal-code" inputmode="numeric" maxlength="10" aria-describedby="e-zip zipNote"><span class="err" id="e-zip"></span></div>
            </div>
            <p class="qnote" id="zipNote" hidden>That ZIP looks outside our usual area (Duval, St. Johns, Clay and Nassau). Send it anyway and we’ll let you know if we can help.</p>
          </fieldset>
          <fieldset data-step="3" hidden>
            <legend>What are we building?</legend>
            <div class="opts" id="typeOpts" role="radiogroup" aria-label="Project type" aria-describedby="e-type">{types}</div>
            <span class="err" id="e-type"></span>
            <span class="qlbl" id="size-l">Approximate size</span>
            <div class="opts" role="radiogroup" aria-labelledby="size-l">{radios('size', ['Under 300 sq ft', '300 to 600 sq ft', '600+ sq ft', 'Not sure'])}</div>
          </fieldset>
          <fieldset data-step="4" hidden>
            <legend>Your design and timing</legend>
            <div id="designBox"></div>
            <span class="qlbl" id="time-l">When would you like to start?</span>
            <div class="opts" role="radiogroup" aria-labelledby="time-l" aria-describedby="e-time">{radios('time', ['As soon as possible', '1 to 3 months', '3+ months', 'Just exploring'])}</div>
            <span class="err" id="e-time"></span>
            <div class="field" style="margin-top:16px"><label for="f-msg">Anything else? <span class="opt-l">(optional)</span></label><textarea id="f-msg" placeholder="Access, HOA, anything we should know"></textarea></div>
            {consent('f-consent')}
          </fieldset>
          <div class="qnav">
            <button type="button" class="back" id="qBack" hidden>Back</button>
            <button type="submit" class="btn btn-primary" id="qNext">Next {ic('i-right')}</button>
            <small>We use your details only to contact you about your project. See our <a href="/privacy-policy/">Privacy Policy</a>.</small>
          </div>
        </form>
      </div>
    </div>
  </section>"""

def styles_explorer(h='h2', hid='sx-h'):
    c0 = COLLS[0]; col0 = c0['c'][0]
    chk = lambda on: f'aria-checked="{str(on).lower()}" tabindex="{0 if on else -1}"'
    GROUPS = [('Most popular', ['mega-olde-towne', 'olde-towne', 'stonehurst', 'brick']),
              ('Tumbled and textured', ['templehurst', 'tuscany']),
              ('Smooth and modern', ['park-plaza', 'plank', 'stonehurst-smooth', 'templehurst-smooth', 'ultra-combo', 'monaco']),
              ('Coastal', ['shellstone', 'aristone'])]
    idx = {c['id']: i for i, c in enumerate(COLLS)}
    def btn(c):
        top = f'<em>{e(c["top"])}</em>' if c.get('top') else ''
        return f'<button type="button" class="sx-coll" role="radio" {chk(idx[c["id"]] == 0)} data-i="{idx[c["id"]]}"><img src="{tex(c["id"], c["c"][0][0], True)}" alt="" loading="lazy"><span><b>{e(c["name"])}</b><span>{e(c["brand"])} · {len(c["c"])} colors</span>{top}</span></button>'
    colls = ''.join(f'<p class="sx-grp">{e(g)}</p>' + ''.join(btn(COLLS[idx[cid]]) for cid in ids if cid in idx) for g, ids in GROUPS)
    sw = ''.join(f'<button type="button" class="sx-c" role="radio" {chk(j == 0)} aria-label="{e(x[1])}" title="{e(x[1])}"><img src="{tex(c0["id"], x[0], True)}" alt=""><i>{e(x[1])}</i></button>' for j, x in enumerate(c0['c']))
    pats = ''.join(f'<button type="button" class="sx-p" role="radio" {chk(k == 0)} data-k="{p}"><canvas aria-hidden="true"></canvas><i>{e(PAT_NAMES[p])}</i></button>' for k, p in enumerate(c0['pats']))
    bt = lambda b: tex(b['tex'][0], b['tex'][1], True) if b['tex'] else tex(c0['id'], col0[0], True)
    bord = ''.join(f'<button type="button" class="sx-c" role="radio" {chk(k == 0)} aria-label="{b["name"]} border" title="{b["name"]}"><img src="{bt(b)}" alt=""><i>{b["name"]}</i></button>' for k, b in enumerate(BORD))
    spaces = ''.join(f'<button type="button" class="sx-sp" role="radio" {chk(k == 0)} data-sp="{sid}" data-type="{e(qt)}">{ic({"patio": "s-patio", "driveway": "s-drive", "pool": "s-pool", "walkway": "s-walk"}[sid])}<span>{e(lab)}</span></button>' for k, (sid, lab, qt, w, d, pk) in enumerate(SPACES))
    seg = lambda opts, on: ''.join(f'<button type="button" data-v="{v}" aria-pressed="{str(v == on).lower()}">{e(t)}</button>' for v, t in opts)
    links = (f'<a href="{c0["url"]}" target="_blank" rel="noopener" id="sxUrl">{ic("i-ext")}Product page</a>'
             f'<a href="{c0["sheet"]}" target="_blank" rel="noopener" id="sxSheet"{"" if c0["sheet"] else " hidden"}>{ic("i-doc")}Data sheet (PDF)</a>')
    cats = ''.join(f'<a href="{u}" target="_blank" rel="noopener">{ic("i-doc" if k == "PDF" else "i-ext")}<span><b>{e(t)}</b><small>{e(k)}</small></span></a>' for t, u, k in CATALOGS)
    return f"""<section class="studio" id="studio" aria-labelledby="{hid}">
    <div class="wrap">
      <div class="sec-intro center">{eyebrow('Play with your project')}<{h} class="display" id="{hid}">Design your space in 3D.</{h}>
        <p class="lede">Pick a space, paver, color and pattern, then add it to your estimate.</p></div>
      <div class="sx">
        <div class="sx-main">
          <div class="sx-stage m3d" id="labStage">
            <img class="lab-poster" src="/assets/lab-poster.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">
            <canvas id="labCanvas" data-3d aria-label="3D view of the chosen space laid with the selected pavers. Drag to look around."></canvas>
            <canvas id="sxPat" class="sx-patc" aria-hidden="true"></canvas>
            <figure class="sx-tex"><img id="sxTex" src="{tex(c0['id'], col0[0])}" alt="{e(c0['name'])} pavers in {e(col0[1])}, close-up" decoding="async" loading="lazy"></figure>
            <div class="lab-dims" id="labDims" aria-hidden="true"><span data-d="w"></span><span data-d="d"></span></div>
            <div class="sx-view" role="group" aria-label="Preview"><button type="button" data-sxv="3d" aria-pressed="true">3D yard</button><button type="button" data-sxv="pat" aria-pressed="false">Pattern</button><button type="button" data-sxv="photo" aria-pressed="false">Close-up</button></div>
            <div class="lab-hud" aria-live="polite"><b id="labName">{e(c0['name'])} · {e(col0[1])}</b><span id="labSpec">{e(PAT_NAMES[c0['pats'][0]])}</span></div>
            <div class="lab-cams" role="group" aria-label="Camera">{seg([('angle', 'Overview'), ('eye', 'Eye level'), ('close', 'Close-up')], 'angle')}</div>
            <div class="lab-zoom"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button></div>
            <p class="lab-hint">{ic('i-drag')}Drag to look around</p>
          </div>
          <div class="lab-ctrl" aria-label="Lighting and finish">
            <div class="lc lc-sun"><label class="lc-l" for="labSun">Time of day <output id="labSunOut">10:00 am</output></label><input type="range" id="labSun" min="6.5" max="19.75" step="0.25" value="10"></div>
            <div class="lc"><span class="lc-l">Finish</span><div class="seg2" data-k="finish">{seg([('natural', 'Natural'), ('sealed', 'Sealed')], 'natural')}</div></div>
            <div class="lc"><span class="lc-l">Joint sand</span><div class="seg2" data-k="sand">{seg([('tan', 'Tan'), ('grey', 'Gray'), ('charcoal', 'Charcoal')], 'tan')}</div></div>
            <button type="button" class="lc-relay" id="labRelay">{ic('i-right')}Lay it again</button>
          </div>
          <div class="sx-real" id="sxReal"></div>
        </div>
        <div class="sx-panel">
          <div class="sp-lbl"><span>1</span>Space</div>
          <div class="sx-spaces" id="sxSpace" role="radiogroup" aria-label="Space">{spaces}</div>
          <div class="sp-lbl"><span>2</span>Paver</div>
          <div class="sx-colls" id="sxColls" role="radiogroup" aria-label="Paver collection">{colls}</div>
          <div class="sx-colls-foot"><button type="button" class="sx-more-colls" id="sxMoreColls" aria-expanded="false" aria-controls="sxColls">Show all {len(COLLS)} collections</button></div>
          <dl class="sx-spec" id="sxSpec"><div><dt>Sizes</dt><dd id="spSizes">{e(c0['sizes'])}</dd></div><div><dt>Surface</dt><dd id="spSurf">{e(c0['surface'])}</dd></div><div><dt>Patterns</dt><dd id="spPats">{len(c0['pats']) + len(c0.get('more', []))}</dd></div></dl>
          <div class="sx-links" id="sxLinks">{links}</div>
          <div class="sp-lbl"><span>3</span>Color <output id="sxColorName">{e(col0[1])}</output></div>
          <div class="sx-sw sx-swl" id="sxSw" role="radiogroup" aria-label="Color">{sw}</div>
          <div class="sp-lbl"><span>4</span>Pattern <output id="sxPatName">{e(PAT_NAMES[c0['pats'][0]])}</output></div>
          <div class="sx-pats" id="sxPats" role="radiogroup" aria-label="Laying pattern">{pats}</div>
          <p class="sx-more" id="sxMore"></p>
          <div class="sx-tp" id="sxTp"></div>
          <div class="sp-lbl"><span>5</span>Border <output id="sxBordName">Charcoal</output></div>
          <div class="sx-sw sx-bord" id="sxBord" role="radiogroup" aria-label="Border">{bord}</div>
          <div class="summary"><small>Your design</small><b id="sumText">{e(c0['name'])} · {e(col0[1])}</b></div>
          {photo_upload('sx-photo')}
          <a class="btn btn-primary" href="/get-a-quote/" id="useDesign">{"Get a free estimate" if INTAKE_PAUSED else "Add this design to my estimate"} {ARROW}</a>
          <p class="studio-note">Colors on screen are approximate. We bring real samples.</p>
        </div>
      </div>
      <div class="cats"><p>Catalogs and data sheets</p>{cats}</div>
    </div>
  </section>"""

def build_section():
    """Exploded 3D cross-section (client 2026-12-15: plain English, no numbered list or "explorer" wording, one caption)."""
    layers = ''.join(f'<li data-short="{e(sh)}">{e(n)}</li>' for n, t, sh in LAYERS)
    return f'''<section class="build light" id="build" aria-labelledby="build-h">
    <div class="build-track" id="buildTrack">
      <div class="wrap build-sticky">
        <div class="build-copy">
          <h2 class="display" id="build-h">Built to last, layer by <em class="ser">layer</em>.</h2>
          <p class="lede">Five layers under every patio, driveway and pool deck keep it flat for years.</p>
          <ol class="layers sr" id="layers">{layers}</ol>
        </div>
        <figure class="build-stage">
          <img class="build-poster" src="/assets/poster-build.webp" alt="" aria-hidden="true" decoding="async" loading="lazy">
          <canvas id="buildCanvas" data-3d aria-label="3D cross-section of a paver installation showing the five layers."></canvas>
          <figcaption class="sr">Cross-section of an iTOP Pavers installation: {e(', '.join(n for n, _, _ in LAYERS))}.</figcaption>
          <div class="ltags" id="ltags"></div>
          <div class="bprog" aria-hidden="true"><span>Together</span><i id="bprog"></i><span>Apart</span></div>
        </figure>
      </div>
    </div>
  </section>'''

def patterns_block(h='h3'):
    def card(c):
        if c['tp']:
            tiles = ''.join(f'<figure class="pv pv-tp"><a href="{x["pdf"]}" target="_blank" rel="noopener" aria-label="{e(x["name"])} layout guide (PDF)"><img src="{x["src"]}" alt="{e(x["name"])} installation pattern for Tremron {e(c["name"])} pavers" loading="lazy" decoding="async"></a><figcaption>{e(x["name"])}</figcaption></figure>' for x in c['tp'])
            n = len(c['tp']); more = ''
        else:
            tiles = ''.join(f'<figure class="pv"><canvas data-pv="{k}" data-coll="{c["id"]}" aria-hidden="true"></canvas><figcaption>{e(PAT_NAMES[k])}</figcaption></figure>' for k in c['pats'])
            n = len(c['pats']) + len(c.get('more', []))
            more = f'<p class="pv-more">Also from Tremron: {e(", ".join(c["more"]))}</p>' if c.get('more') else ''
        return (f'<div class="pv-coll"><div class="pv-head"><{h}>{e(c["name"])}</{h}><p>{e(c["sizes"])} · {e(c["surface"])} · '
                f'{n} patterns</p></div><div class="pv-row">{tiles}</div>{more}</div>')
    return ('<div class="pvs">' + ''.join(card(c) for c in COLLS) + '</div><p class="pv-note">Installation pattern diagrams from Tremron; tap one to open the full layout guide (PDF). '
            'Collections without a published diagram are drawn to their real paver sizes.</p>')

def p_product(c):
    t = TR[c['id']]; crumbs = [('Home', '/'), ('Paver styles', '/styles/'), (c['name'], coll_url(c))]
    hero_img = trimg(t['gallery'][0]['img']) if t['gallery'] else (c['ph'][0]['src'] if c['ph'] else tex(c['id'], c['c'][0][0]))
    aside = f'<figure class="phero-ph"><img src="{hero_img}" alt="Tremron {e(c["name"])} pavers installed" fetchpriority="high" decoding="async"><figcaption>Photo: Tremron</figcaption></figure>'
    lede = c['d']  # short line; Tremron's own description stays further down the page
    main = page_hero(crumbs, 'Tremron pavers', f'{e(c["name"])} pavers', e(lede), aside)
    units = ''.join(f"""<article class="unit"><figure><img src="{trimg(u['img'])}" alt="{e(u['name'])}" loading="lazy" decoding="async"></figure><div><h3>{e(u['name'])}</h3>
        <dl>{''.join(f'<div><dt>{e(k)}</dt><dd>{e(v)}</dd></div>' for k, v in u['specs'])}</dl>{''.join(f'<p class="fine">{e(f)}</p>' for f in u['fine'])}</div></article>""" for u in t['units'])
    cols = ''.join(f"""<div class="cgroup"><h3>{e(g['name'])}</h3><div class="cgrid">{''.join(f'<figure class="csw"><img src="{trimg(x["img"])}" alt="Tremron {e(c["name"])} in {e(x["name"])}" loading="lazy" decoding="async"><figcaption><b>{e(x["name"])}</b><small>{e(x["type"])}</small></figcaption></figure>' for x in g['colors'])}</div>{''.join(f'<p class="fine">{e(f)}</p>' for f in g['fine'])}</div>""" for g in t['colors'])
    pats = ''.join(f'<a class="doc" href="{x["pdf"]}" target="_blank" rel="noopener"><img src="{trimg(x["img"])}" alt="" loading="lazy"><span>{e(x["name"])}</span></a>' for x in t['patterns'])
    sheets = ''.join(f'<a class="doc" href="{x["pdf"]}" target="_blank" rel="noopener"><img src="{trimg(x["img"])}" alt="" loading="lazy"><span>{e(x["name"])}</span></a>' for x in t['sheets'])
    photos = ''.join(gtile(x['th'], x['src'], f'Tremron {c["name"]}', f'{x["color"]} · Photo: Tremron', c['name']) for x in c['ph'])
    try_btn = f'<a class="btn btn-primary" href="/styles/#studio" data-try-coll="{c["id"]}">Design it in 3D {ARROW}</a>'
    main += f"""<section class="sec-tight light" aria-labelledby="spec-h"><div class="wrap">{sec_head('Product specs', 'Sizes, thickness and finish.', 'Published by Tremron.', 'spec-h')}<div class="units">{units}</div></div></section>
    <section class="sec-tight" aria-labelledby="col-h"><div class="wrap">{sec_head('Colors', f'{e(c["name"])} colors.', 'We bring real samples to your estimate.', 'col-h')}{cols}<div class="ctas">{try_btn}</div></div></section>
    <section class="sec-tight light" aria-labelledby="pat-h"><div class="wrap duo docs-duo"><div>{eyebrow('Patterns')}<h2 class="display h-md" id="pat-h">Installation patterns</h2><div class="docs">{pats or '<p class="lede">Laid to the layout we plan with you on site.</p>'}</div></div>
      <div>{eyebrow('Data sheets')}<h2 class="display h-md">Technical data sheets</h2><div class="docs">{sheets or '<p class="lede">Ask us for the technical sheet at your free estimate.</p>'}</div></div></div></section>"""
    if photos:
        main += f"""<section class="sec-tight" aria-labelledby="ph-h"><div class="wrap">{sec_head('Photos', f'{e(c["name"])} paver photos.', 'Real installations in Tremron photos. Tap any photo to see it larger.', 'ph-h')}<div class="gallery pgrid" data-gallery>{photos}</div></div></section>"""
    main += cta_band(f'Like {c["name"]}? Let’s plan your project.')
    prod = {'@type': 'Product', 'name': f'Tremron {c["name"]} pavers', 'brand': {'@type': 'Brand', 'name': 'Tremron'}, 'description': lede, 'image': [U(hero_img)], 'url': U(coll_url(c))}
    page(coll_url(c), f'Tremron {c["name"]} Pavers in Jacksonville | iTOP Pavers', f'Tremron {c["name"]} pavers installed by iTOP Pavers in Jacksonville and Northeast Florida: sizes, colors, patterns, data sheets and real photos. Free estimate.',
         main, [crumbs_node(crumbs), prod], active='styles', data=js_data(False, True), prio='0.7')

def compare_table():
    th = ''.join(f'<th scope="col">{e(c)}</th>' for c in COMPARE_COLS)
    rows = ''.join(f'<tr><th scope="row">{e(r[0])}</th>' + ''.join(f'<td>{e(x)}</td>' for x in r[1:]) + '</tr>' for r in COMPARE)
    return f'<div class="tbl-wrap"><table class="cmp"><caption class="sr">Concrete pavers vs poured concrete vs travertine</caption><thead><tr><td></td>{th}</tr></thead><tbody>{rows}</tbody></table></div>'

def first_sentence(t):
    """First sentence of a long answer (client 2026-12-15: one short line under each heading). Skips "St." / "Dr." abbreviations."""
    m = re.search(r'(?<!\bSt)(?<!\bDr)[.!?](?=\s+[A-Z(])', t)
    return t[:m.end()] if m else t

def cta_band(text='Ready to plan your project?', sub=None, bg='driveway-gated'):
    """Closing estimate band. bg = photo name in assets/photos; service pages pass their own photo so the image matches the service (client 2026-12-12: screen enclosure page showed pavers)."""
    if not (R / 'assets' / 'photos' / f'{bg}.webp').exists(): bg = 'driveway-gated'  # only 640px small copy: too soft for a full-width band
    return f'''<section class="cta-band light" aria-label="Get a free estimate"><div class="wrap"><div class="cta-in"><img class="cta-bg" src="{img(bg, False)}" srcset="{img(bg)} 720w, {img(bg, False)} 1600w" sizes="(max-width:1240px) 100vw, 1240px" alt="" loading="lazy" decoding="async">
      <div><h2 class="display">{e(text)}</h2></div>
      <div class="ctas"><a class="btn btn-primary" href="/get-a-quote/">Get a free estimate {ARROW}</a><a class="btn btn-ghost" href="tel:{BIZ['phone_e164']}">{ic('i-phone')}{BIZ['phone']}</a></div>
    </div></div></section>'''

def page_hero(crumbs, eb, h1, lede, aside='', cls='', bg=None):
    if not aside and bg:
        aside = f'<figure class="phero-ph"><img src="{bg}" alt="" decoding="async" fetchpriority="high"></figure>'
    return f"""<section class="phero {cls}{' has-ph' if aside else ''}" aria-labelledby="h1">
    <div class="wrap phero-in">
      <div class="phero-copy">{crumbs_html(crumbs)}{eyebrow(eb)}<h1 class="display" id="h1">{h1}</h1><p class="lede answer">{lede}</p>
        <div class="ctas"><a class="btn btn-primary" href="/get-a-quote/">Get a free estimate {ARROW}</a><a class="btn btn-ghost" href="tel:{BIZ['phone_e164']}">{ic('i-phone')}{BIZ['phone']}</a></div>
</div>
      {aside}
    </div>
  </section>"""

# ------------------------------------------------------------------ pools-standard sections
PAT_NAME = {k: n for k, n, _, _ in PATTERNS}
def js_data(proj=True, styles=False):
    d = {}
    if proj: d['proj'] = PROJ; d['imgv'] = IMGV
    if styles: d['rooms'] = [dict(id=a, coll=c, col=cl, pat=pk) for a, _, _, c, cl, pk, _, _ in ROOMS]; d['colls'] = COLLS; d['bord'] = BORD; d['patn'] = PAT_NAMES; d['spaces'] = [dict(id=a, label=b, type=c, w=w, d=dd, pat=k) for a, b, c, w, dd, k in SPACES]
    return d

# ------------------------------------------------------------------ pages
def ba_section():
    """Before/after slider; on home only when BA_ON_HOME is True (real iTOP before/after photos)."""
    BA = BA_SETS
    k0 = BA[0]
    return f"""<section class="ba-sec light" id="before-after" aria-labelledby="ba-h"><div class="wrap">
      <div class="sec-intro center">{eyebrow('Before & after')}<h2 class="display" id="ba-h">See the difference.</h2><p class="lede">{e(BA_INTRO)} Drag the handle to compare.</p></div>
      <div class="ba-tabs" role="tablist" aria-label="Project">{''.join(f'<button type="button" role="tab" aria-selected="{str(k == 0).lower()}" data-ba="{sid}" data-ar="{ar}" data-alt-b="{e(ab)}" data-alt-a="{e(aa)}" data-a="/assets/ba-{sid}-after.webp" data-b="/assets/ba-{sid}-before.webp">{e(lab)}</button>' for k, (sid, lab, ar, ab, aa) in enumerate(BA))}</div>
      <div class="ba" id="ba" style="--pos:{k0[2]}"><img class="ba-a" src="/assets/ba-{k0[0]}-after.webp" alt="{e(k0[4])}" decoding="async" loading="lazy"><div class="ba-b"><img src="/assets/ba-{k0[0]}-before.webp" alt="{e(k0[3])}" decoding="async" loading="lazy"></div>
        <span class="ba-l ba-lb">Before</span><span class="ba-l ba-la">After</span><input type="range" min="0" max="100" value="50" aria-label="Compare before and after" class="ba-r"><span class="ba-h" aria-hidden="true"></span></div>
      <p class="ba-note">{e(BA_NOTE)} <a href="/get-a-quote/">Get a free estimate for your own transformation</a></p></div></section>"""

def p_home():
    """Home, calm version (client call 2026-12-15: "too busy", "less is more", big pictures, two lines of copy).
    9 sections: hero, trust, services, 3D rooms, projects, process, where we work, FAQ + reviews, estimate form.
    Moved off home: brand marquee, estimate simulator band (the simulator still opens from the form), "Built to last"
    (now on /services/), meet the manager (on /about/), the office map (address now in "Where we work")."""
    H = HERO
    offer = (f'<p class="hero-offer" id="heroOffer"><span>{e(MONTHLY_OFFER)}</span><button type="button" aria-label="Dismiss the offer">&times;</button></p>'
             if MONTHLY_OFFER else '')
    hero = f"""<section class="hero" aria-labelledby="h1">
    <div class="hero-media" aria-hidden="true">
      <picture><source media="(max-width:899px)" srcset="/assets/hero-poster-sm.webp"><img class="hero-poster" src="/assets/hero-poster.webp" alt="" fetchpriority="high" decoding="async"></picture>
      <video class="hero-video" id="heroVideo" muted loop playsinline preload="none" poster="/assets/hero-poster.webp" data-src="/assets/hero.mp4" data-src-sm="/assets/hero-sm.mp4"></video>
    </div>
    <div class="hero-shade" aria-hidden="true"></div>
    <div class="wrap hero-in">
      <h1 class="display hero-h" id="h1">{e(H['h1_pre'])} <em class="ser">{e(H['h1_em'])}</em>{e(H['h1_post'])}</h1>
      <p class="hero-sub">{e(H['lede'])}</p>
      <p class="hero-lic">{ic('i-shield')}<span>Licensed &amp; insured · {BIZ['licence']}</span></p>
      <div class="ctas"><a class="btn btn-primary" href="/get-a-quote/">Get a free estimate {ARROW}</a><a class="btn btn-light" href="#rooms">{ic('i-cube')}See it in 3D</a></div>
      {offer}
    </div>
    <button type="button" class="hero-vctl" id="heroVctl" aria-label="Pause background video" hidden>{ic('i-pause', 'vp-pause')}{ic('i-play', 'vp-play')}</button>
  </section>"""
    tiles = [('Patios', SVC['patios'], 'patio-firepit-lake'), ('Driveways', SVC['driveways'], 'driveway-gated'),
             ('Pool decks', SVC['pool-decks'], 'pool-deck'), ('Outdoor living', None, 'screen-enclosure')]
    def svc_tile(t, s_, im):
        href = svc_url(s_) if s_ else '/services/#living'
        return f'<a class="svc4-c" href="{href}"><img src="{img(im)}" srcset="{img(im)} 640w, {img_big(im)} 1400w" sizes="(max-width:900px) 46vw, 23vw" alt="" loading="lazy" decoding="async"><span class="svc4-t"><b>{e(t)}</b></span>{ic("i-arrow", "go")}</a>'
    h2a, h2b = SVC_HEAD['h2'].rsplit(' ', 1)
    intro = f"""<section class="intro" id="intro" aria-labelledby="intro-h">
    <div class="wrap">
      <div class="sec-intro center"><h2 class="display" id="intro-h">{e(h2a)} <em class="ser">{e(h2b.rstrip('.'))}</em>.</h2>
        <p class="lede">{e(SVC_HEAD['lede'])}</p></div>
      <div class="svc4">{''.join(svc_tile(*x) for x in tiles)}</div>
    </div>
  </section>"""
    pres = ''.join(f'<button type="button" role="radio" aria-checked="{str(k == 0).lower()}" data-room="{rid}" data-coll="{cid}" data-col="{col}" data-pat="{pk}" data-type="{e(qt)}">{ic(icn)}<span>{e(lab)}</span></button>' for k, (rid, lab, icn, cid, col, pk, qt, sp) in enumerate(ROOMS))
    centers = [('fire', 'Fire pit'), ('fireplace', 'Fireplace'), ('dining', 'Dining table'), ('pool', 'Plunge pool'), ('none', 'Open patio')]
    addons = [('bench', 'Seat wall bench'), ('kitchen', 'Outdoor kitchen'), ('seating', 'Lounge seating'), ('pergola', 'Pergola'), ('planting', 'Planting')]
    copts = ''.join(f'<option value="{c["id"]}">{e(c["name"])}</option>' for c in COLLS)
    roomsec = f"""<section class="rooms light sand" id="rooms" aria-labelledby="rooms-h"><div class="wrap">
      <div class="sec-intro center"><h2 class="display" id="rooms-h">See your patio in <em class="ser">3D</em>.</h2>
        <p class="lede">Pick a room, add what you want and choose your pavers.</p></div>
      <div class="rooms-in">
      <figure class="rooms-stage" id="roomStage"><img class="rooms-poster" src="/assets/rooms-poster.webp" alt="" aria-hidden="true" decoding="async" loading="lazy"><canvas id="roomCanvas" data-3d aria-label="3D preview of your outdoor room. Drag to turn it."></canvas><figcaption id="roomCap"></figcaption><p class="rooms-hint">{ic('i-drag')}Drag to turn</p></figure>
      <div class="rooms-copy" id="roomCfg">
        <p class="rc-l">Start from</p>
        <div class="rooms-opts" id="roomOpts" role="radiogroup" aria-label="Start from a room">{pres}</div>
        <p class="rc-l">Centerpiece</p>
        <div class="rc-chips" id="roomCenter" role="radiogroup" aria-label="Centerpiece">{''.join(f'<button type="button" role="radio" aria-checked="{str(k == 0).lower()}" data-v="{v}">{e(t)}</button>' for k, (v, t) in enumerate(centers))}</div>
        <p class="rc-l">Add to your room</p>
        <div class="rc-chips rc-add" id="roomAdd">{''.join(f'<button type="button" aria-pressed="{str(v in ("bench", "seating", "planting")).lower()}" data-v="{v}">{e(t)}</button>' for v, t in addons)}</div><p class="rc-note" id="roomNote" aria-live="polite"></p>
        <p class="rc-l">Pavers <output id="roomPavName"></output></p>
        <div class="rc-pav"><select id="roomColl" aria-label="Tremron paver collection">{copts}</select><div class="rc-pat" id="roomPat" role="radiogroup" aria-label="Laying pattern"></div></div>
        <div class="rc-sw" id="roomSw" role="radiogroup" aria-label="Color"></div>
        <div class="ctas"><a class="btn btn-primary" href="#quote" id="roomGo">{"Get a free estimate" if INTAKE_PAUSED else "Add this room to my estimate"} {ARROW}</a><a class="btn btn-ghost" href="/design/">Open the full 3D studio</a></div>
      </div></div></div></section>"""
    # six large photos of real iTOP jobs (no example designs, no spa "fountain" photo: client found it confusing)
    picks = ['driveway-curved', 'patio-circle', 'driveway-3car', 'driveway-terracotta', 'driveway-long', 'driveway-border']
    pmap = {p['img']: p for p in PROJ}
    def hp(p):
        return (f'<button type="button" class="proj hpj" data-f="{e(p["t"])}" data-img="{p["img"]}" data-src="{img_big(p["img"])}" data-title="{e(p["title"])}" data-sub="{e(p["sub"])}">'
                f'<img src="{img_big(p["img"])}" alt="{e(p["title"])}: {e(p["sub"])}, by iTOP Pavers" loading="lazy" decoding="async"><span class="hpj-t">{e(p["title"])}</span></button>')
    work = f"""<section class="work" id="work" aria-labelledby="work-h"><div class="wrap">
      <div class="sec-intro center"><h2 class="display" id="work-h">Our recent <em class="ser">work</em>.</h2><p class="lede">Real iTOP Pavers jobs in Northeast Florida.</p></div>
      <div class="hpj-grid" data-gallery>{''.join(hp(pmap[k]) for k in picks if k in pmap)}</div>
      <div class="work-foot"><a class="btn btn-ghost" href="/projects/">See all projects {ARROW}</a></div></div></section>"""
    faq = f"""<section id="faq" class="faq-sec" aria-labelledby="faq-h"><div class="wrap faq-wrap">
    <div class="faq-side"><h2 class="display h-md" id="faq-h">Questions homeowners <em class="ser">ask</em>.</h2>
      <p class="more-link"><a href="/faq/">See all FAQs {ARROW}</a></p>
</div>
    {faq_list(HOME_FAQ[:6])}
  </div></section>"""
    main = f"""{hero}
  {trust_bar()}
  {intro}
  {roomsec}
  {work}
  {reviews_section()}
  {ba_section() if BA_ON_HOME else ''}
  {process_section(light=True)}
  {memories_section()}
  {areas_section()}
  {location_section()}
  {faq}
  {comfort_section()}
  {quote_form(reviews=False)}"""
    page('/', 'Paver Contractor in Jacksonville, FL | iTOP Pavers',
         'iTOP Pavers builds paver patios, driveways, pool decks and outdoor living in Duval, St. Johns, Clay and Nassau counties. Licensed & insured, CBC 1264958.',
         main, [service_node(s) for s in SERVICES] + [faq_node(HOME_FAQ[:6], '/')], data=js_data(True, True), prio='1.0', body='home')

def p_services():
    crumbs = [('Home', '/'), ('Services', '/services/')]
    main = page_hero(crumbs, 'Services', 'Paver & outdoor living services in Northeast Florida',
                     'Pavers and outdoor living across Northeast Florida, from one team.', bg=img('driveway-gated', False))
    main += services_section('Pavers and outdoor living, from one team.', 'Choose a service to see how we build it.')
    main += build_section() + process_section() + cta_band()
    page('/services/', 'Paver & Outdoor Living Services | iTOP Pavers Jacksonville',
         'Paver patios, driveways, pool decks, walkways, maintenance, fiberglass pools, outdoor kitchens, pergolas, fire pits and screen enclosures in Northeast Florida.',
         main, [service_node(s) for s in SERVICES] + [crumbs_node(crumbs)], prio='0.9')

def p_service(s):
    crumbs = [('Home', '/'), ('Services', '/services/'), (s['name'], svc_url(s))]
    photos = [p for p in PROJ if p['svc'] == s['slug']] or [p for p in PROJ if s['img'] and p['img'] == s['img']]
    big = bool(s['img']) and (R / 'assets' / 'photos' / f"{s['img']}.webp").exists()
    note = s.get('img_note', 'iTOP Pavers project')
    alt = s['name'] if s.get('img_note') else f'{s["name"]} by iTOP Pavers'
    cap = 'Photo: Belgard' if 'Belgard' in note else ('' if s.get('img_note') else note)
    aside = (f'<figure class="phero-ph"><img src="{img(s["img"], not big)}" alt="{e(alt)}" fetchpriority="high" decoding="async">{f'<figcaption>{e(cap)}</figcaption>' if cap else ''}</figure>'
             if s['img'] else f'<div class="phero-ic">{ic(s["icon"])}<p>{e(s["card"])}</p></div>')
    inc = ''.join(f'<li>{e(x)}</li>' for x in s['included'][:3])  # client 2026-12-15: at most 3 bullets
    proc = PAVER_PROCESS if s['group'] == 'Pavers' else LIVING_PROCESS
    steps = ''.join(f'<li class="step"><div class="n">0{i + 1}</div><h3>{e(t)}</h3><p>{e(d)}</p></li>' for i, (t, d) in enumerate(proc))
    related = [x for x in SERVICES if x['group'] == s['group'] and x['slug'] != s['slug']][:4]
    extra = ''
    extra = ''  # patterns and the materials comparison live on /styles/ only (client 2026-12-15: less busy)
    gallery = ''
    if photos:
        prev_light = bool(extra) and extra.rstrip().endswith('</section>') and 'cmp-h' not in extra  # patterns (light) was last
        gallery = f'<section class="sec-tight{"" if prev_light else " light"}" aria-labelledby="gal-h"><div class="wrap">{sec_head("Recent work", e(s["nav"]) + " we have built.", "Real iTOP Pavers jobs.", "gal-h")}{projects_block(photos, filters=False)}<div class="proj-more"><p>See driveways, pool decks, patios and more.</p><a class="btn btn-ghost" href="/projects/">All projects {ARROW}</a></div></div></section>'
    # light/dark rhythm: process (dark) -> patterns (light) -> compare (dark) -> recent work -> design ideas, each opposite the one above
    last_light = False
    if 'pat-h' in extra: last_light = True
    if 'cmp-h' in extra: last_light = False
    if gallery: last_light = ' light"' in gallery.split('>', 1)[0]
    ideas = ''
    cats = INSPO_FOR.get(s['slug'])
    if cats and inspo_items(cats):
        ideas = (f'<section class="sec-tight{"" if last_light else " light"}" aria-labelledby="idea-h"><div class="wrap">'
                 f'{sec_head("Design ideas", e(s["nav"]) + ": ideas to start from.", "Bring a favorite to your free estimate.", "idea-h")}{inspo_block(cats, strip=True)}</div></section>')
    main = page_hero(crumbs, s['group'], e(s['h1']), e(first_sentence(s['answer'])), aside, bg=img(s['img']) if s['img'] else None)
    main += f'''<section class="svc-body light" aria-labelledby="inc-h"><div class="wrap svc-cols">
      <div>
        <h2 class="display h-md" id="inc-h">What’s included</h2>
        <ul class="ticks big">{inc}</ul>
      </div>
      <aside class="svc-aside" aria-label="Free estimate">
        <p class="eyebrow">Free estimate</p><p class="aside-h">Plan your project with us.</p>
        <p>We visit, measure and give you a written estimate.</p>
        <a class="btn btn-primary" href="/get-a-quote/" data-q="{e(s['type'])}">Get a free estimate {ARROW}</a>
        <a class="aside-call" href="tel:{BIZ['phone_e164']}">{ic('i-phone')}{BIZ['phone']}</a>
      </aside>
    </div></section>
    <section class="process sec-tight" aria-labelledby="sp-h"><div class="wrap">{sec_head('How we work', 'Our ' + e(s['nav'].lower()) + ' process.', 'From first visit to final inspection.', 'sp-h')}<ol class="steps" id="steps">{steps}</ol></div></section>
    {extra}{gallery}{ideas}
    <section class="sec-tight light" aria-labelledby="sfaq-h"><div class="wrap faq-wrap">
      <div class="faq-side">{eyebrow('FAQ')}<h2 class="display" id="sfaq-h">{e(s['nav'])}: common questions.</h2><p class="more-link"><a href="/faq/">All questions and answers {ARROW}</a></p></div>
      {faq_list(s['faqs'])}
    </div></section>
    <section class="sec-tight" aria-labelledby="rel-h"><div class="wrap">{sec_head('Related services', 'Often built together.', 'Planned and built by one team.', 'rel-h')}<div class="svc-grid rel">{''.join(svc_card(x) for x in related)}</div></div></section>
    {cta_band('Ready to plan your ' + s['name'].lower() + ' project?', bg=s['img'] or 'driveway-gated')}'''
    page(svc_url(s), s['title'], s['desc'], main, [service_node(s), faq_node(s['faqs'], svc_url(s)), crumbs_node(crumbs)], active=s['group'], data=js_data(True, True), prio='0.9')

def belgard_block():
    """Belgard collections we also install. Colors vary by region, so they are confirmed at the estimate. Photos: Belgard (credited, not watermarked)."""
    cards = ''.join(f'''<article class="bel"><figure><img src="/img/pavers/belgard-{b["id"]}.webp" alt="Belgard {e(b["name"])} pavers" loading="lazy" decoding="async"{' style="object-position:50% 85%"' if b["id"] == "papyrus" else ''}><figcaption>Photo: Belgard</figcaption></figure>
      <h3>{e(b["name"])}</h3><p>{e(b["d"])}</p>{f'<p class="bel-sz">{e(b["sizes"])}</p>' if b["sizes"] else ''}</article>''' for b in BELGARD)
    also = ' and '.join(BELGARD_ALSO)
    return f'''<section class="sec-tight light" id="belgard" aria-labelledby="bel-h"><div class="wrap">{sec_head('Also available', 'Belgard pavers, on request.', 'Colors vary by region, so we confirm them at your estimate.', 'bel-h')}
      <div class="bels">{cards}</div><p class="bel-also">Also ask us about {e(also)}.</p></div></section>'''

def p_styles():
    crumbs = [('Home', '/'), ('Paver styles', '/styles/')]
    main = page_hero(crumbs, 'Paver styles', 'Paver styles, colors & patterns',
                     f'We install all {len(COLLS)} Tremron collections, and Belgard on request.', cls='short edge-dark', bg=img_big('driveway-border'))
    main += f'''<section class="sec-tight light" aria-labelledby="col-h"><div class="wrap">{sec_head('Collections', f'The {len(COLLS)} Tremron collections we install.', 'We bring real samples to your free estimate.', 'col-h')}
      <div class="colls">{''.join(f'<a class="coll" href="{coll_url(c)}"><img src="{c["ph"][0]["th"] if c["ph"] else tex(c["id"], c["c"][0][0])}" alt="{e(c["name"])} pavers" loading="lazy" decoding="async"><h3>{e(c["name"])}</h3><p>{e(c["d"])}</p><p class="blends">{e(c["sizes"])} · {len(c["c"])} colors · View specs</p></a>' for c in COLLS)}</div></div></section>'''
    main += styles_explorer('h2', 'sx-h2')
    main += f'''<section class="sec-tight light" aria-labelledby="pat-h"><div class="wrap">{sec_head('Installation patterns', 'Patterns for each collection.', 'Drawn to scale for each collection.', 'pat-h')}{patterns_block()}</div></section>
    <section class="sec-tight" aria-labelledby="cmp-h"><div class="wrap">{sec_head('Compare materials', 'Pavers vs concrete vs travertine.', 'The three most common surfaces in Florida, side by side.', 'cmp-h')}{compare_table()}</div></section>
    {belgard_block()}

    {cta_band('Found a style you like?')}'''
    page('/styles/', 'Paver Styles, Colors & Patterns | iTOP Pavers Jacksonville',
         'All 14 Tremron paver collections in every color, plus Belgard. See them laid to scale and compare pavers, concrete and travertine. iTOP Pavers, Jacksonville.',
         main, [crumbs_node(crumbs), {'@type': 'ItemList', '@id': U('/styles/#collections'), 'name': 'Tremron paver collections installed by iTOP Pavers',
                'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'item': {'@type': 'Product', 'name': f'Tremron {c["name"]} pavers', 'brand': {'@type': 'Brand', 'name': 'Tremron'},
                'description': c['d'], 'image': U(tex(c['id'], c['c'][0][0])), 'url': c['url']}} for i, c in enumerate(COLLS)]}], active='styles', data=js_data(False, True), prio='0.8')

def p_projects():
    crumbs = [('Home', '/'), ('Projects', '/projects/')]
    main = page_hero(crumbs, 'Projects', 'Paver projects in Northeast Florida',
                     'Real iTOP Pavers jobs, built by our own crew.', cls='short', bg=img('patio-circle', False))
    main += f'<section class="sec-tight light" aria-label="Project gallery"><div class="wrap">{projects_block(PROJ)}</div></section>'
    main += f'<section class="sec-tight" id="ideas" aria-labelledby="ideas-h"><div class="wrap">{sec_head("Design ideas", "Ideas to start from.", "Bring a favorite to your free estimate.", "ideas-h")}{inspo_block()}</div></section>'
    main += cta_band('Planning something similar?')
    gal = {'@type': 'ImageGallery', '@id': U('/projects/#gallery'), 'name': 'iTOP Pavers projects', 'image': [{'@type': 'ImageObject', 'contentUrl': U(img(p['img'], not p.get('full'))), 'name': p['title'], 'description': p['sub']} for p in PROJ]}
    page('/projects/', 'Paver Projects in Jacksonville & NE Florida | iTOP Pavers',
         'Real iTOP Pavers projects: paver driveways, pool decks, patios, entries and screen enclosures across Jacksonville and Northeast Florida. See the photos.',
         main, [crumbs_node(crumbs), gal], active='projects', data=js_data(True), prio='0.8')

def p_about():
    crumbs = [('Home', '/'), ('About', '/about/')]
    aside = (f'<figure class="phero-ph portrait"><img src="{img(OWNER_PHOTO, False)}" alt="{e(BIZ["manager"])}, manager of iTOP Pavers" fetchpriority="high" decoding="async"></figure>' if OWNER_PHOTO
             else f'<figure class="phero-ph"><img src="{img("driveway-gated", False)}" alt="Gated entry driveway with tumbled pavers and a charcoal soldier course, built by iTOP Pavers" fetchpriority="high" decoding="async"><figcaption>Gated entry driveway · iTOP Pavers</figcaption></figure>')
    main = page_hero(crumbs, 'About iTOP Pavers', 'A licensed and insured paver contractor led by a builder',
                     f'A Jacksonville paver contractor, led by {BIZ["manager"]}.', aside)
    story = ''.join(f'<p>{e(p)}</p>' for p in ABOUT['story'])
    diff = [('One team for the whole backyard', 'Pavers, fiberglass pools, outdoor kitchens, pergolas and screen enclosures, planned together.'),
            ('Approvals handled', 'We take care of HOA, engineering and permit approvals.'),
            ('Built from the base up', 'A five-layer installation that stays flat through Florida heat and storms.'),
            ('Licensed, insured and local', f'Florida contractor {BIZ["licence"]}, with an office in Jacksonville.')]
    main += f'''<section class="svc-body light" aria-labelledby="story-h"><div class="wrap svc-cols">
      <div class="prose-lite"><h2 class="display h-md" id="story-h">How it all began</h2><p class="lede">{e(ABOUT['intro'])}</p>{story}
        <h2 class="display h-md">What makes iTOP different</h2><ul class="why">{''.join(f'<li><b>{e(t)}</b><span>{e(d)}</span></li>' for t, d in diff)}</ul></div>
      <aside class="svc-aside" aria-label="Company details"><p class="eyebrow">Company details</p><p class="aside-h">{BIZ['legal_name']}</p>
        <address class="nap"><span>{e(BIZ['street'])}<br>{BIZ['city']}, {BIZ['region']} {BIZ['zip']}</span><a href="tel:{BIZ['phone_e164']}">{BIZ['phone']}</a><a href="mailto:{BIZ['email']}">{BIZ['email']}</a></address>
        {hours_html()}
        <p class="lic-note">{ic('i-shield')}Licensed & insured Florida contractor {BIZ['licence']}</p>
        <a class="btn btn-primary" href="/get-a-quote/">Get a free estimate {ARROW}</a></aside>
    </div></section>
    {process_section()}{cta_band()}'''
    person = {'@type': 'Person', '@id': U('/about/#manager'), 'name': BIZ['manager'], 'jobTitle': 'Manager', 'worksFor': {'@id': BID}}
    if OWNER_PHOTO: person['image'] = U(f'/img/{OWNER_PHOTO}.webp')
    page('/about/', 'About iTOP Pavers | Licensed & Insured Paver Contractor, Jacksonville',
         f'Meet iTOP Pavers: a licensed and insured Florida contractor ({BIZ["licence"]}) in Jacksonville, led by {BIZ["manager"]}, building patios, driveways and pool decks.',
         main, [crumbs_node(crumbs), person], active='about', prio='0.7')

def p_area():
    crumbs = [('Home', '/'), ('Service area', '/service-area/')]
    main = page_hero(crumbs, 'Service area', 'Paver contractor serving Northeast Florida',
                     f'{len(TOWN_NAMES)} communities across Northeast Florida, from our Jacksonville office.', cls='short', bg=img('driveway-long'))
    # Town pages: CITIES in site_data (local permits, ground and coast). TODO(client): which real jobs were in each town -> CITIES 'jobs'.
    main += f'''<section class="sec-tight light" aria-label="Map and towns"><div class="wrap duo">{area_card('h2', more=False)}
      <div class="card"><p class="eyebrow">Not on the list?</p><h2 class="display" style="font-size:clamp(24px,2.6vw,34px)">Call and ask.</h2>
        <p class="lede">Town not listed? Call {BIZ['phone']}.</p>
        <h3 class="h-sm">Town pages</h3><ul class="ticks">{''.join(f'<li><a href="{city_url(c)}">Pavers in {e(c["name"])}</a></li>' for c in CITIES)}</ul>
        <h3 class="h-sm">Services we offer in every town</h3><ul class="ticks">{''.join(f'<li><a href="{svc_url(s)}">{e(s["name"])}</a></li>' for s in SERVICES)}</ul></div>
    </div></section>{cta_band()}'''
    page('/service-area/', 'Service Area: Jacksonville & NE Florida | iTOP Pavers',
         'iTOP Pavers serves Jacksonville, St. Augustine, Ponte Vedra Beach, Nocatee, St. Johns, Orange Park, Fernandina Beach and nearby Northeast Florida towns.',
         main, [crumbs_node(crumbs)], prio='0.7')

def city_url(c): return f'/service-area/{c["slug"]}/'

def p_city(c):
    crumbs = [('Home', '/'), ('Service area', '/service-area/'), (c['name'], city_url(c))]
    main = page_hero(crumbs, c['county'], f'Paver contractor in {e(c["name"])}, FL', f'Patios, driveways and pool decks in {e(c["name"])}. Free on-site estimates.', cls='short', bg=img_big(c['img']))
    pts = ''.join(f'<li><h3>{e(t)}</h3><p>{e(x)}</p></li>' for t, x in c['pts'])
    main += f'''<section class="sec-tight light" aria-labelledby="loc-pts"><div class="wrap">{sec_head(f'Building in {e(c["name"])}', 'What we plan for here.', 'What we check first at your free visit.', 'loc-pts')}<ul class="city-pts">{pts}</ul></div></section>'''
    cards = ''.join(f'<a class="svc4-c" href="{svc_url(s)}"><img src="{img(s["img"], not (R / "assets" / "photos" / (s["img"] + ".webp")).exists())}" alt="{e(s["name"])} by iTOP Pavers" loading="lazy" decoding="async"><span class="svc4-t"><b>{e(s["name"])}</b><small>{e(s["card"])}</small></span>{ic("i-arrow", "go")}</a>' for s in PAVERS if s['slug'] != 'paving-maintenance')
    more = ''.join(f'<a href="{svc_url(s)}">{e(s["name"])}</a>' for s in LIVING + [SVC['paving-maintenance']])
    main += f'''<section class="intro" aria-labelledby="city-svc"><div class="wrap">{sec_head('Services', f'What we build in {e(c["name"])}.', 'Pavers from Tremron and Belgard, laid on a compacted stone base by our own crew.', 'city-svc')}<div class="svc4">{cards}</div><div class="svc-more"><span>Also from our crew</span>{more}</div></div></section>'''
    jobs = [p for p in PROJ if p['img'] in c.get('jobs', [])] or PROJ[:6]
    local = bool(c.get('jobs'))
    main += f'''<section class="sec-tight light" aria-labelledby="city-work"><div class="wrap">{sec_head('Our work', f'Recent jobs in {e(c["name"])}.' if local else 'Recent iTOP Pavers jobs.', 'Real iTOP Pavers jobs. Tap a photo to see it larger.' if local else 'Real jobs by our crew across Northeast Florida. Tap a photo to see it larger.', 'city-work')}{projects_block(jobs, filters=False)}<div class="proj-more"><p>See driveways, pool decks, patios and more.</p><a class="btn btn-ghost" href="/projects/">All projects {ARROW}</a></div></div></section>'''
    others = ''.join(f'<a href="{city_url(x)}">{e(x["name"])}</a>' for x in CITIES if x is not c)
    main += f'''<section class="faq-sec" aria-labelledby="faq-h"><div class="wrap faq-wrap">
    <div class="faq-side">{eyebrow('FAQ')}<h2 class="display h-md" id="faq-h">Pavers in {e(c["name"])}: your questions.</h2><p class="lede">Straight answers about permits, approvals and the free estimate.</p><p class="more-link"><a href="/faq/">All questions {ARROW}</a></p><p class="city-more"><span>We also build in</span>{others}<a href="/service-area/">All towns</a></p></div>
    {faq_list(c['faqs'])}</div></section>{cta_band(f'Planning a project in {c["name"]}?')}'''
    svc = {'@type': 'Service', '@id': U(city_url(c)) + '#service', 'name': f'Paver installation in {c["name"]}, FL', 'serviceType': 'Paver installation',
           'provider': {'@id': BID}, 'areaServed': {'@type': 'City', 'name': f'{c["name"]}, FL', 'containedInPlace': {'@type': 'AdministrativeArea', 'name': f'{c["county"]}, FL'}}, 'url': U(city_url(c))}
    page(city_url(c), f'Paver Contractor in {c["name"]}, FL | iTOP Pavers',
         f'Paver patios, driveways, pool decks and walkways in {c["name"]}, FL ({c["county"]}). Licensed & insured, {BIZ["licence"]}. Free on-site estimate from iTOP Pavers.',
         main, [svc, faq_node(c['faqs'], city_url(c)), crumbs_node(crumbs)], data=js_data(True), prio='0.7')

def p_faq():
    crumbs = [('Home', '/'), ('FAQ', '/faq/')]
    groups = [('General questions', FAQ, None)] + [(s['name'], s['faqs'], s) for s in SERVICES]
    toc = ''.join(f'<li><a href="#faq-{i}">{e(n)}</a></li>' for i, (n, _, _) in enumerate(groups))
    def grp(i, n, qs, s):
        more = f'<p class="more-link"><a href="{svc_url(s)}">More about {e(s["name"].lower())} {ARROW}</a></p>' if s else ''
        return f'<section class="faq-group" id="faq-{i}" aria-labelledby="fg-{i}"><h2 class="display h-md" id="fg-{i}">{e(n)}</h2>{faq_list(qs)}{more}</section>'
    body = ''.join(grp(i, n, qs, s) for i, (n, qs, s) in enumerate(groups))
    main = page_hero(crumbs, 'FAQ', 'Paver & outdoor living questions, answered',
                     'Straight answers to the questions homeowners ask most.', cls='short', bg=img('pool-deck'))
    main += f'<section class="sec-tight light"><div class="wrap faq-page"><nav class="faq-toc" aria-label="FAQ topics"><p class="eyebrow">Topics</p><ul>{toc}</ul></nav><div>{body}</div></div></section>'
    main += cta_band('Still have a question?')
    allq = [qa for _, qs, _ in groups for qa in qs]
    page('/faq/', 'Paver FAQ: Patios, Driveways & Pool Decks | iTOP Pavers',
         'Answers to common questions about paver patios, driveways, pool decks, permits, HOA, maintenance, warranty and financing in Northeast Florida. iTOP Pavers.',
         main, [faq_node(allq, '/faq/'), crumbs_node(crumbs)], active='faq', prio='0.8')

def p_contact():
    """Contact: one sentence, then two matching label/value lists (client 2026-12-15: the hours block looked "weird")."""
    crumbs = [('Home', '/'), ('Contact', '/contact/')]
    maps = 'https://www.google.com/maps/search/?api=1&query=' + ADDRESS_ONE_LINE.replace(' ', '+').replace(',', '%2C')
    main = page_hero(crumbs, 'Contact', 'Contact iTOP Pavers', 'Call, WhatsApp, email or visit our Jacksonville office. Estimates are free.', cls='short', bg=img('driveway-gated', False))
    reach = [('Call', f'<a href="tel:{BIZ["phone_e164"]}">{BIZ["phone"]}</a>'),
             ('WhatsApp', f'<a href="{BIZ["whatsapp"]}" target="_blank" rel="noopener" aria-label="Message iTOP Pavers on WhatsApp">Message us</a>'),
             ('Email', f'<a href="mailto:{BIZ["email"]}">{BIZ["email"]}</a>'),
             ('Office', f'{e(BIZ["street"])}<br>{BIZ["city"]}, {BIZ["region"]} {BIZ["zip"]}<br><a href="{e(maps)}" target="_blank" rel="noopener">Open in Google Maps</a>')]
    dl = lambda rows: '<dl class="cinfo">' + ''.join(f'<dt>{t}</dt><dd>{v}</dd>' for t, v in rows) + '</dl>'
    main += f"""<section class="sec-tight light" aria-label="Contact details"><div class="wrap cinfo-wrap">
      <div><h2 class="display h-md">How to get in touch</h2>{dl(reach)}</div>
      <div><h2 class="display h-md">Office hours</h2>{dl(BIZ['hours'])}</div>
    </div></section>"""
    main += quote_form('h2')
    page('/contact/', 'Contact iTOP Pavers | (904) 525-9191 | Jacksonville, FL',
         f'Call or WhatsApp {BIZ["phone"]}, email {BIZ["email"]} or visit 6510 Columbia Park Dr, Jacksonville. Office {BIZ["days"]}. Free on-site estimates.',
         main, [crumbs_node(crumbs)], data=js_data(False, True), prio='0.7')

def p_subs():
    """Become a subcontractor (client 2026-12-15): our own form in the quote-form style. Posts into the client's Google
    Form (responses stay where they are) and, with SUBS_WEBHOOK set, to GoHighLevel too."""
    crumbs = [('Home', '/'), ('Subcontractors', '/subcontractors/')]
    main = page_hero(crumbs, 'Work with us', e(SUBS['h1']), e(SUBS['lede']), cls='short')
    main = re.sub(r'<div class="ctas">.*?</div>', f'<div class="ctas"><a class="btn btn-primary" href="#apply">Apply now {ARROW}</a></div>', main, count=1, flags=re.S)
    need = ''.join(f'<li>{e(x)}</li>' for x in SUBS['need'])
    trades = ''.join(f'<label class="opt"><input type="checkbox" name="trades" value="{e(t)}"><span>{e(t)}</span></label>' for t in SUBS['trades'])
    years = ''.join(f'<option>{e(y)}</option>' for y in SUBS['years'])
    yn = lambda n: ''.join(f'<label class="opt"><input type="radio" name="{n}" value="{v}"><span>{v}</span></label>' for v in ('Yes', 'No'))
    if INTAKE_PAUSED:
        main = main.replace('href="#apply">Apply now', 'href="#apply">How to apply', 1)
        main += f"""<section class="sec-tight light sand subs" id="apply" aria-labelledby="apply-h"><div class="wrap subs-in">
      <aside class="subs-side"><h2 class="display h-md" id="apply-h">How to <em class="ser">apply</em>.</h2>
        <p>Have these ready:</p><ul class="ticks">{need}</ul>
        <p class="subs-note">{e(SUBS['note'])}</p></aside>
      <div class="subs-paused"><p class="lede">Send us a message in the chat or give us a call and tell us about your trade.</p>
        <div class="ctas"><button type="button" class="btn btn-primary" data-chat>Chat with us {ARROW}</button><a class="btn btn-ghost" href="tel:{BIZ['phone_e164']}">{ic('i-phone')}{BIZ['phone']}</a></div></div>
    </div></section>"""
        return page('/subcontractors/', 'Become a Sub Contractor | iTOP Pavers Jacksonville',
             'Licensed trades in Northeast Florida: work with iTOP Pavers and iTop Builder LLC as a subcontractor. Masonry, paving, landscaping, electrical, plumbing and more.',
             main, [crumbs_node(crumbs)], active='about', prio='0.4')
    upload = (f'<div class="field"><label for="s-file">Resume or cover letter <span class="opt-l">(optional, PDF, Word or photo, up to 5 MB)</span></label><input id="s-file" name="resume" type="file" accept=".pdf,.doc,.docx,image/*"></div>'
              if SUBS_WEBHOOK else '')
    main += f"""<section class="sec-tight light sand subs" id="apply" aria-labelledby="apply-h"><div class="wrap subs-in">
      <aside class="subs-side"><h2 class="display h-md" id="apply-h">Apply in a few <em class="ser">minutes</em>.</h2>
        <p>Have these ready:</p><ul class="ticks">{need}</ul>
        <p class="subs-note">{e(SUBS['note'])}</p></aside>
      <div class="qcard subs-card" id="subCard">
        <form id="subForm" novalidate data-gform="{e(SUBS['gform'])}" data-hook="{e(SUBS_WEBHOOK)}" data-entries='{json.dumps(SUBS['entries'])}'>
          <div class="hp" aria-hidden="true"><label for="sCo">Website</label><input id="sCo" name="website" tabindex="-1" autocomplete="off"></div>
          <div class="frow">
            <div class="field"><label for="s-name">Full name <i>*</i></label><input id="s-name" name="name" autocomplete="name" required aria-describedby="se-name"><span class="err" id="se-name"></span></div>
            <div class="field"><label for="s-company">Company name <i>*</i></label><input id="s-company" name="company_name" autocomplete="organization" required aria-describedby="se-company"><span class="err" id="se-company"></span></div>
          </div>
          <div class="frow">
            <div class="field"><label for="s-phone">Mobile number <i>*</i></label><input id="s-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required aria-describedby="se-phone"><span class="err" id="se-phone"></span></div>
            <div class="field"><label for="s-email">Email <i>*</i></label><input id="s-email" name="email" type="email" autocomplete="email" required aria-describedby="se-email"><span class="err" id="se-email"></span></div>
          </div>
          <div class="frow">
            <div class="field"><label for="s-ien">IEN number <i>*</i></label><input id="s-ien" name="ien" required aria-describedby="se-ien"><span class="err" id="se-ien"></span></div>
            <div class="field"><label for="s-years">Years of experience <i>*</i></label><select id="s-years" name="years" required aria-describedby="se-years"><option value="">Choose</option>{years}</select><span class="err" id="se-years"></span></div>
          </div>
          <div class="frow">
            <fieldset class="field"><legend>Workers compensation? <i>*</i></legend><div class="opts yn">{yn('workers_comp')}</div><span class="err" id="se-workers_comp"></span></fieldset>
            <fieldset class="field"><legend>Liability insurance? <i>*</i></legend><div class="opts yn">{yn('liability')}</div><span class="err" id="se-liability"></span></fieldset>
          </div>
          <fieldset class="field"><legend>Your trades <i>*</i></legend><div class="opts trades">{trades}</div><span class="err" id="se-trades"></span></fieldset>
          <div class="field"><label for="s-area">Where do you work? <span class="opt-l">(optional)</span></label><input id="s-area" name="service_area" placeholder="e.g. Duval and St. Johns counties"></div>
          <div class="field"><label for="s-msg">Anything else? <span class="opt-l">(optional)</span></label><textarea id="s-msg" name="message" rows="3"></textarea></div>
          {upload}
          {consent('subSms')}
          <div class="ctas"><button class="btn btn-primary" type="submit">Send application {ARROW}</button></div>
          <p class="subs-alt">Prefer Google Forms? <a href="{e(SUBS['form'])}" target="_blank" rel="noopener">Open the application there</a>.</p>
        </form>
      </div>
    </div></section>"""
    page('/subcontractors/', 'Become a Sub Contractor | iTOP Pavers Jacksonville',
         'Licensed trades in Northeast Florida: apply to work with iTOP Pavers and iTop Builder LLC as a subcontractor. Masonry, paving, landscaping, electrical, plumbing and more.',
         main, [crumbs_node(crumbs)], active='about', prio='0.4')

def p_quote():
    crumbs = [('Home', '/'), ('Free estimate', '/get-a-quote/')]
    # audit BUG-12: the form comes first here (no photo, the hero button jumps to the form instead of reloading the page)
    main = page_hero(crumbs, 'Free estimate', 'Get a free paver estimate',
                     'Chat with us or call. We reply within one business day.' if INTAKE_PAUSED else 'Four quick steps. We call you within one business day.', cls='short qhero')
    main = main.replace('href="/get-a-quote/">Get a free estimate', 'href="#quote">Start my estimate', 1)
    main += quote_form('h2').replace('class="quote light"', 'class="quote light quote-first"', 1)
    page('/get-a-quote/', 'Free Paver Estimate in Jacksonville, FL | iTOP Pavers',
         'Request a free on-site estimate for a paver patio, driveway, pool deck or outdoor living project in Northeast Florida. We call within one business day.',
         main, [crumbs_node(crumbs)], data=js_data(False, True), prio='0.8')

LEGAL_IDS = {'TEXT MESSAGES (SMS)': 'sms', 'GOOGLE MAPS AND PHOTO UPLOADS': 'maps-photos', 'SUMMARY OF KEY POINTS': 'summary'}

def legal_html(slug):
    h = read(f'src/content/legal/{slug}.html').replace('{{CONTACT_EMAIL}}', BIZ['email'])
    # the template's table of contents gives the anchor name of each numbered section, in order
    m = re.search(r'TABLE OF CONTENTS\s*</h3>(.*?)<h3>\s*1\.', h, flags=re.S | re.I)
    toc_ids = re.findall(r'href="[^"]*#([^"]+)"', m.group(1)) if m else []
    # the template linked to another company's copy of the same page: keep every link on this page
    h = re.sub(r'href="https?://(?:www\.)?shinemasterpro\.com/[^"#]*#([^"]*)"', r'href="#\1"', h)
    h = re.sub(r'href="https?://(?:www\.)?shinemasterpro\.com/[^"]*"', 'href="#toc"', h)
    h = re.sub(r'<strong>\s*<strong>(.*?)</strong>\s*</strong>', r'<strong>\1</strong>', h, flags=re.S)
    h = re.sub(r'^\s*<h1>.*?</h1>\s*(<h2>.*?</h2>)?', '', h, count=1, flags=re.S)
    h = re.sub(r'<h3>\s*(PRIVACY POLICY|COOKIE POLICY|TERMS OF USE)\s*</h3>', '', h, flags=re.I)
    h = re.sub(r'<h3>\s*TABLE OF CONTENTS\s*</h3>.*?(?=<h3>)', '', h, count=1, flags=re.S | re.I)
    h = re.sub(r'<h4>', '<h3>', h); h = re.sub(r'</h4>', '</h3>', h)
    h = re.sub(r'<h3>(?=[^<]*(\d+\.|SUMMARY))', '<h2>', h)
    h = re.sub(r'<h2>([^<]*)</h3>', r'<h2>\1</h2>', h)
    h = h.replace('<h1>', '<h2>').replace('</h1>', '</h2>')
    h = re.sub(r'<h3>([^<a-z]*[A-Z][^<a-z]*)</h3>', r'<h2>\1</h2>', h)   # ALL-CAPS section titles are top-level sections
    if slug == 'terms-of-use':
        # Documented factual corrections (the old Terms were a template from another business). Client's lawyer to review.
        h = h.replace('We provide professional residential and commercial cleaning services. We offer regular cleaning, deep cleaning, move-i/move-out cleaning, office cleaning and Airbnb cleaning.',
                      'We provide paver and outdoor living construction services, including paver patios, driveways, pool decks, walkways, paving maintenance, fiberglass pools, outdoor kitchens, pergolas and gazebos, retaining walls and fire pits, and screen enclosures.')
        h = h.replace('+1 (951) 719-0366', '(904) 525-9191')
    # ids on the section headings, so every in-page link lands, plus a fresh contents list
    toc = []
    def hid(mo):
        txt = re.sub(r'<[^>]+>', '', mo.group(1)).replace('&nbsp;', ' ').strip()
        num = re.match(r'(\d+)\.', txt)
        i = (toc_ids[int(num.group(1)) - 1] if num and int(num.group(1)) <= len(toc_ids) else
             LEGAL_IDS.get(txt.upper()) or re.sub(r'[^a-z0-9]+', '-', txt.lower()).strip('-')[:40])
        if num or txt.upper() in LEGAL_IDS: toc.append((i, txt))
        return f'<h2 id="{i}">{mo.group(1)}</h2>'
    h = re.sub(r'<h2>(.*?)</h2>', hid, h, flags=re.S)
    h = re.sub(r'<h3>\s*(?:<strong>)?\s*Personal information you disclose to us', lambda mo: mo.group(0).replace('<h3>', '<h3 id="personalinfo">', 1), h, count=1)
    ids = set(re.findall(r'\sid="([^"]+)"', h)) | {'toc'}
    h = re.sub(r'href="#([^"]*)"', lambda mo: mo.group(0) if mo.group(1) in ids else 'href="#toc"', h)
    nav = ('<nav class="legal-toc" id="toc" aria-label="Contents"><h2>Contents</h2><ol>' +
           ''.join(f'<li><a href="#{i}">{e(re.sub(r"^\d+\.\s*", "", t).capitalize())}</a></li>' for i, t in toc if i != 'summary') + '</ol></nav>') if len(toc) > 3 else ''
    m = re.search(r'<h2 id="(?!summary)', h)
    return h[:m.start()] + nav + h[m.start():] if nav and m else h

def p_legal(slug, title_short, title):
    crumbs = [('Home', '/'), (title_short, f'/{slug}/')]
    main = f'''<section class="phero short legal-h" aria-labelledby="h1"><div class="wrap">{crumbs_html(crumbs)}<h1 class="display" id="h1">{e(title_short)}</h1><p class="lede">{BIZ['legal_name']} · {e(ADDRESS_ONE_LINE)}</p></div></section>
    <section class="sec-tight light"><div class="wrap"><article class="prose">{legal_html(slug)}</article></div></section>'''
    page(f'/{slug}/', title, f'{title_short} for the iTOP Pavers website, operated by iTop Pavers LLC, 6510 Columbia Park Dr, Suite 206, Jacksonville, FL 32258.', main, [crumbs_node(crumbs)], prio='0.2')

def p_thanks(slug, h1):
    main = f'''<section class="phero short center" aria-labelledby="h1"><div class="wrap"><h1 class="display" id="h1">{e(h1)}</h1>
      <p class="lede">We’ll call you within one business day.</p>
      <div class="ctas" style="justify-content:center"><a class="btn btn-primary" href="/">Back to home {ARROW}</a><a class="btn btn-ghost" href="/projects/">See our projects</a></div></div></section>
    <section class="sec-tight light" aria-labelledby="next-h"><div class="wrap">{sec_head('What happens next', 'Three simple steps.', 'No pressure and no obligation at any point.', 'next-h')}
      <ol class="steps next-steps"><li class="step"><div class="n">01</div><h3>We call you</h3><p>Within one business day, to book a time that suits you.</p></li><li class="step"><div class="n">02</div><h3>Free on-site visit</h3><p>We measure the space and talk through layout, pavers and colors with you.</p></li><li class="step"><div class="n">03</div><h3>Written estimate</h3><p>A detailed estimate in writing, so you know exactly what is included.</p></li></ol>
    </div></section>'''
    page(f'/{slug}/', f'{h1} | iTOP Pavers', 'Thank you for contacting iTOP Pavers. We will call you within one business day.', main, [], noindex=True, sitemap=False)

def p_404():
    main = f'''<section class="phero short center" aria-labelledby="h1"><div class="wrap"><p class="big404" aria-hidden="true">404</p><h1 class="display" id="h1">This page has moved or no longer exists.</h1>
      <p class="lede">Try one of these instead, or call {BIZ['phone']}.</p>
      <div class="ctas" style="justify-content:center"><a class="btn btn-primary" href="/">Home {ARROW}</a><a class="btn btn-ghost" href="/services/">Services</a><a class="btn btn-ghost" href="/get-a-quote/">Free estimate</a></div></div></section>'''
    page('/404.html', 'Page not found | iTOP Pavers', 'The page you were looking for could not be found. Visit the iTOP Pavers home page or request a free estimate.', main, [], noindex=True, sitemap=False)

# ------------------------------------------------------------------ files
REDIRECTS = [  # old WordPress URL -> new home (301). Pages that keep their slug need no redirect.
    ('/design/', '/styles/#studio'),   # short link to the full 3D studio (home 'Open the full 3D studio')
    ('/services/outdoor-kitchens-2/', '/services/outdoor-kitchens/'), ('/home/', '/'), ('/paver-styles/', '/styles/'),
    ('/gallery/', '/projects/'), ('/portfolio/', '/projects/'), ('/contact-us/', '/contact/'), ('/about-us/', '/about/'),
    ('/cookies-policy/', '/cookie-policy/'), ('/sitemap_index.xml', '/sitemap.xml'), ('/page-sitemap.xml', '/sitemap.xml'), ('/wp-sitemap.xml', '/sitemap.xml'),
]
AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended']

def write_files():
    (D / 'robots.txt').write_text('# iTOP Pavers\nUser-agent: *\nAllow: /\nDisallow: /quote-thank-you/\nDisallow: /contact-thank-you/\n\n'
        '# AI answer engines are allowed (client decision, see docs/seo/client-questions.md)\n' + ''.join(f'User-agent: {b}\nAllow: /\n\n' for b in AI_BOTS) + f'Sitemap: {U("/sitemap.xml")}\n', encoding='utf-8')
    urls = ''.join(f'<url><loc>{U(p)}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority></url>' for p, pr in SITEMAP)
    (D / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n', encoding='utf-8')
    hrs = '; '.join(f'{d} {t}' for d, t in BIZ['hours'])
    llms = [f'# {BIZ["name"]}', '', f'> {BIZ["name"]} ({BIZ["legal_name"]}) is a licensed and insured Florida contractor ({BIZ["licence"]}) in Jacksonville, FL. It designs and builds paver patios, driveways, pool decks, walkways and outdoor living spaces across Northeast Florida, with {BIZ["experience"]} of experience and free on-site consultations and estimates.', '',
            '## Services', *[f'- [{s["name"]}]({U(svc_url(s))}): {s["card"]}' for s in SERVICES], '',
            '## Area served', f'{towns_inline()}, Northeast Florida. Office: {ADDRESS_ONE_LINE}.', '',
            '## Contact', f'- Phone / WhatsApp: {BIZ["phone"]}', f'- Email: {BIZ["email"]}', f'- Address: {ADDRESS_ONE_LINE}', f'- Office hours: {hrs}', f'- Instagram: {BIZ["instagram"]}', f'- Facebook: {BIZ["facebook"]}', '',
            '## Products', f'- All {len(COLLS)} Tremron paver collections in every color (Mega Olde Towne installed most): ' + ', '.join(c['name'] for c in COLLS) + '.', '- Belgard pavers on request: ' + ', '.join(b['name'] for b in BELGARD) + '.', '',
            '## How iTOP builds a paver surface', *[f'{i + 1}. {n}: {t}' for i, (n, t, _) in enumerate(LAYERS)], '',
            '## Common questions', *[f'- {q} {a}' for q, a in FAQ], '',
            '## Key pages', f'- [Home]({U("/")})', f'- [All services]({U("/services/")})', f'- [Paver styles, patterns and material comparison]({U("/styles/")})', f'- [Projects]({U("/projects/")})',
            f'- [About]({U("/about/")})', f'- [Service area]({U("/service-area/")})', *[f'- [Pavers in {c["name"]}]({U(city_url(c))})' for c in CITIES], f'- [FAQ]({U("/faq/")})', f'- [Free estimate]({U("/get-a-quote/")})', f'- [Contact]({U("/contact/")})', '']
    (D / 'llms.txt').write_text('\n'.join(llms), encoding='utf-8')
    (D / 'site.webmanifest').write_text(json.dumps({'name': BIZ['name'], 'short_name': 'iTOP Pavers', 'start_url': '/', 'display': 'standalone', 'background_color': '#092947', 'theme_color': '#092947',
        'icons': [{'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png'}]}, indent=1), encoding='utf-8')
    vercel = {'trailingSlash': True,
              'redirects': [{'source': a, 'destination': b, 'permanent': True} for a, b in REDIRECTS],
              'headers': [{'source': '/(.*)', 'has': [{'type': 'host', 'value': 'itop-pavers.vercel.app'}], 'headers': [{'key': 'X-Robots-Tag', 'value': 'noindex'}]},
                          {'source': '/assets/(.*)', 'headers': [{'key': 'Cache-Control', 'value': 'public, max-age=31536000, immutable'}]},
                          {'source': '/img/(.*)', 'headers': [{'key': 'Cache-Control', 'value': 'public, max-age=2592000'}]}]}
    # www -> bare domain: set in Vercel > Domains (redirect www.itoppavers.com to itoppavers.com, 308/301).
    (D / 'vercel.json').write_text(json.dumps(vercel, indent=1), encoding='utf-8')

BRAND_ROOT = {'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'}
def copy_assets():
    for sub in ('assets/fonts', 'assets/vendor', 'img/pavers'): (D / sub).mkdir(parents=True, exist_ok=True)
    (D / 'assets' / 'site.css').write_text(CSS, encoding='utf-8')
    (D / 'assets' / 'app.js').write_text(APP, encoding='utf-8')
    (D / 'assets' / 'analytics.js').write_text(ANA, encoding='utf-8')
    for f in (R / 'assets' / 'fonts').glob('*.woff2'): shutil.copy2(f, D / 'assets' / 'fonts' / f.name)
    shutil.copy2(R / 'assets' / 'vendor' / 'three.min.js', D / 'assets' / 'vendor' / 'three.min.js')
    for f in (R / 'assets' / 'brand').glob('*'): shutil.copy2(f, (D / f.name) if f.name in BRAND_ROOT else (D / 'assets' / f.name))
    for f in (R / 'assets' / 'photos').glob('*.webp'):
        if f.stem.startswith('fabio') and not (OWNER_PHOTO and f.stem.startswith(OWNER_PHOTO)): continue   # sunglasses photo retired (client 2026-11-17)
        shutil.copy2(f, D / 'img' / f.name)
    for f in (R / 'assets' / 'video').glob('*'): shutil.copy2(f, D / 'assets' / f.name)
    for f in (R / 'assets' / 'pavers').glob('*.webp'): shutil.copy2(f, D / 'img' / 'pavers' / f.name)
    (D / 'img' / 'tremron').mkdir(parents=True, exist_ok=True)
    for f in (R / 'assets' / 'tremron' / 'img').glob('*.webp'): shutil.copy2(f, D / 'img' / 'tremron' / f.name)
    (D / 'img' / 'pavers' / 'patterns').mkdir(parents=True, exist_ok=True)
    for f in (R / 'assets' / 'pavers' / 'patterns').glob('*'):
        if f.suffix.lower() in ('.jpg', '.jpeg', '.png', '.gif', '.webp'): shutil.copy2(f, D / 'img' / 'pavers' / 'patterns' / f.name)

def main():
    if D.exists():
        for p in D.iterdir():
            if p.name == '.vercel': continue
            shutil.rmtree(p) if p.is_dir() else p.unlink()
    D.mkdir(exist_ok=True)
    copy_assets()
    p_home(); p_services()
    for s in SERVICES: p_service(s)
    p_styles(); p_projects()
    for c in COLLS: p_product(c)
    p_about(); p_area(); [p_city(c) for c in CITIES]; p_faq(); p_contact(); p_quote(); p_subs()
    p_legal('privacy-policy', 'Privacy Policy', 'Privacy Policy | iTOP Pavers (iTop Pavers LLC), Jacksonville')
    p_legal('terms-of-use', 'Terms of Use', 'Terms of Use | iTOP Pavers (iTop Pavers LLC), Jacksonville')
    p_legal('cookie-policy', 'Cookie Policy', 'Cookie Policy | iTOP Pavers (iTop Pavers LLC), Jacksonville')
    p_thanks('quote-thank-you', 'Thanks, your estimate request is in'); p_thanks('contact-thank-you', 'Thanks for getting in touch')
    p_404(); write_files()
    print(f'Built {len(SITEMAP)} indexable pages + thank-you/404 into dist/ (v{VER})')

if __name__ == '__main__':
    main()
