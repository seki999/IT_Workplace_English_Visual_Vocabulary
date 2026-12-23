// Batch generation, validation and missing-content check for visual memory data.
// Usage (Node 22.18+ strips the types itself):
//   node scripts/visual-data.ts generate [list07 ...]   write public/data/visual/<list>.json
//   node scripts/visual-data.ts validate [list07 ...]   fail on any structural or content error
//   node scripts/visual-data.ts missing                 report lists and words without authored visuals
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildVisualList, matchGroups, parseRootsGroups, segmentExplanation } from "../src/visual/build.ts";
import { modelKinds } from "../src/visual/three/kinds.ts";
import { abstractKinds } from "../src/visual/abstractKinds.ts";
import { templateIds, type VisualAuthoring, type VisualList } from "../src/visual/types.ts";

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const manifest = read("public/data/manifest.json") as { lists: { id: string }[] };
const [command = "validate", ...args] = process.argv.slice(2);
const lists = args.length ? args : manifest.lists.map((row) => row.id);

function editorial(text: string) {
  const pairs = read("src/learning/rootsEditorialPhrases.json") as [string, string][];
  for (const [phrase, replacement] of pairs) text = text.replaceAll(phrase, replacement);
  return text;
}
function sources(listId: string) {
  const list = read(`public/data/${listId}.json`);
  const learningPath = `public/data/learning/${listId}.json`;
  const roots = existsSync(learningPath) ? read(learningPath).roots : [];
  const rootsPath = `public/data/memory/${listId}/roots.txt`;
  const text = existsSync(rootsPath) ? editorial(readFileSync(rootsPath, "utf8")) : "";
  const authoringPath = `data-source/visual/${listId}.visual.json`;
  const authoring: Record<string, VisualAuthoring> = existsSync(authoringPath) ? read(authoringPath) : {};
  return { list, roots, text, authoring, authoringPath };
}

