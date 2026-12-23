import { asset, type Word } from "../types";
import type {
  AudioItem,
  BilingualLine,
  LearningData,
  PlaybackSettings,
} from "./types";

export function audioItem(
  id: string,
  text: string,
  language: AudioItem["language"],
  contentType: string,
  settings: PlaybackSettings,
  wordId?: string,
  speaker?: "1" | "2",
): AudioItem {
  return {
    id,
    wordId,
    speaker: speaker ?? (language === "zh-CN" ? "2" : "1"),
    language,
    contentType,
    displayText: text,
    speechText: text,
    repeatCount: settings.repeat,
    pauseAfterMs: settings.gap,
  };
}

export function vocabularyQueue(
  words: Word[],
  settings: PlaybackSettings,
): AudioItem[] {
  return words.flatMap((w) => {
    const values: [string, string, boolean][] = [
      ["word", w.word, false],
      ["ipaUK", w.ipa.uk, false],
      ["ipaUS", w.ipa.us, false],
      ["partOfSpeech", w.partOfSpeech, false],
      ["meaning", w.meaning, true],
      ["collocation", w.collocation.en, false],
      ["collocationZh", w.collocation.zh, true],
      ["example", w.example.en, false],
      ["exampleZh", w.example.zh, true],
    ];
    return values.map(([type, text, zh], index) => ({
      ...audioItem(
        `${w.id}-${type}`,
        text,
        zh ? "zh-CN" : settings.accent,
        type,
        settings,
        w.id,
      ),
      pauseAfterMs:
        index === values.length - 1 ? settings.wordGap : settings.gap,
    }));
  });
}

export function bilingualQueue(
  lines: BilingualLine[],
  settings: PlaybackSettings,
  kind: "dialogue" | "story",
  rolePlay?: "1" | "2",
): AudioItem[] {
  return lines.flatMap((line) => [
    {
      ...audioItem(
        `${line.id}-en`,
        line.en,
        settings.accent,
        kind,
        settings,
        line.wordIds[0],
        line.speaker,
      ),
      practice: line.speaker === rolePlay,
    },
    audioItem(
      `${line.id}-zh`,
      line.zh,
      "zh-CN",
      kind === "dialogue" ? "dialogueZh" : "storyZh",
      settings,
      line.wordIds[0],
      line.speaker,
    ),
  ]);
}

export async function loadLearningData(listId: string): Promise<LearningData> {
  const response = await fetch(asset(`data/learning/${listId}.json`));
  if (response.status === 404)
    return {
      schemaVersion: 1,
      listId,
      reviewed: false,
      roots: [],
      dialogues: [],
      scenarios: [],
      toeic: [],
      notes: ["此 List 的扩展资料尚未生成。声音记忆与跟读仍可使用原词库。"],
    };
  if (!response.ok) throw Error("学习数据暂时无法加载。请回到当前 List 重试。");
  const value = (await response.json()) as LearningData;
  if (
    value.schemaVersion !== 1 ||
    value.listId !== listId ||
    !Array.isArray(value.roots) ||
    !Array.isArray(value.dialogues) ||
    !Array.isArray(value.scenarios) ||
    !Array.isArray(value.toeic)
  )
    throw Error("学习数据格式不受支持。");
  return value;
}

