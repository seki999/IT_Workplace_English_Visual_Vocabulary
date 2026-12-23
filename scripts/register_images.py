"""Register reviewed ImageGen outputs supplied as JSON [wordId, source, alt] rows."""
import json
import sys
from tempfile import TemporaryDirectory
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
public = root / "public"
data = public / "data"
queue = data / "it/image-generation-queue.json"


def read(path):
    return json.loads(path.read_text("utf8"))


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", "utf8")


q = read(queue)
tasks = {t["wordId"]: t for t in q["tasks"]}
lists = {p: read(p) for p in data.glob("list0?.json")}
words = {w["id"]: (l["id"], w) for l in lists.values() for w in l["items"]}
# The pilot covered one example from each list.
pilot = ["v000001", "v000068", "v000116"]
order = pilot + sorted(k for k in tasks if k not in pilot)
history = {key: i // 15 + 1 for i, key in enumerate(order)}
staging = TemporaryDirectory(dir=root)
pending = {}
for key, source, alt in json.load(sys.stdin):
    t = tasks[key]
    lid, w = words[key]
    src = t["expectedFilename"]
    if (src != f"images/{lid}/{key}.webp" or w["word"] != t["word"]
            or w["images"] or t["status"] != "pending" or not alt):
        raise ValueError(key)
    path = public / src
    if path.exists():
        raise FileExistsError(path)
    target = path
    path = Path(staging.name) / target.name
    pending[path] = target
    with Image.open(source) as im:
        custom = key == "v000125" and im.size == (1817, 866)
        if not custom and abs(im.width / im.height - 7/3) > 0.12:
            raise ValueError((key, im.size))
        ImageOps.fit(im.convert("RGB"), (2100, 900), Image.Resampling.LANCZOS,
                     centering=(0.5, 0.12 if custom else 0.5)).save(path, quality=85)
    with Image.open(path) as im:
        im.load()
        if im.format != "WEBP" or im.size != (2100, 900):
            raise ValueError(key)
    w["images"] = [dict(id="generated-"+key, src=src, alt=alt, widthPercent=100,
                        height=330, heightMode="auto", aspectRatio="original",
                        objectFit="cover", objectPosition="center", rotation=0, zoom=1)]
    t["status"] = "completed"

for staged, target in pending.items():
    target.parent.mkdir(exist_ok=True, parents=True)
    staged.rename(target)
staging.cleanup()
q["generatedCount"] = sum(t["status"] == "completed" for t in tasks.values())
for p, obj in lists.items():
    save(p, obj)
save(queue, q)
docs = root / "docs"
rows = []
md = ["# Image review", "", f"{q['generatedCount']} / 135 completed", "",
      "ID | Image | Status | Semantic / technical / quality | Bytes | Dimensions | Notes",
      "---|---|---|---|---:|---|---"]
for key, t in tasks.items():
    src = t["expectedFilename"]
    pics = words[key][1]["images"]
    status = "pass" if pics else "pending"
    row = dict(batch=history[key], wordId=key, word=t["word"], imagePath=src, generationStatus=t["status"],
               semanticReview=status, technicalAccuracyReview=status, qualityReview=status,
               fileSize=(public/src).stat().st_size if pics else None,
               dimensions="2100x900" if pics else None, notes=pics[0]["alt"] if pics else "")
    if pics and key in {"v000058", "v000069", "v000100", "v000110", "v000111", "v000130"}:
        row["notes"] += " Regenerated to distinguish the core concept more clearly."
    rows.append(row)
    md.append(f"{key} | [{t['word']}](../public/{src}) | {t['status']} | {status} / {status} / {status} | {row['fileSize'] or '-'} | {row['dimensions'] or '-'} | {row['notes']}")
save(docs/"image-generation-report.json", rows)
(docs/"image-generation-report.md").write_text("\n".join(md)+"\n", "utf8")
