"""Build labeled review sheets from original sources or the registered files."""
from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

root = Path(__file__).resolve().parents[1]
rows = json.loads((root/"docs/image-generation-report.json").read_text("utf8"))
labels = {r["wordId"]: r["word"] for r in rows}


def sheet(items, dest, width=350, cols=3):
    height = width * 3 // 7
    step = height + 26
    out = Image.new("RGB", (cols*width, step*((len(items)+cols-1)//cols)), "#101927")
    draw = ImageDraw.Draw(out)
    for i, (key, path) in enumerate(items):
        x, y = i % cols * width, i // cols * step
        with Image.open(path) as im:
            out.paste(ImageOps.contain(im, (width, height)), (x, y))
        draw.text((x+6, y+height+4), key+"  "+labels[key], fill="white", font=ImageFont.load_default(size=14))
    out.save(dest, quality=91)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        sheet(json.load(sys.stdin), sys.argv[1])
    else:
        folder = root/"docs/image-review"
        folder.mkdir(exist_ok=True)
        entries = [(r["wordId"], root/"public"/r["imagePath"]) for r in rows if r["generationStatus"] == "completed"]
        sheet(entries, folder/"overview.jpg", 245, 5)
        batches = {r["wordId"]: r["batch"] for r in rows}
        for i in sorted({batches[k] for k, _ in entries}):
            sheet([item for item in entries if batches[item[0]] == i], folder/f"batch-{i:02}.jpg", 560)
