"""Packs the frames from breakaway_net.py into the WebP files the site uses.

    python blender/pack_frames.py out_folder        (needs Pillow)

For every variant it writes to images/breakaway/:
    <variant>.webp        the still picture, the only one a page starts with
    <variant>-ice.webp    the rink
    <variant>-net.webp    the net, see-through
    <variant>-goal.webp   the part of the net that moves, 3 frames across
    <variant>-puck.webp   the puck, 6 frames across
and puts the measurements js/cards.js needs into that file.
"""
import json
import re
import sys
from functools import reduce
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SIZE = (1400, 1008)
GOAL_FRAMES = [11, 12, 13, 15, 18, 22]   # the net slows down, so later ones are further apart
GOAL_SCALE = 0.75   # they show for half a second, so they can be smaller

source = Path(sys.argv[1])
target = ROOT / "images" / "breakaway"
target.mkdir(parents=True, exist_ok=True)
path = json.loads((source / "path.json").read_text())
folders = sorted(p for p in source.iterdir() if (p / "ice.png").exists())


def picture(file):
    return Image.open(file).convert("RGBA")


def moving_part(folder):
    """The box, in net frame pixels, outside which the net never moves."""
    frames = [picture(folder / f"net-{n}.png") for n in GOAL_FRAMES]
    rest = picture(folder / "net.png").resize(frames[0].size)
    boxes = []
    for frame in frames:
        change = reduce(ImageChops.lighter, ImageChops.difference(frame, rest).split())
        boxes.append(change.point(lambda v: 255 if v > 20 else 0).getbbox())
    boxes = [b for b in boxes if b]
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def sheet(frames, across):
    w, h = frames[0].size
    out = Image.new("RGBA", (w * across, h * -(-len(frames) // across)))
    for i, frame in enumerate(frames):
        out.paste(frame, (i % across * w, i // across * h))
    return out


boxes = [moving_part(folder) for folder in folders]
# Measured once over the first set of colors and kept, so a new color scheme can be
# packed on its own and still line up with the others (js/cards.js has one GOAL for all)
box = (107, 26, 616, 419)
for name, part in zip(folders, boxes):
    if part[0] < box[0] - 8 or part[1] < box[1] - 8 or part[2] > box[2] + 8 or part[3] > box[3] + 8:
        print("The net moves outside the box in", name.name, part)

for folder in folders:
    name = folder.name
    ice, net = picture(folder / "ice.png"), picture(folder / "net.png")
    pucks = [picture(f) for f in sorted(folder.glob("puck-*.png"))]

    still = ice.copy()
    still.alpha_composite(net)
    still.alpha_composite(pucks[0], tuple(path[0]))
    still.convert("RGB").save(target / f"{name}.webp", quality=80, method=6)

    ice.convert("RGB").save(target / f"{name}-ice.webp", quality=82, method=6)
    net.resize((1100, 792)).save(target / f"{name}-net.webp", quality=60, alpha_quality=50, method=6)
    part = (round((box[2] - box[0]) * GOAL_SCALE), round((box[3] - box[1]) * GOAL_SCALE))
    sheet([picture(folder / f"net-{n}.png").crop(box).resize(part) for n in GOAL_FRAMES], 3).save(
        target / f"{name}-goal.webp", quality=40, alpha_quality=30, method=6)
    sheet(pucks, 6).save(target / f"{name}-puck.webp", quality=75, method=6)
    print(name, {f.stem[len(name):] or "still": f.stat().st_size // 1024 for f in sorted(target.glob(f"{name}*.webp"))}, "KB")

scale = SIZE[0] / picture(folders[0] / f"net-{GOAL_FRAMES[0]}.png").width
measurements = {
    "PATH": path,
    "GOAL": [box[0] * scale, box[1] * scale, (box[2] - box[0]) * scale, (box[3] - box[1]) * scale],
    "FRAMES": GOAL_FRAMES + [26],   # still again from this frame on
}
script = ROOT / "js" / "cards.js"
text = script.read_text(encoding="utf-8")
for name, value in measurements.items():
    text = re.sub(rf"/\*{name}\*/.*;", lambda m: f"/*{name}*/{json.dumps(value)};", text)
script.write_text(text, encoding="utf-8", newline="\n")
