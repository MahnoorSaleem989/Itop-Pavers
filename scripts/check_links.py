"""External link check for the built site.

Run after `python src/build.py`:

    python scripts/check_links.py            # checks every external <a href> in dist/
    python scripts/check_links.py --all      # also checks social/map links that block bots (reported, never fail)

Fails (exit 1) when a link returns 4xx/5xx or redirects to a site's home page ("/"), which is how Tremron
answers for files it has moved. Run it monthly, and after any change to the paver data.
"""
import re, sys, pathlib, urllib.request, urllib.error, urllib.parse, concurrent.futures as cf

DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
# sites that refuse automated requests: reported but never counted as failures
SOFT = ('facebook.com', 'instagram.com', 'google.com', 'goo.gl', 'wa.me', 'myfloridalicense.com', 'linkedin.com',
        'aboutads.info', 'youronlinechoices.com')

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
OPENER = urllib.request.build_opener(NoRedirect)

def links():
    found = {}
    for f in DIST.rglob('*.html'):
        for u in re.findall(r'<a\b[^>]*\bhref="(https?://[^"]+)"', f.read_text(encoding='utf-8')):
            found.setdefault(u.replace('&amp;', '&'), set()).add(str(f.relative_to(DIST)).replace('\\', '/'))
    return found

def check(u, hops=0):
    try:
        req = urllib.request.Request(u, method='GET', headers={'User-Agent': 'Mozilla/5.0 (link check)', 'Range': 'bytes=0-0'})
        r = OPENER.open(req, timeout=25); return r.status, ''
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 308):
            to = urllib.parse.urljoin(u, e.headers.get('Location', ''))
            if urllib.parse.urlparse(to).path in ('', '/') and urllib.parse.urlparse(u).path not in ('', '/'):
                return e.code, f'redirects to home page {to}'
            if hops < 5: return check(to, hops + 1)
            return e.code, 'too many redirects'
        return e.code, ''
    except Exception as e:
        if hops < 3 and 'getaddrinfo' in str(e):  # flaky DNS on some machines: retry
            import time; time.sleep(1.5); return check(u, hops + 1)
        return 0, str(e)[:80]

def main():
    L = links(); bad = []; soft = []
    with cf.ThreadPoolExecutor(4) as ex:
        for u, (code, note) in zip(L, ex.map(check, L)):
            ok = 200 <= code < 300 and not note
            if not ok:
                (soft if any(s in u for s in SOFT) else bad).append((u, code, note, sorted(L[u])[:3]))
    print(f'{len(L)} external links checked, {len(bad)} broken, {len(soft)} unverifiable (bot-blocking sites)')
    for u, c, n, pages in bad: print(f'  BROKEN {c} {u} {n}  on {", ".join(pages)}')
    if '--all' in sys.argv:
        for u, c, n, pages in soft: print(f'  (unverified {c}) {u}')
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