function validate(listId: string, data: VisualList) {
  const errors: string[] = [], warnings: string[] = [];
  const { list, text, authoring } = sources(listId);
  const groups = matchGroups(list, parseRootsGroups(text));
  if (data.words.length !== list.items.length) errors.push(`word count ${data.words.length} ≠ ${list.items.length}`);
  for (const id of Object.keys(authoring))
    if (!list.items.some((w: { id: string }) => w.id === id)) errors.push(`authoring for unknown word ${id}`);
  data.words.forEach((v, n) => {
    const word = list.items[n];
    const tag = `${v.wordId} ${v.word}`;
    if (!word || word.id !== v.wordId || word.word !== v.word) errors.push(`${tag}: order or spelling differs from ${listId}.json`);
    if (word && (v.ipa.us !== word.ipa.us || v.ipa.uk !== word.ipa.uk)) errors.push(`${tag}: IPA differs from source`);
    const group = groups.get(v.wordId);
    if (!group) warnings.push(`${tag}: no Speaker 1 / Speaker 2 roots group`);
    else {
      const narration = v.steps.filter((s) => s.kind === "explain").map((s) => s.text).join("");
      if (narration !== segmentExplanation(group.explanation).join("")) errors.push(`${tag}: narration differs from roots.txt`);
      if (group.ipa && v.sourceIpa !== group.ipa) errors.push(`${tag}: Speaker 1 IPA not preserved`);
    }
    if (!v.authored) warnings.push(`${tag}: no authored visual scenes (automatic polysemy / collocation only)`);
    if (v.emblem && !modelKinds.includes(v.emblem)) errors.push(`${tag}: unknown emblem ${v.emblem}`);
    const ids = new Set(v.scenes.map((s) => s.id));
    if (ids.size !== v.scenes.length) errors.push(`${tag}: duplicate scene id`);
    for (const scene of v.scenes) {
      if (!templateIds.includes(scene.template)) errors.push(`${tag}: unknown template ${scene.template}`);
      if (!v.steps.some((s) => s.scene === scene.id)) errors.push(`${tag}: scene "${scene.id}" is never shown`);
      if (scene.template === "object3d" || scene.template === "action3d") {
        if (!scene.models.length) errors.push(`${tag}: empty 3D scene ${scene.id}`);
        for (const m of scene.models) {
          if (!modelKinds.includes(m.kind)) errors.push(`${tag}: unknown model kind ${m.kind}`);
          if (!m.info) errors.push(`${tag}: model ${m.id} has no explanation`);
        }
        scene.beats.forEach((b) => {
          if (b.focus && !scene.models.some((m) => m.id === b.focus)) errors.push(`${tag}: beat focus ${b.focus} missing`);
        });
      }
      if (scene.template === "abstract" && !abstractKinds.includes(scene.kind)) errors.push(`${tag}: unknown abstract kind ${scene.kind}`);
      if (scene.template === "polysemy" && scene.senses.length < 2) errors.push(`${tag}: polysemy needs 2+ senses`);
      if (scene.template === "flow" && scene.edges.some((e) => ![e.from, e.to].every((id) => scene.nodes.some((node) => node.id === id))))
        errors.push(`${tag}: flow edge points to a missing node`);
      if (scene.template === "tree3d" && !scene.branches.length) errors.push(`${tag}: tree without branches`);
    }
    for (const step of v.steps) {
      if (!ids.has(step.scene)) errors.push(`${tag}: step ${step.id} uses missing scene ${step.scene}`);
      if (!step.text.trim()) errors.push(`${tag}: empty step ${step.id}`);
      const scene = v.scenes.find((s) => s.id === step.scene);
      if (scene && (scene.template === "object3d" || scene.template === "action3d") && step.beat >= scene.beats.length)
        errors.push(`${tag}: step ${step.id} beat ${step.beat} beyond ${scene.id}`);
    }
    // Derived words must appear in the narration: no invented derivatives.
    const narration = group?.explanation ?? "";
    for (const d of v.derivatives) if (!narration.includes(d.word)) errors.push(`${tag}: derivative ${d.word} not in narration`);
    if (v.authored && v.scenes.every((s) => s.template === "collocation" || s.template === "polysemy"))
      warnings.push(`${tag}: only generic scenes`);
  });
  return { errors, warnings };
}

let failed = false;
for (const listId of lists) {
  const { list, roots, text, authoring } = sources(listId);
  const data = buildVisualList(list, roots, text, authoring);
  if (command === "generate") {
    mkdirSync("public/data/visual", { recursive: true });
    if (Object.keys(authoring).length) {
      writeFileSync(`public/data/visual/${listId}.json`, JSON.stringify(data) + "\n");
      console.log(`generated public/data/visual/${listId}.json (${data.words.length} words)`);
    } else console.log(`${listId}: no authored file, runtime builds it automatically`);
    continue;
  }
  const path = `public/data/visual/${listId}.json`;
  const published = existsSync(path) ? (read(path) as VisualList) : undefined;
  if (published && JSON.stringify(published) !== JSON.stringify(data)) {
    console.error(`${listId}: ${path} is stale, run: node scripts/visual-data.ts generate ${listId}`);
    failed = true;
  }
  const { errors, warnings } = validate(listId, published ?? data);
  const authored = data.words.filter((w) => w.authored).length;
  console.log(`${listId}: ${authored}/${data.words.length} authored, ${errors.length} errors, ${warnings.length} warnings`);
  if (command === "missing") warnings.forEach((w) => console.log("  missing: " + w));
  errors.forEach((e) => console.error("  error: " + e));
  // Lists without an authored file are allowed to fall back; authored lists must be complete.
  if (errors.length && (published || command === "validate")) failed = true;
  if (published && authored < data.words.length) {
    console.error(`  error: ${listId} has a published visual file but ${data.words.length - authored} words lack authored scenes`);
    failed = true;
  }
}
if (failed) process.exit(1);
