# python3 tools/art/faces.py grid kira sheet.png grid.png
#
# Makes the picture to attach when asking for expressions: her head, six times.
#
# python3 tools/art/faces.py kira g sheet.png faces-1.png faces-2.png faces-3.png out-folder [formal=formal.png ...]
#
# Turns the paintings of one woman into the files the game loads:
#   <id>.webp, <id>-<outfit>.webp   her, cut out, one for each outfit
#   <id>-faces.webp                 her twelve faces, four to a row, to lay over any of them
# Prints where the face goes, for CAST in assets/js/art/portraits.js.
#
# Each expression sheet holds six copies of the 512 x 512 square of her sheet that
# starts at HEAD, with the expressions in SHEETS. A later sheet replaces faces
# from an earlier one. The faces are matched to the sheet in place and
# colour, then only what changes between them is kept, with a soft edge.
import subprocess, sys, tempfile
from pathlib import Path
import cv2
import numpy as np

HEAD = {"kira": (259, 44), "jannah": (224, 104), "dasha": (304, 74), "xinyi": (244, 74), "suhaila": (259, 64)}
NAMES = ["neutral", "warm", "laugh", "amused", "guarded", "hurt", "tired", "serious", "surprised", "away", "soft", "blink"]
SHEETS = [NAMES[:6], NAMES[6:], ["neutral", "guarded", "serious", "away", "soft", "amused"]]
JAW = {"kira": 24, "dasha": 22}
CUT = Path(__file__).with_name("cut.py")

if sys.argv[1] == "grid":
    _, _, who, sheet_path, out = sys.argv
    x0, y0 = HEAD[who]
    cv2.imwrite(out, np.tile(cv2.imread(sheet_path)[y0:y0 + 512, x0:x0 + 512], (2, 3, 1)))
    sys.exit()

who, key, sheet_path, *grid_paths, folder = [arg for arg in sys.argv[1:] if "=" not in arg]
outfits = [arg for arg in sys.argv[1:] if "=" in arg]
folder = Path(folder)
sheet = cv2.imread(sheet_path).astype(np.float32)
x0, y0 = HEAD[who]
head = sheet[y0:y0 + 512, x0:x0 + 512]
grids = [cv2.resize(cv2.imread(path), (1536, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) for path in grid_paths]
blur = lambda image, by: cv2.GaussianBlur(image, (0, 0), by)
grey = lambda image: cv2.cvtColor(image.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)


def place(image, target):
    """Move, turn and scale an image a little so that it lies on the target."""
    sift = cv2.SIFT_create(3000)
    ka, da = sift.detectAndCompute(grey(image), None)
    kb, db = sift.detectAndCompute(grey(target), None)
    good = [m for m, n in cv2.BFMatcher().knnMatch(da, db, k=2) if m.distance < 0.75 * n.distance]
    a, b = np.float32([ka[m.queryIdx].pt for m in good]), np.float32([kb[m.trainIdx].pt for m in good])
    move, used = cv2.estimateAffinePartial2D(a, b, ransacReprojThreshold=2)
    off = np.abs(cv2.transform(np.float32([[[0, 0], [512, 512]]]), move)[0] - [[0, 0], [512, 512]]).max()
    print(f"  {int(used.sum())} of {len(good)} points agree, moved by {off:.1f} px")
    return cv2.warpAffine(image, move, target.shape[1::-1], flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def recolour(image, target, where):
    """Fit the image's colours to the target's, learning from the pixels in `where`."""
    a, b = blur(image, 2)[where], blur(target, 2)[where]
    fit, *_ = np.linalg.lstsq(np.c_[a, np.ones(len(a))], b, rcond=None)
    return (image.reshape(-1, 3) @ fit[:3] + fit[3]).reshape(image.shape).clip(0, 255)


green, others = head[..., 1], np.maximum(head[..., 0], head[..., 2])
backdrop = (green - others if key == "g" else np.minimum(head[..., 0], head[..., 2]) - green) > 30
solid = cv2.erode((~backdrop).astype(np.uint8), np.ones((9, 9))) > 0

faces = [None] * len(NAMES)
for name, (grid, at) in {name: (grid, at) for grid, names in zip(grids, SHEETS) for at, name in enumerate(names)}.items():
    print(name)
    cell = grid[at // 3 * 512:][:512, at % 3 * 512:][:, :512]
    cell = place(cell, head)
    alike = solid & (np.abs(blur(cell, 3) - blur(head, 3)).max(2) < 30)
    faces[NAMES.index(name)] = recolour(cell, head, alike)

# Her skin, so that the folds of a hijab or a lock of hair never count.
tone = np.median(head[220:300, 200:320].reshape(-1, 3), axis=0)
skin_like = cv2.morphologyEx((np.abs(blur(head, 1.5) - tone).max(2) < 60).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9)))
_, labels, stats, _ = cv2.connectedComponentsWithStats(skin_like)
skin_part = 1 + np.argmax(stats[1:, 4])
bare = np.zeros((512, 512), np.uint8)
cv2.fillConvexPoly(bare, cv2.convexHull(np.argwhere(labels == skin_part)[:, ::-1].astype(np.int32)), 1)
bare = cv2.dilate(bare, np.ones((9, 9)))
# A bare neck leaves room for the jaw to drop. A hijab doesn't, and changes colour with the outfit.
if who in JAW:
    bare = cv2.dilate(bare, np.ones((JAW[who], 1)), anchor=(0, JAW[who] - 1))

# What changes from face to face, as one smooth shape.
change = np.max([np.abs(blur(face, 2.5) - blur(np.median(faces, axis=0).astype(np.float32), 2.5)).max(2) for face in faces], axis=0)
marks = cv2.morphologyEx(((change > 26) & (bare > 0) & cv2.erode(solid.astype(np.uint8), np.ones((9, 9))).astype(bool)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5)))
parts, labels, stats, middles = cv2.connectedComponentsWithStats(marks)
near = [i for i in range(1, parts) if stats[i][4] > 60]
points = np.concatenate([np.argwhere(labels == i)[:, ::-1] for i in near]).astype(np.int32)
shape = np.zeros((512, 512), np.uint8)
cv2.fillConvexPoly(shape, cv2.convexHull(points), 255)
shape = cv2.dilate(shape, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))) * bare
soft = blur(shape.astype(np.float32), 6) / 255
soft = np.clip((soft - 0.1) / 0.8, 0, 1) * solid
soft = blur(soft.astype(np.float32), 1)

