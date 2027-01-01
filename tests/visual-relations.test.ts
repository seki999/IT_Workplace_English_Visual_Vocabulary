import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { VisualPlayer } from "../src/visual/engine";
import type { VisualList } from "../src/visual/types";

it("speaks the Chinese relation labels and English terms in one Speaker 1 step", () => {
  const list = JSON.parse(readFileSync("public/data/visual/list03.json", "utf8")) as VisualList;
  const word = list.words[1];
  const index = word.steps.findIndex((s) => s.kind === "relations");
  expect(word.steps[index].speaker).toBe("1");
  const calls: string[][] = [];
  const synth = {
    getVoices: () => [],
    cancel: () => {},
    speak(u: SpeechSynthesisUtterance) {
      calls.push([u.lang, u.text]);
      u.onend?.call(u, {} as SpeechSynthesisEvent);
    },
  } as unknown as SpeechSynthesis;
  const player = new VisualPlayer(synth, () => {}, (lang) => ({
    lang: lang === "zh" ? "zh-CN" : "en-US", voiceURI: "", rate: 1, volume: 1,
  }), () => ({} as SpeechSynthesisUtterance));
  vi.useFakeTimers();
  try {
    player.setWords([word]);
    player.play(0, index);
    vi.advanceTimersByTime(400);
    expect(calls).toEqual([
      ["zh-CN", "同义词"],
      ["en-US", "resource spec"],
      ["zh-CN", "资源规格说明"],
      ["en-US", "deployment YAML"],
      ["zh-CN", "部署用 YAML 文件"],
      ["en-US", "descriptor"],
      ["zh-CN", "描述符"],
      ["zh-CN", "反义词"],
      ["en-US", "ad-hoc CLI command"],
      ["zh-CN", "临时命令行指令"],
    ]);
  } finally {
    player.stop();
    vi.useRealTimers();
  }
});

it("provides Chinese meanings for every synonym and antonym in the three lists", () => {
  for (const id of ["list01", "list02", "list03"]) {
    const list = JSON.parse(readFileSync(`public/data/visual/${id}.json`, "utf8")) as VisualList;
    for (const word of list.words) {
      const scene = word.scenes.find((s) => s.template === "relations");
      const step = word.steps.find((s) => s.kind === "relations")!;
      const expected: (string | undefined)[][] = [];
      for (const type of ["synonym", "antonym"] as const) {
        const terms = scene?.groups.find((g) => g.type === type)?.words ?? [];
        expect(terms.map((term) => term.w)).toEqual(type === "synonym" ? word.synonyms : word.antonyms);
        if (terms.length) expected.push(["zh", type === "synonym" ? "同义词" : "反义词", undefined]);
        for (const [i, term] of terms.entries()) {
          expected.push(["en", term.w, `${type}:${i}`], ["zh", term.zh, `${type}:${i}`]);
          expect(term.zh, word.word + " / " + term.w).toMatch(/\p{Script=Han}/u);
        }
      }
      expect(step.spans?.map(({ lang, start, end, relationId }) => [lang, step.text.slice(start, end), relationId])).toEqual(expected);
    }
  }
});
