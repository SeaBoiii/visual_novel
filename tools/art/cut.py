# python3 tools/art/cut.py in.png out.webp g      (g green, m magenta background)
#
# Cuts a woman out of her flat background. All the sheets share one framing, with
# heads of the same size on the same line, so nothing is moved or scaled: that is
# what lets the five stand side by side. Pictures edited from a sheet keep it.
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, label

SHOWN = 1280 / 1536  # below this the game never shows her

src, out, key = sys.argv[1:4]
a = np.asarray(Image.open(src).convert("RGB")).astype(float) / 255
r, g, b = a[..., 0], a[..., 1], a[..., 2]
k = g - np.maximum(r, b) if key == "g" else np.minimum(r, b) - g
border = np.concatenate([k[:20].ravel(), k[:, :12].ravel(), k[:, -12:].ravel()])
full = np.median(border[border > .3])
alpha = 1 - np.clip((k - .06 * full) / (.74 * full), 0, 1)
# The background is any patch of strong key colour, down to the gaps between
# strands of hair. Only the pixels beside it can be tinted: a pale rim light
# further in is part of the painting.
parts, _ = label(k > .32 * full)
sizes = np.bincount(parts.ravel())
sizes[0] = 0
background = (sizes > 3)[parts]
beside = distance_transform_edt(~background) < 7
alpha = np.where(beside, alpha, 1)
clean = ~beside
where = distance_transform_edt(~clean, return_distances=False, return_indices=True)
near = a[where[0], where[1]]
near = gaussian_filter(near, (1.5, 1.5, 0))
# Take the background's share out of each tinted pixel, then lean on the clean
# colour next to it wherever too little of the pixel is left to trust.
flat = np.median(a[background & (k > .9 * full)], axis=0)
share = alpha[..., None]
own = ((a - (1 - share) * flat) / np.maximum(share, .05)).clip(0, 1)
c = np.where(beside[..., None], own * share ** 2 + near * (1 - share ** 2), a)
spill = c[..., 1] - np.maximum(c[..., 0], c[..., 2]) if key == "g" else np.minimum(c[..., 0], c[..., 2]) - c[..., 1]
allowed = near[..., 1] - np.maximum(near[..., 0], near[..., 2]) if key == "g" else np.minimum(near[..., 0], near[..., 2]) - near[..., 1]
extra = np.where(beside, np.clip(spill - np.clip(allowed, 0, .06), 0, 1), 0)
if key == "g":
    c[..., 1] -= extra
    # green mixed into a warm rim light turns it yellow-green
    warm = beside & (c[..., 0] > c[..., 2])
    c[..., 1] = np.where(warm, np.minimum(c[..., 1], .88 * c[..., 0] + .12 * c[..., 2]), c[..., 1])
else:
    c[..., 0] -= extra
    c[..., 2] -= extra
c = c.clip(0, 1)
image = Image.fromarray((np.dstack([c, alpha]) * 255).round().astype("uint8"), "RGBA")
image = image.crop((0, 0, image.width, round(image.height * SHOWN)))
image.save(out, quality=86, method=6)
print(out, image.size, os.path.getsize(out))
