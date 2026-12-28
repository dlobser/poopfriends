"""The other half of make.html: takes the icons' layers from the page and writes every size Android wants.

HOW: serve the site's root (for example at http://127.0.0.1:8377), run   python android/icons/make.py   and open
http://127.0.0.1:8377/android/icons/make.html in a desktop browser. This stops by itself once all six pictures are in and the files are written.
    python android/icons/make.py --proof some/folder    also writes proof.png there: the icons under launcher masks, at real size and magnified
Needs Pillow and numpy. Listens on 127.0.0.1:8398 only.
"""
import io, os, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
DENSITY = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
WANT = [(f, l) for f in ('flushed', 'arcade') for l in ('foreground', 'background', 'monochrome')]
got = {}


class Take(BaseHTTPRequestHandler):
    def do_POST(self):
        key = tuple(self.path.strip('/').split('/'))
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        ok = key in WANT
        if ok:
            got[key] = Image.open(io.BytesIO(data)).convert('RGBA')
        self.send_response(200 if ok else 404)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()

    def log_message(self, *a):
        pass


def fit(im, px):
    """Smaller, with colour weighted by alpha, so that no dark or pale fringe grows round an edge."""
    return im.convert('RGBa').resize((px, px), Image.LANCZOS, reducing_gap=None).convert('RGBA')


def mask(px, kind, inset=0.0):
    """inset: the clear margin each side, as a part of the whole."""
    k = 8
    m = Image.new('L', (px * k, px * k), 0)
    a, b = px * k * inset, px * k * (1 - inset) - 1
    d = ImageDraw.Draw(m)
    d.ellipse((a, a, b, b), fill=255) if kind == 'round' else d.rounded_rectangle((a, a, b, b), (b - a) * (.2 if kind == 'legacy' else .28), fill=255)
    return m.resize((px, px), Image.LANCZOS)


def seen(layers):
    """What a launcher shows before it cuts its own shape: the middle 72 of 108 dp."""
    whole = Image.alpha_composite(layers['background'], layers['foreground'])
    n = whole.width
    return whole.crop((n // 6, n // 6, n - n // 6, n - n // 6))


def cut(square, px, kind, inset):
    inner = px - 2 * round(px * inset)
    out = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    out.paste(fit(square, inner), ((px - inner) // 2,) * 2)
    out.putalpha(mask(px, kind, (px - inner) // 2 / px))
    return out


ADAPTIVE = '''<?xml version="1.0" encoding="utf-8"?>
<!-- made by android/icons/make.py -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
'''


def write(flavour, layers):
    res = os.path.join(HERE, flavour, 'res')
    any_ = os.path.join(res, 'mipmap-anydpi-v26')
    os.makedirs(any_, exist_ok=True)
    for n in ('ic_launcher', 'ic_launcher_round'):
        with open(os.path.join(any_, n + '.xml'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(ADAPTIVE)
    square = seen(layers)
    for name, k in DENSITY.items():
        d = os.path.join(res, 'mipmap-' + name)
        os.makedirs(d, exist_ok=True)
        for l, im in layers.items():
            im = fit(im, int(108 * k))
            (im.convert('RGB') if l == 'background' else im).save(os.path.join(d, f'ic_launcher_{l}.png'), optimize=True)
        px = int(48 * k)
        cut(square, px, 'legacy', 1 / 24).save(os.path.join(d, 'ic_launcher.png'), optimize=True)
        cut(square, px, 'round', 1 / 48).save(os.path.join(d, 'ic_launcher_round.png'), optimize=True)
    fit(square, 512).convert('RGB').save(os.path.join(HERE, flavour, 'store-512.png'), optimize=True)


def proof(folder):
    """Read back from the written files, as Android will."""
    W = Image.new('RGBA', (1500, 1120), (205, 208, 214, 255))
    for r, f in enumerate(('flushed', 'arcade')):
        y = 20 + r * 550
        L = {l: Image.open(os.path.join(HERE, f, 'res', 'mipmap-xxxhdpi', f'ic_launcher_{l}.png')).convert('RGBA') for l in ('foreground', 'background', 'monochrome')}
        s = seen(L)
        for i, kind in enumerate(('round', 'squircle')):
            c = s.copy(); c.putalpha(mask(288, kind)); W.alpha_composite(c, (20 + i * 300, y))
        for i, (ink, bg) in enumerate((((52, 74, 92, 255), (196, 222, 240, 255)), ((232, 210, 190, 255), (70, 50, 40, 255)))):
            t = Image.new('RGBA', L['monochrome'].size, ink); t.putalpha(L['monochrome'].getchannel('A'))
            c = seen({'background': Image.new('RGBA', t.size, bg), 'foreground': t}); c.putalpha(mask(288, 'round')); W.alpha_composite(c, (620 + i * 300, y))
        guide = Image.alpha_composite(L['background'], L['foreground']).resize((250, 250)); d = ImageDraw.Draw(guide)
        d.ellipse((125 - 76.4, 125 - 76.4, 125 + 76.4, 125 + 76.4), outline=(0, 255, 0, 255)); d.rectangle((41.7, 41.7, 208.3, 208.3), outline=(255, 255, 255, 255)); W.alpha_composite(guide, (1230, y))
        x = 20
        for name in DENSITY:
            for n in ('ic_launcher', 'ic_launcher_round'):
                im = Image.open(os.path.join(HERE, f, 'res', 'mipmap-' + name, n + '.png')); W.alpha_composite(im, (x, y + 310)); x += im.width + 10
        for i, name in enumerate(('mdpi', 'xhdpi', 'xxhdpi')):        # adaptive, at real size on those screens
            L2 = {l: Image.open(os.path.join(HERE, f, 'res', 'mipmap-' + name, f'ic_launcher_{l}.png')).convert('RGBA') for l in ('foreground', 'background')}; c = seen(L2); c.putalpha(mask(c.width, 'round')); W.alpha_composite(c, (1230 + (0, 60, 0)[i], y + (265, 265, 330)[i] if i < 2 else y + 420 - 90))
    W.convert('RGB').save(os.path.join(folder, 'proof.png'))


if __name__ == '__main__':
    server = HTTPServer(('127.0.0.1', 8398), Take)
    print('waiting for make.html, pid', os.getpid(), flush=True)
    while len(got) < len(WANT):
        server.handle_request()
    server.server_close()
    for f in ('flushed', 'arcade'):
        write(f, {l: got[f, l] for l in ('foreground', 'background', 'monochrome')})
    if '--proof' in sys.argv:
        proof(sys.argv[sys.argv.index('--proof') + 1])
    print('written')
