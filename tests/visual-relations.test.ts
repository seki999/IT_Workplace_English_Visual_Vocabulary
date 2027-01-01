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
    vi.advanceTimersByTime(200);
    expect(calls).toEqual([
      ["zh-CN", "同义词"],
      ["en-US", "resource spec, deployment YAML, descriptor."],
      ["zh-CN", "同反义词"],
      ["en-US", "ad-hoc CLI command."],
    ]);
  } finally {
    player.stop();
    vi.useRealTimers();
  }
});