# A blink may land on any expression, so it only covers the eyes.
eyes = np.abs(blur(faces[11], 2) - blur(faces[0], 2)).max(2) > 22
eyes = cv2.morphologyEx(eyes.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
_, labels, stats, middles = cv2.connectedComponentsWithStats(eyes)
largest = sorted(range(1, len(stats)), key=lambda i: -stats[i][4])[:2]
lids = np.zeros((512, 512), np.uint8)
for i in largest:
    left, top, wide, high, _ = stats[i]
    cv2.ellipse(lids, (int(left + wide / 2), int(top + high / 2)), (int(wide / 2 + 9), int(high / 2 + 7)), 0, 0, 360, 255, -1)
lids = blur(lids.astype(np.float32), 3) / 255

rows, columns = np.where(soft > 0.01)
left, right, top, bottom = columns.min() - 2, columns.max() + 3, rows.min() - 2, rows.max() + 3
wide, high = right - left, bottom - top
strip = np.zeros((3 * high, 4 * wide, 4), np.float32)
for at, face in enumerate(faces):
    cover = lids * soft if NAMES[at] == "blink" else soft
    strip[at // 4 * high:][:high, at % 4 * wide:][:, :wide] = np.dstack([face, cover * 255])[top:bottom, left:right]
folder.mkdir(parents=True, exist_ok=True)
cv2.imwrite(str(folder / f"{who}-faces.webp"), strip.round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])

with tempfile.TemporaryDirectory() as scratch:
    def cut(image, name):
        path = str(Path(scratch) / f"{name}.png")
        cv2.imwrite(path, image.clip(0, 255).round().astype(np.uint8))
        subprocess.run([sys.executable, str(CUT), path, str(folder / f"{name}.webp"), key], check=True)

    calm = sheet.copy()
    calm[y0:y0 + 512, x0:x0 + 512] = head * (1 - soft[..., None]) + faces[0] * soft[..., None]
    cut(calm, who)
    for outfit in outfits:
        name, path = outfit.split("=")
        print(name)
        other = cv2.imread(path).astype(np.float32)
        spot = other[y0:y0 + 512, x0:x0 + 512]
        face_only = shape > 0
        # Shift the whole painting by what lined the face up, then match the skin.
        sift = cv2.SIFT_create(4000, contrastThreshold=0.02)
        ka, da = sift.detectAndCompute(grey(spot), face_only.astype(np.uint8) * 255)
        kb, db = sift.detectAndCompute(grey(head), face_only.astype(np.uint8) * 255)
        good = [m for m, n in cv2.BFMatcher().knnMatch(da, db, k=2) if m.distance < 0.8 * n.distance]
        a = np.float32([ka[m.queryIdx].pt for m in good]) + (x0, y0)
        b = np.float32([kb[m.trainIdx].pt for m in good]) + (x0, y0)
        move, used = cv2.estimateAffinePartial2D(a, b, ransacReprojThreshold=2)
        print(f"  face: {int(used.sum())} of {len(good)} points agree; scale {np.hypot(*move[:, 0]):.4f}, shift {move[0, 2]:.1f} {move[1, 2]:.1f}")
        other = cv2.warpAffine(other, move, sheet.shape[1::-1], flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        spot = other[y0:y0 + 512, x0:x0 + 512]
        gain = np.median(head[face_only], axis=0) - np.median(spot[face_only], axis=0)
        print("  skin differs by", gain.round(1))
        skin = soft[..., None]
        other[y0:y0 + 512, x0:x0 + 512] = spot * (1 - skin) + (faces[0]) * skin
        cut(other, f"{who}-{name}")

print(f'"{who}": face: [{x0 + left}, {y0 + top}, {wide}, {high}]')
