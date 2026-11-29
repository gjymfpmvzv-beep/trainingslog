"""Lädt freie Pexels-Clips, zieht Einzelbilder (8 fps, max 20 s) und stellt sie frei.
Ausgabe: out/<id>/f_###.png (freigestellt, 480 px hoch) + out/<id>/sheet.jpg (Übersicht)."""
import glob, os, subprocess, sys, urllib.request
from PIL import Image
from rembg import new_session, remove
import imageio_ffmpeg
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

session = new_session(os.environ.get('MODEL', 'isnet-general-use'))
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'}

for line in open(sys.argv[1]):
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    vid, name = line.split()[:2]
    d = f'out/{vid}'; os.makedirs(d, exist_ok=True)
    src = f'/tmp/{vid}.mp4'
    try:
        req = urllib.request.Request(f'https://www.pexels.com/download/video/{vid}/', headers=UA)
        open(src, 'wb').write(urllib.request.urlopen(req, timeout=120).read())
    except Exception as e:
        print('FEHLT', vid, e); open(f'{d}/fehler.txt', 'w').write(str(e)); continue
    subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-t', '20', '-i', src, '-vf', 'fps=8,scale=-2:480', f'/tmp/{vid}_%03d.jpg'], check=True)
    frames = sorted(glob.glob(f'/tmp/{vid}_*.jpg'))
    thumbs = []
    for k, f in enumerate(frames):
        im = Image.open(f).convert('RGB')
        cut = remove(im, session=session, post_process_mask=True)
        cut.save(f'{d}/f_{k:03d}.png')
        if k % 8 == 0:
            thumbs.append(im.resize((im.width * 160 // im.height, 160)))
    if thumbs:
        sheet = Image.new('RGB', (sum(t.width for t in thumbs), 160))
        x = 0
        for t in thumbs:
            sheet.paste(t, (x, 0)); x += t.width
        sheet.save(f'{d}/sheet.jpg', quality=80)
    print('ok', vid, name, len(frames))
