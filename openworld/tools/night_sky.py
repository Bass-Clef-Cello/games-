"""Turns the daytime HDRI (kloofendal_48d_partly_cloudy_puresky, CC0, Poly Haven) into a moonlit night sky.
The clouds keep their real shapes; the sun becomes the moon; stars appear only in the clear sky.
Usage: python3 night_sky.py <sky.exr or sky.npy> <out.jpg>"""
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
if src.endswith('.npy'): a = np.load(src)
else:
    import OpenEXR
    a = OpenEXR.File(src).parts[0].channels['RGBA'].pixels[::2, ::2, :3].astype(np.float32)
H, W, _ = a.shape
R, G, B = a[..., 0], a[..., 1], a[..., 2]
lum = 0.2126 * R + 0.7152 * G + 0.0722 * B
sat = (B - R) / (B + 1e-4)
t = lum / (1 + lum)                                      # tone-mapped brightness
cloud = np.clip((0.40 - sat) / 0.22, 0, 1) * np.clip((t - 0.18) / 0.30, 0, 1)
cloud = np.asarray(Image.fromarray((cloud * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
v = (np.arange(H) / (H - 1))[:, None] * np.ones((1, W))   # 0 = zenith, .5 = horizon
# night sky: deep indigo at the zenith, a faint warm city glow at the horizon
zen, hor, glow = np.array([5, 7, 18]), np.array([20, 24, 44]), np.array([60, 38, 24])
k = np.clip(v / 0.5, 0, 1) ** 1.6
sky = zen * (1 - k[..., None]) + hor * k[..., None]
sky += glow * (np.exp(-((v - 0.5) / 0.035) ** 2))[..., None] * 0.6
# moon where the sun was
sy, sx = np.unravel_index(np.argmax(np.where(v < 0.5, lum, 0)), lum.shape)
yy, xx = np.mgrid[0:H, 0:W]
dx = np.minimum(abs(xx - sx), W - abs(xx - sx)); d = np.hypot(dx, yy - sy)
moonlight = np.exp(-(d / (W * 0.06)) ** 2)
# clouds lit from behind by the moon: dark cores, silver edges, brighter near the moon
dens = np.clip(t, 0, 1)
edge = np.clip(cloud - np.asarray(Image.fromarray((cloud * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255, 0, 1)
cloud_col = np.array([52, 58, 82]) * (0.45 + 0.9 * dens[..., None]) + np.array([150, 160, 185]) * (edge * 1.6 + moonlight * cloud * 0.5)[..., None]
img = sky * (1 - cloud[..., None]) + cloud_col * cloud[..., None]
# stars in the clear sky only, fading toward the horizon
rng = np.random.default_rng(33)  # fixed pattern: the same sky every time
n = 2600
sy_ = (rng.random(n) ** 1.3 * H * 0.47).astype(int); sx_ = rng.integers(0, W, n)
mag = rng.random(n) ** 3
stars = np.zeros((H, W), np.float32)
stars[sy_, sx_] = 90 + 165 * mag
stars = np.maximum(stars, np.asarray(Image.fromarray(stars.clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8)), np.float32) * 2.2)
clear = (1 - cloud) * np.clip((0.48 - v) / 0.12, 0, 1)
img += (stars * clear)[..., None] * np.array([0.92, 0.95, 1.0])
# the moon disc and halo
disc = np.clip((W * 0.0075 - d) / 2.0, 0, 1)
img += np.array([120, 130, 160]) * moonlight[..., None] * 0.55 + np.array([235, 232, 215]) * disc[..., None]
# below the horizon: dark ground haze (hidden by the city)
img *= np.where(v > 0.5, np.clip(1 - (v - 0.5) * 6, 0.25, 1), 1)[..., None]
Image.fromarray(img.clip(0, 255).astype('uint8')).resize((2048, 1024), Image.LANCZOS).save(out, quality=82, optimize=True)
print('moon at', sx / W, sy / H, 'wrote', out)
