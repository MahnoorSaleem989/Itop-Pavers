"""Temporary colour-theme previews for the client (2026-11-13).

The live palette is navy (see CLAUDE.md). This builds alternative stylesheets by moving the navy
family (dark surfaces, ink and slate greys) to another hue. Orange accents, whites and the sand/cream
light tones stay as they are. Open the site with ?theme=forest or ?theme=terracotta (?theme=navy resets).
Delete this file and the THEME_* bits in build.py once the client has chosen.
"""
import colorsys, re

THEMES = {
    # name: (hue in degrees, saturation for darks, saturation for muted greys, lightness lift for darks)
    'forest': (156, .36, .1, .03),
    'terracotta': (12, .46, .13, .07),
}
NAVY_H = (200, 240)  # hues treated as the theme family


def _shift(rgb, hue, s_dark, s_mute, lift):
    r, g, b = (v / 255 for v in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    hd = h * 360
    if not (NAVY_H[0] <= hd <= NAVY_H[1]) or s > .62 or l >= .9 or s < .05:
        return None
    if l < .34:
        l2, s2 = min(.4, l + lift), s_dark
    else:
        l2, s2 = l, s_mute if l < .7 else s_mute * 1.4
    r2, g2, b2 = colorsys.hls_to_rgb(hue / 360, l2, s2)
    return round(r2 * 255), round(g2 * 255), round(b2 * 255)


HEX = re.compile(r'#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b')
RGB = re.compile(r'(rgba?)\(([0-9 ,.]+)\)')


def theme_css(css, name):
    args = THEMES[name]

    def hx(m):
        t = m.group(0)[1:]
        if len(t) == 3: t = ''.join(c * 2 for c in t)
        n = _shift(tuple(int(t[i:i + 2], 16) for i in (0, 2, 4)), *args)
        return '#%02x%02x%02x' % n if n else m.group(0)

    def rg(m):
        p = [x.strip() for x in m.group(2).split(',')]
        n = _shift(tuple(int(float(x)) for x in p[:3]), *args)
        if not n: return m.group(0)
        return f"{m.group(1)}({n[0]},{n[1]},{n[2]}{(',' + ','.join(p[3:])) if len(p) > 3 else ''})"

    out = RGB.sub(rg, HEX.sub(hx, css))
    # text sitting on orange stays a deep shade of the theme colour (the hue shift lifts it too far)
    r, g, b = colorsys.hls_to_rgb(args[0] / 360, .1, args[1])
    deep = '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))
    sels = []
    for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', css):
        sel, body = m.group(1).strip(), m.group(2)
        if re.search(r'background(-color)?:\s*(var\(--orange\)|#ea680f)', body, re.I) and re.search(r'(^|;)color:', body):
            sels.append(re.sub(r'/\*.*?\*/', '', sel, flags=re.S).strip())
    return out + '\n' + ','.join(sels) + '{color:' + deep + '}\n'


# Inline, before first paint: pick the stylesheet from ?theme= / the remembered choice.
THEME_HEAD = ("<script>(function(){try{var q=new URLSearchParams(location.search).get('theme'),k='itop-theme';"
              "if(q){localStorage.setItem(k,q);localStorage.setItem(k+'-ui','1');}"
              "var t=localStorage.getItem(k);if(t==='forest'||t==='terracotta'){var l=document.getElementById('site-css');"
              "l.href=l.href.replace('site.css','site-'+t+'.css');document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>")

# Small preview switcher, only for people who opened a ?theme= link.
THEME_SWITCHER = ("<script>(function(){try{if(!localStorage.getItem('itop-theme-ui'))return;}catch(e){return;}"
                  "var cur=document.documentElement.getAttribute('data-theme')||'navy',d=document.createElement('div');d.className='theme-pick';"
                  "d.innerHTML='<span>Colour</span>'+[['navy','Navy','#152239'],['forest','Forest','#173a2c'],['terracotta','Terracotta','#5a2a1f']].map(function(t){"
                  "return '<a href=\"?theme='+t[0]+'\" aria-current=\"'+(t[0]===cur)+'\"><i style=\"background:'+t[2]+'\"></i>'+t[1]+'</a>';}).join('');"
                  "document.body.appendChild(d);})();</script>")

BASE_SWITCHER_CSS = '''
/* temporary colour preview switcher (only shown after opening a ?theme= link) */
.theme-pick{position:fixed;z-index:90;left:16px;bottom:16px;display:flex;align-items:center;gap:4px;padding:5px;border-radius:12px;background:#fff;box-shadow:0 10px 30px -10px rgba(20,33,58,.45);font:600 13px/1 Poppins,system-ui,sans-serif}
.theme-pick span{padding:0 8px;color:#56627a;font-weight:500}
.theme-pick a{display:inline-flex;align-items:center;gap:7px;padding:8px 10px;border-radius:8px;color:#14213a;text-decoration:none}
.theme-pick a[aria-current="true"]{background:#f4efe7}
.theme-pick i{width:14px;height:14px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}
@media (max-width:760px){.theme-pick{bottom:84px;left:50%;transform:translateX(-50%)}.theme-pick span{display:none}}
'''
