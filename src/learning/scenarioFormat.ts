import { audioItem } from "./data";
import type { AudioItem, PlaybackSettings } from "./types";

export const scenarioTypes = [
  "sceneWord",
  "sceneMeaning",
  "sceneContext",
  "sceneFirstEn",
  "sceneTranslation",
  "sceneSecondEn",
  "customEn",
  "customZh",
];

export const scenarioPrompt =
  "为每个 IT 职场词汇生成至少 3 个不同且自然的真实 IT 职场场景（涵盖 IT 技术面试、每日站会、架构设计评审、云基建部署、网络故障排查、故障应急响应、项目管理与复盘）。\n每词先输出 2 行基础讲解（Speaker 1 单词、Speaker 2 词性释义），随后每个场景严格 4 行：\nSpeaker 2: 场景名称与中文语境说明\nSpeaker 1: 英文例句\nSpeaker 2: 中文翻译\nSpeaker 1: 重复完全相同的英文例句";

export interface ParsedScene {
  name: string;
  ids: string[];
  number: number;
}

export interface ParsedScenarioWord {
  word: string;
  group: string;
  scenes: ParsedScene[];
}

export function parseScenarios(text: string, settings: PlaybackSettings) {
  const lines = text
    .split(/\r?\n/)
    .map((raw, index) => {
      const match = raw.match(/^\s*Speaker\s*([12])\s*[:：]\s*/i);
      return {
        index,
        speaker: match?.[1] as "1" | "2" | undefined,
        body: raw.slice(match?.[0].length ?? 0).trim(),
      };
    })
    .filter((row) => row.body && !row.body.startsWith("```"));

  const items: AudioItem[] = [];
  const words: ParsedScenarioWord[] = [];
  let groups = 0;
  let unmatched = 0;
  let mismatches = 0;
  let totalScenes = 0;

  for (let i = 0; i < lines.length; ) {
    const first = lines[i];
    const second = lines[i + 1];
    const word = first?.body.replace(/^["“]|["”]$/g, "").trim() ?? "";

    // Support both 7-scene blocks (30 lines) and 3+ scene IT blocks (2 + 4*N lines)
    if (
      first?.speaker === "1" &&
      second?.speaker === "2" &&
      /^[a-zA-Z][a-zA-Z0-9'’ -]*$/.test(word)
    ) {
      const scenes: ParsedScene[] = [];
      let cursor = i + 2;
      while (cursor + 3 < lines.length) {
        const s = lines.slice(cursor, cursor + 4);
        if (
          s.map((row) => row.speaker).join("") === "2121" &&
          /^场景/.test(s[0].body)
        ) {
          scenes.push({
            name: s[0].body,
            number: scenes.length + 1,
            ids: s.map((row) => "custom-" + row.index),
          });
          if (s[1].body !== s[3].body) mismatches++;
          cursor += 4;
        } else {
          break;
        }
      }
      if (scenes.length >= 3) {
        const group = "scenario-group-" + first.index;
        words.push({ word, group, scenes });
        const block = lines.slice(i, cursor);
        block.forEach((row, j) => {
          const type =
            j === 0
              ? "sceneWord"
              : j === 1
                ? "sceneMeaning"
                : ["sceneContext", "sceneFirstEn", "sceneTranslation", "sceneSecondEn"][
                    (j - 2) % 4
                  ];
          items.push({
            ...audioItem(
              "custom-" + row.index,
              row.body,
              row.speaker === "2" ? "zh-CN" : settings.accent,
              type,
              settings,
              group,
              row.speaker,
            ),
            speechText: j === 0 ? word : row.body,
            repeatCount: 1,
            pauseAfterMs: j === block.length - 1 ? settings.wordGap : settings.gap,
          });
        });
        groups++;
        totalScenes += scenes.length;
        i = cursor;
        continue;
      }
    }

    const row = lines[i++];
    const zh =
      row.speaker === "2" || (!row.speaker && /\p{Script=Han}/u.test(row.body));
    items.push(
      audioItem(
        "custom-" + row.index,
        row.body,
        zh ? "zh-CN" : settings.accent,
        zh ? "customZh" : "customEn",
        settings,
        undefined,
        row.speaker,
      ),
    );
    unmatched++;
  }

  return {
    items,
    groups,
    unmatched,
    words,
    mismatches,
    totalScenes,
    missingToeic: 0,
  };
}
