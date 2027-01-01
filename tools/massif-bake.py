import sys, json, numpy as np
from PIL import Image
D = sys.argv[1]; M = json.load(open(D + '/meta.json')); W, H, sx, sz = M['W'], M['H'], M['sx'], M['sz']
L = lambda n: np.fromfile(f'{D}/{n}.f32', '<f4').reshape(H, W)
h, f, g = L('h'), L('f'), L('g'); pad = lambda a, x, y: a[np.clip(np.arange(H) + y, 0, H - 1)][:, np.clip(np.arange(W) + x, 0, W - 1)]
# obraz: x rośnie na wschód (czyli −X świata), y na południe (−Z)
ge = (pad(h, 1, 0) - pad(h, -1, 0)) / (2 * sx); gs = (pad(h, 0, 1) - pad(h, 0, -1)) / (2 * sz); q = 1 / np.sqrt(1 + ge ** 2 + gs ** 2); nx, nz = ge * q, gs * q
# widoczność nieba: kąt horyzontu w 12 kierunkach
ao = np.zeros((H, W), np.float32)
for k in range(12):
    a = k * np.pi / 6; m = np.zeros((H, W), np.float32)
    for s in (1, 2, 4, 7, 12, 20, 34, 56, 90):
        dx, dy = round(np.cos(a) * s), round(np.sin(a) * s); d = np.hypot(dx * sx, dy * sz)
        if d: m = np.maximum(m, (pad(h, dx, dy) - h) / d)
    ao += 1 / (1 + m * m)
ao /= 12; U = lambda a: np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
Image.fromarray(np.dstack([U(nx * .5 + .5), U(nz * .5 + .5), U(ao)])).save('assets/massif_n.webp', quality=80, method=6)
c = np.dstack([U(f), U(g), U(0 * f)]); Image.fromarray(c).resize((W // 2, H // 2), Image.BOX).save('assets/massif_c.webp', quality=80, method=6)
# obraz mapy: światło z północnego zachodu, cienie gór, las, skały, lodowce
lx, ly, lz = -.55, -.45, .70; lit = np.clip((ge * -lx + gs * -ly + lz) * q, 0, 1); sh = np.zeros((H, W), np.float32); t = lz / np.hypot(lx, ly) * 0.8
for s in range(1, 90, 1):
    dx, dy = round(lx / np.hypot(lx, ly) * s), round(ly / np.hypot(lx, ly) * s); d = np.hypot(dx * sx, dy * sz); sh = np.maximum(sh, np.clip((pad(h, dx, dy) - h - d * t) / (18 + d * .04), 0, 1))
L2 = (0.24 + 0.76 * lit * (1 - 0.55 * sh)) * (0.55 + 0.45 * ao); snow = np.array([.93, .955, 1.0]); col = np.ones((H, W, 3)) * snow; alt = h / M['vs'] + M['sea']; Q = 1 / np.sqrt(1 + (ge ** 2 + gs ** 2) / M['vs'] ** 2) # nachylenie prawdziwych gór: według niego leży skała
deep = np.clip((1750 - alt) / 500, 0, 1)[..., None]; col = col * (1 - deep * .25) + np.array([.74, .80, .76]) * deep * .25
rock = np.clip((.70 - Q) / .14, 0, 1)[..., None]; col = col * (1 - rock * .72) + np.array([.42, .41, .43]) * rock * .72
fs = sum(pad(f, a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)) / 9; wood = np.clip((fs - .2) / .25, 0, 1)[..., None] * .82; col = col * (1 - wood) + np.array([.16, .27, .25]) * wood
img = np.clip(col * L2[..., None] * np.array([1.0, 1.01, 1.04]), 0, 1) ** .92; img = img + np.array([0, .01, .035]) * (1 - L2[..., None])
Image.fromarray(U(np.clip(img, 0, 1))).save('assets/massif_map.webp', quality=74, method=6)