// Irregular and multi-word IT phrasal verb inflections (Section 18 requirement)
const PHRASAL_AND_IRREGULAR_FORMS: Record<string, string[]> = {
  "take the lead": ["takes the lead", "took the lead", "taken the lead", "taking the lead"],
  "bring up": ["brings up", "brought up", "bringing up"],
  "walk through": ["walks through", "walked through", "walking through", "walkthrough", "walkthroughs"],
  "go over": ["goes over", "went over", "gone over", "going over"],
  "wrap up": ["wraps up", "wrapped up", "wrapping up"],
  "raise a concern": ["raises a concern", "raised a concern", "raising a concern", "raise concerns", "raised concerns", "raising concerns"],
  "seek clarification": ["seeks clarification", "sought clarification", "seeking clarification"],
  "get back to someone": ["get back to", "gets back to", "got back to", "getting back to"],
  "touch base": ["touches base", "touched base", "touching base"],
  "reach out": ["reaches out", "reached out", "reaching out"],
  "look into": ["looks into", "looked into", "looking into"],
  "take into account": ["takes into account", "took into account", "taken into account", "taking into account"],
  "acceptance criteria": ["acceptance criterion"],
  "stand-up meeting": ["stand-up meetings", "daily stand-up", "stand-up"],
  "status update": ["status updates"],
  "action item": ["action items"],
  "edge case": ["edge cases"],
  "trade-off": ["trade-offs", "tradeoff", "tradeoffs"],
  "loosely coupled": ["loosely-coupled"],
  "distributed system": ["distributed systems"],
  "horizontal scaling": ["scale horizontally", "scale out"],
  "managed service": ["managed services"],
  "failover": ["failovers", "fail over", "fails over", "failed over", "failing over"],
  "cost optimization": ["optimize costs", "optimized costs"],
  "route propagation": ["propagate routes", "propagated routes"],
  "route advertisement": ["route advertisements", "advertise routes", "advertised routes"],
  "traffic flow": ["traffic flows"],
  "readiness probe": ["readiness probes"],
  "liveness probe": ["liveness probes"],
  "graceful shutdown": ["shut down gracefully"],
  "test fixture": ["test fixtures"],
  "reproducible steps": ["steps to reproduce", "repro steps"],
  "prevent recurrence": ["prevents recurrence", "prevented recurrence", "preventing recurrence"],
  "resource constraint": ["resource constraints"],
  "contingency plan": ["contingency plans"],
  "bottleneck analysis": ["bottleneck analyses"],
  "sign-off": ["sign-offs", "sign off", "signs off", "signed off", "signing off"],
  "handover": ["handovers", "hand over", "hands over", "handed over", "handing over", "handoff"],
  "lessons learned": ["lesson learned"],
  "track record": ["track records"],
  "transferable skills": ["transferable skill"],
  "deprecated": ["deprecate", "deprecates", "deprecating", "deprecation"],
  "idempotent": ["idempotency", "idempotently"],
  "immutable": ["immutability"],
  "consistent": ["consistency", "consistently"],
  "compliance": ["compliant"],
  "reconciliation": ["reconcile", "reconciles", "reconciled", "reconciling"],
  "orchestration": ["orchestrate", "orchestrates", "orchestrated"],
  "encapsulation": ["encapsulate", "encapsulated"],
  "resolution": ["resolve", "resolved", "resolving"],
  "eviction": ["evict", "evicted", "evictions"],
  "discrepancy": ["discrepancies"],
  "anomaly": ["anomalies", "anomalous"],
  "dependency": ["dependencies"],
  "proficiency": ["proficient"],
  "adaptability": ["adaptable"],
  "modularity": ["modular"],
  "scalability": ["scalable"],
  "resilience": ["resilient"],
  "redundancy": ["redundant"],
  "maintainability": ["maintainable"],
  "compatibility": ["compatible"],
  "interoperability": ["interoperable"],
  "extensibility": ["extensible"],
  "elasticity": ["elastic"],
  "cohesion": ["cohesive"],
  "coupling": ["coupled", "decouple", "decoupled"],
  "delegate": ["delegation"],
  "coordinate": ["coordination"],
  "collaborate": ["collaboration", "collaborative"],
  "facilitate": ["facilitation", "facilitator"],
  "clarify": ["clarification"],
  "elaborate": ["elaboration"],
  "correlate": ["correlation"],
  "remediate": ["remediation"],
  "escalate": ["escalation"],
  "acknowledge": ["acknowledgment", "acknowledgement"],
  "align": ["alignment"],
};

export function wordForms(word: string): string[] {
  const lower = word.toLowerCase();
  const values = new Set<string>([word, lower]);
  if (!word.includes(" ")) {
    values.add(lower + "s");
    values.add(lower + "es");
    values.add(lower + "d");
    values.add(lower + "ed");
    values.add(lower + "ing");
    if (lower.endsWith("y")) {
      values.add(lower.slice(0, -1) + "ies");
      values.add(lower.slice(0, -1) + "ied");
    }
    if (lower.endsWith("e")) values.add(lower.slice(0, -1) + "ing");
    if (lower.length > 2 && /[bcdfghjklmnpqrstvwxz]$/.test(lower)) {
      values.add(lower + lower.at(-1) + "ed");
      values.add(lower + lower.at(-1) + "ing");
    }
  } else if (lower.includes("-")) {
    values.add(lower.replace(/-/g, " "));
  }
  for (const form of PHRASAL_AND_IRREGULAR_FORMS[lower] ?? []) {
    values.add(form);
  }
  return [...values].sort((a, b) => b.length - a.length);
}

export function wordPattern(word: string): RegExp {
  const lower = word.toLowerCase();
  const parts = wordForms(word).map((value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  // Support split phrasal expressions such as "take latency into account" or "walk you through"
  if (lower === "take into account") {
    parts.unshift("(?:take|takes|took|taken|taking)\\b[^.?!]{0,60}\\binto account");
  } else if (lower === "walk through") {
    parts.unshift("(?:walk|walks|walked|walking)\\b[^.?!]{0,25}\\bthrough");
  } else if (lower === "raise a concern") {
    parts.unshift("(?:raise|raises|raised|raising)\\b[^.?!]{0,25}\\bconcerns?");
  }
  return new RegExp(`\\b(?:${parts.join("|")})\\b`, "gi");
}

export function matchesTargetWord(word: string, text: string): boolean {
  const pat = wordPattern(word);
  return pat.test(text);
}

export function coverage(words: Word[], data: LearningData) {
  return words.map((word) => {
    const scenes = data.scenarios
      .map((scene) => ({
        id: scene.id,
        title: scene.title,
        count: scene.lines
          .filter((line) => line.wordIds.includes(word.id))
          .reduce(
            (sum, line) =>
              sum + (line.en.match(wordPattern(word.word))?.length ?? 0),
            0,
          ),
      }))
      .filter((scene) => scene.count > 0);
    const dialogues = data.dialogues
      .flatMap((row) => row.lines)
      .filter(
        (line) =>
          line.wordIds.includes(word.id) &&
          wordPattern(word.word).test(line.en),
      ).length;
    const tested = data.toeic.filter((q) =>
      q.testedWordIds.includes(word.id),
    ).length;
    return {
      word,
      scenes,
      dialogues,
      tested,
      root: data.roots.some((row) => row.wordId === word.id && row.reviewed),
    };
  });
}
