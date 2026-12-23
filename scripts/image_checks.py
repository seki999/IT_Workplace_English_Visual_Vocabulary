"""Shared validation before reporting or rebuilding the vocabulary."""
import hashlib
import json
from PIL import Image


def check_images(root, lists, queue, strict=False):
    tasks = {t["wordId"]: t for t in queue["tasks"]}
    words = {w["id"]: (lst["id"], w) for lst in lists for w in lst["items"]}
    if len(tasks) != 135 or len(queue["tasks"]) != 135 or tasks.keys() != words.keys():
        raise ValueError("Expected 135 unique matching tasks and words")
    completed = {}
    seen = set()
    paths = set()
    for key, (lid, word) in words.items():
        task = tasks[key]
        src = f"images/{lid}/{key}.webp"
        if task["word"] != word["word"] or task["expectedFilename"] != src:
            raise ValueError(f"{key}: wrong word or path")
        pics = word["images"]
        if task["status"] == "pending" and pics == []:
            continue
        if task["status"] != "completed" or len(pics) != 1:
            raise ValueError(f"{key}: inconsistent image status")
        pic = pics[0]
        if pic["src"] != src or pic["id"] != f"generated-{key}" or not pic["alt"].strip():
            raise ValueError(f"{key}: invalid picture reference")
        path = root / "public" / src
        paths.add(path)
        with Image.open(path) as im:
            if im.format != "WEBP" or im.size != (2100, 900) or im.is_animated:
                raise ValueError(f"{key}: expected static 2100x900 WebP")
            im.load()
            digest = hashlib.sha256(im.tobytes()).digest()
        if digest in seen:
            raise ValueError(f"{key}: repeated image")
        seen.add(digest)
        completed[key] = pics
    actual = {p for p in (root / "public/images").rglob("*")
              if p.suffix.lower() in {".webp", ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".svg"}}
    if actual != paths:
        raise ValueError(f"Unregistered files: {actual - paths}")
    if len(completed) != queue["generatedCount"] or (strict and len(completed) != 135):
        raise ValueError(f"Found {len(completed)} completed images, check count or strict mode")
    return completed


def preserved_images(root, words):
    data = root / "public/data"
    queue = data / "it/image-generation-queue.json"
    files = sorted(data.glob("list0?.json"))
    if not files and not queue.exists() and not any((root/"public/images").rglob("*.webp")):
        return {}
    lists = [json.loads(p.read_text("utf8")) for p in files]
    pictures = check_images(root, lists, json.loads(queue.read_text("utf8")))
    expected = {w["id"]: (w["word"], w["sourceKey"], w["listId"]) for w in words}
    for lst in lists:
        for w in lst["items"]:
            if w["id"] in pictures and expected.get(w["id"]) != (w["word"], w["sourceKey"], lst["id"]):
                raise ValueError(f"Cannot safely transfer image for {w['id']}")
    return pictures
