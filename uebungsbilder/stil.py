"""Vereinheitlicht Übungsbilder: Hintergrund entfernen, gleicher Ausschnitt, ruhiger Hintergrund.
Läuft in GitHub Actions (braucht Internet für Modell und Originalbilder)."""
import io, os, sys, urllib.request
from PIL import Image, ImageFilter
from rembg import new_session, remove

RAW = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/{id}/{i}.jpg'
BG = (243, 243, 241)
INK = (40, 40, 38)
W, H = 800, 600
session = new_session(os.environ.get('MODEL', 'isnet-general-use'))

def cut(img):
    out = remove(img, session=session, post_process_mask=True)
    return out.convert('RGBA')

def place(cut_imgs):
    # gemeinsamer Ausschnitt für alle Frames, damit die Bewegung ruhig steht
    boxes = [c.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox() for c in cut_imgs]
    l = min(b[0] for b in boxes); t = min(b[1] for b in boxes); r = max(b[2] for b in boxes); btm = max(b[3] for b in boxes)
    pad = int(0.06 * max(r - l, btm - t))
    box = (max(0, l - pad), max(0, t - pad), min(cut_imgs[0].width, r + pad), min(cut_imgs[0].height, btm + pad))
    res = []
    for c in cut_imgs:
        c = c.crop(box)
        s = min(W / c.width, H / c.height)
        c = c.resize((max(1, int(c.width * s)), max(1, int(c.height * s))), Image.LANCZOS)
        res.append(c)
    return res

def variant_a(c):  # freigestellt, Farbe, weicher Schatten
    canvas = Image.new('RGBA', (W, H), BG + (255,))
    x, y = (W - c.width) // 2, (H - c.height) // 2
    sh = Image.new('RGBA', c.size, (0, 0, 0, 0)); sh.putalpha(c.getchannel('A').point(lambda a: int(a * 0.18)))
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    canvas.alpha_composite(sh, (x + 6, y + 10)); canvas.alpha_composite(c, (x, y))
    return canvas.convert('RGB')

def variant_b(c):  # einfarbige Silhouette
    canvas = Image.new('RGBA', (W, H), BG + (255,))
    sil = Image.new('RGBA', c.size, INK + (0,)); sil.putalpha(c.getchannel('A'))
    canvas.alpha_composite(sil, ((W - c.width) // 2, (H - c.height) // 2))
    return canvas.convert('RGB')

def variant_c(c):  # Graustufen, freigestellt
    g = c.convert('LA').convert('RGBA'); g.putalpha(c.getchannel('A'))
    return variant_a(g)

ids = [l.strip() for l in open(sys.argv[1]) if l.strip() and not l.startswith('#')]
for ex in ids:
    frames = []
    for i in (0, 1):
        data = urllib.request.urlopen(RAW.format(id=ex, i=i), timeout=60).read()
        frames.append(cut(Image.open(io.BytesIO(data)).convert('RGB')))
    placed = place(frames)
    os.makedirs(f'out/{ex}', exist_ok=True)
    for i, c in enumerate(placed):
        variant_a(c).save(f'out/{ex}/a_{i}.webp', quality=82)
        variant_b(c).save(f'out/{ex}/b_{i}.webp', quality=82)
        variant_c(c).save(f'out/{ex}/c_{i}.webp', quality=82)
    print('ok', ex)
