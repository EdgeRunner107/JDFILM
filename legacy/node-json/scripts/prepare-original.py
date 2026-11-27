"""Extract the supplied mockup assets and seed config. Run only when re-seeding.
Requires Pillow. Normal application startup has no Python dependency.
"""
from pathlib import Path
import base64
import re
import json
from io import BytesIO
from PIL import Image

root = Path(__file__).resolve().parent.parent
source = (root / 'FRAME-portfolio.html').read_text(encoding='utf-8-sig')
(root / 'public/assets').mkdir(parents=True, exist_ok=True)
images = re.findall(r'data:image/([^;]+);base64,([^"\s]+)', source)
# Cropping removes all baked-in title, time and play graphics; never stretches pixels.
items = [
    ('last-swell', 'THE LAST SWELL', 'SURF FILM', '2024', '14:32', 0, .82),
    ('nova', 'NOVA', 'FASHION FILM', '2024', '03:58', 1, .73),
    ('echo-live', 'ECHO LIVE', 'CONCERT FILM', '2023', '08:21', 2, .73),
    ('night-drive', 'NIGHT DRIVE', 'BRAND FILM', '2024', '04:27', 3, .73),
    ('fisherman', 'THE FISHERMAN', 'DOCUMENTARY', '2023', '11:06', 4, .73),
    ('burning-sky', 'BURNING SKY', 'MUSIC VIDEO', '2024', '05:18', 5, .68),
    ('afterglow', 'AFTERGLOW', 'MUSIC VIDEO', '2023', '04:56', 6, .68),
    ('blue-nights', 'BLUE NIGHTS', 'MUSIC VIDEO', '2023', '', 8, .68),
    ('velvet-noir', 'VELVET NOIR', 'COMMERCIAL', '2024', '06:12', 11, .68),
    ('peak-form', 'PEAK FORM', 'COMMERCIAL', '2023', '', 12, .68),
    ('coastline', 'COASTLINE', 'DOCUMENTARY', '2024', '06:37', 14, .68),
    ('ascent', 'THE ASCENT', 'DOCUMENTARY', '2023', '07:49', 15, .68),
    ('craftsman', 'THE CRAFTSMAN', 'DOCUMENTARY', '2023', '', 16, .68),
]
videos = {}
for key, title, category, year, duration, image_index, crop in items:
    im = Image.open(BytesIO(base64.b64decode(images[image_index][1])))
    im.crop((1, 1, im.width - 1, int(im.height * crop))).save(root / f'public/assets/{key}.webp', quality=95)
    videos[key] = dict(id=key, title=title, description='', category=category, year=year, duration=duration,
                       thumbnail=f'/assets/{key}.webp', alt=title, type='direct', url='', visible=True)

config = dict(
    schemaVersion=1, revision=0, updatedAt='2026-11-27T00:00:00.000Z',
    site=dict(title='FRAME — Film Portfolio', brand='FRAME', brandPage='work', dragLabel='DRAG / SWIPE'),
    theme=dict(background='#0804c9', navigation='#0804c9', text='#ffffff', muted='#ffffff', accent='#ffffff',
               controls='#ffffff', modalBackground='#08082b', modalText='#ffffff'),
    navigation=[dict(id=f'nav-{p}', label=p.upper(), type='internal', target=p, order=i, visible=True, newTab=False)
                for i, p in enumerate(['work', 'about', 'reel', 'contact'])],
    pages=dict(
        work=dict(title='FRAME BY FRAME', description='', introLeft='CAMERA DIRECTOR /\nCINEMATOGRAPHER',
                  introRight='FILM, MUSIC, FASHION,\nCULTURE, PEOPLE.',
                  grid=dict(visible=True, featured='last-swell', small=['nova', 'echo-live', 'night-drive', 'fisherman'])),
        about=dict(title='ABOUT', description='', body='', image='', imageAlt=''),
        reel=dict(title='REEL', description='', videoId=None, thumbnail=''),
        contact=dict(title='CONTACT', description='', email='', phone='', links=[])),
    videos=videos,
    sections=[dict(id=f'section-{key}', title=f'MORE FILMS / {title}', visible=True, order=i, videoIds=ids)
              for i, (key, title, ids) in enumerate([
                  ('music', 'MUSIC VIDEOS', ['burning-sky', 'afterglow', 'echo-live', 'blue-nights']),
                  ('commercial', 'COMMERCIAL', ['night-drive', 'nova', 'velvet-noir', 'peak-form']),
                  ('documentary', 'DOCUMENTARY', ['fisherman', 'coastline', 'ascent', 'craftsman'])])],
    player=dict(autoplay=False, unavailableMessage='재생이 되지 않거나 임베드가 차단되면 원본 영상을 열어 주세요.', sourceLabel='원본 영상 열기'))
(root / 'config').mkdir(exist_ok=True)
(root / 'config/default-site-config.json').write_text(json.dumps(config, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
css = re.search(r'<style>(.*?)</style>', source, re.S).group(1)
(root / 'public/original.css').write_text(css, encoding='utf-8')
print('Extracted 13 unique text-free thumbnail crops, original CSS, and default config.')
