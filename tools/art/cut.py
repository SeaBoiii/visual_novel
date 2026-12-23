# cut.py in.png out.webp g|m [height]
# Remove a flat green (g) or magenta (m) background. Pixels the background has
# tinted take the colour of the nearest clean one, so no coloured rim is left.
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt, gaussian_filter, label

src, out, key = sys.argv[1:4]
height = int(sys.argv[4]) if len(sys.argv) > 4 else 1200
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
else:
    c[..., 0] -= extra
    c[..., 2] -= extra
c = c.clip(0, 1)
image = Image.fromarray((np.dstack([c, alpha]) * 255).round().astype("uint8"), "RGBA")
image = image.resize((round(image.width * height / image.height), height), Image.LANCZOS)
image.save(out, quality=88, method=6)
print(out, image.size, os.path.getsize(out))
