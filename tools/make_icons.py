# アプリのアイコンを作る。拠点の主人公（騎士・マント付き）を、ゲームのウィンドウ風の枠に入れる。
# 使い方：python3 tools/make_icons.py  → public/ にアイコンを書き出す
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
import hero_classes as H

BG = (13, 16, 33)
GOLD = (255, 213, 74)
FRAME = (232, 232, 240)

def hexrgb(h): return tuple(int(h[k:k+2], 16) for k in (1, 3, 5))

def sprite():
    g = H.compose('knight', 5)
    pal = dict(H.PAL); pal.update(H.CLASS_PAL['knight'])
    im = Image.new('RGBA', (H.N, H.N), (0, 0, 0, 0))
    for y in range(H.N):
        for x in range(H.N):
            if g[y][x] != '.': im.putpixel((x, y), hexrgb(pal[g[y][x]]) + (255,))
    return im

def icon(grid, framed):
    im = Image.new('RGB', (grid, grid), BG)
    if framed:
        # 外側の白い枠と内側の金の枠（アプリのウィンドウと同じ二重枠）
        for i, c in ((1, FRAME), (3, GOLD)):
            for t in range(i, grid - i):
                for (x, y) in ((t, i), (t, grid - 1 - i), (i, t), (grid - 1 - i, t)):
                    im.putpixel((x, y), c)
    s = sprite()
    off = (grid - H.N) // 2
    im.paste(s, (off, off + 1), s)
    return im

out = os.path.join(os.path.dirname(__file__), '..', 'public')
framed = icon(44, True)
plain = icon(56, False)  # マスク用：丸く切り抜かれても主人公が欠けないよう余白を広く
for name, base, size in (('icon-192.png', framed, 192), ('icon-512.png', framed, 512),
                         ('apple-touch-icon.png', framed, 180), ('icon-maskable-512.png', plain, 512)):
    base.resize((size, size), Image.NEAREST).save(os.path.join(out, name))
print('ok')
