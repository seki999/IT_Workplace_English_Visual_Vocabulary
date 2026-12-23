import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  coverage,
  matchesTargetWord,
  wordForms,
} from "../src/learning/data";
import { parseListening } from "../src/learning/listeningFormat";
import { parseRoots } from "../src/learning/rootsFormat";
import { parseDialogue } from "../src/learning/dialogueFormat";
import { parseScenarios } from "../src/learning/scenarioFormat";
import {
  intervals,
  parseLearningBackup,
  reviewResult,
} from "../src/learning/progress";
import { playbackDefaults } from "../src/learning/types";
import { builtKinds } from "../src/visual/three/models";
import { drawnKinds } from "../src/visual/abstract";
import { templateFor } from "../src/visual/registry";
import type { List } from "../src/types";
import type { LearningData } from "../src/learning/types";
import type { VisualList } from "../src/visual/types";

describe("IT Workplace English inflection & phrasal verb matching", () => {
  it("recognizes irregular and split phrasal verb forms accurately", () => {
    expect(matchesTargetWord("bring up", "He brought up a critical latency concern.")).toBe(true);
    expect(matchesTargetWord("walk through", "Let me walk you through the AWS VPC diagram.")).toBe(true);
    expect(matchesTargetWord("take the lead", "She took the lead on the Direct Connect cutover.")).toBe(true);
    expect(matchesTargetWord("take into account", "We took cross-region latency into account.")).toBe(true);
    expect(matchesTargetWord("seek clarification", "I sought clarification from the product owner.")).toBe(true);
    expect(matchesTargetWord("get back to someone", "I will check and get back to you by 3 p.m.")).toBe(true);
    expect(matchesTargetWord("raise a concern", "Several engineers raised concerns about single-AZ.")).toBe(true);
    expect(matchesTargetWord("failover", "Traffic failed over cleanly to IPSec VPN.")).toBe(true);
    expect(matchesTargetWord("sign-off", "Elena signed off on Revision 1.3.")).toBe(true);
    expect(matchesTargetWord("handover", "We handed over all runbooks to Osaka SRE.")).toBe(true);
    expect(wordForms("bring up")).toContain("brought up");
  });
});

describe("Speaker 1 / Speaker 2 memory files parsing (all 3 lists)", () => {
  for (const listId of ["list01", "list02", "list03"]) {
    const list = JSON.parse(readFileSync(`public/data/${listId}.json`, "utf8")) as List;

    it(`${listId}: listening.txt, roots.txt, dialogue.txt, scenarios.txt parse with 0 unmatched lines`, () => {
      const listening = parseListening(
        readFileSync(`public/data/memory/${listId}/listening.txt`, "utf8"),
        playbackDefaults,
      );
      expect(listening.groups).toBe(list.items.length);
      expect(listening.unmatched).toBe(0);

      const roots = parseRoots(
        readFileSync(`public/data/memory/${listId}/roots.txt`, "utf8"),
        playbackDefaults,
      );
      expect(roots.groups).toBe(list.items.length);
      expect(roots.unmatched).toBe(0);

      const dialogue = parseDialogue(
        readFileSync(`public/data/memory/${listId}/dialogue.txt`, "utf8"),
        playbackDefaults,
      );
      expect(dialogue.groups).toBe(list.items.length);
      expect(dialogue.unmatched).toBe(0);
      expect(dialogue.longAnswers).toBe(0);

      const scenarios = parseScenarios(
        readFileSync(`public/data/memory/${listId}/scenarios.txt`, "utf8"),
        playbackDefaults,
      );
      expect(scenarios.groups).toBe(list.items.length);
      expect(scenarios.totalScenes).toBe(list.items.length * 3);
      expect(scenarios.unmatched).toBe(0);
      expect(scenarios.mismatches).toBe(0);
    });
  }
});

describe("3D & Canvas2D IT visualization engine integrity", () => {
  it("registers all custom IT 3D models and Canvas2D technical animations", () => {
    for (const model of [
      "server_rack",
      "k8s_pod",
      "cloud_hub",
      "network_router",
      "database_cylinder",
      "shield_vault",
      "pipeline_gate",
      "metric_screen",
    ]) {
      expect(builtKinds).toContain(model);
    }
    for (const kind of [
      "it_scalability",
      "it_bottleneck",
      "it_failover",
      "it_replication",
      "it_latency",
      "it_orchestration",
      "it_reconciliation",
      "it_ownership",
    ]) {
      expect(drawnKinds).toContain(kind);
    }
  });

  it("all 135 visual records use valid registered templates, models, and abstract kinds", () => {
    let total = 0;
    for (const listId of ["list01", "list02", "list03"]) {
      const vlist = JSON.parse(readFileSync(`public/data/visual/${listId}.json`, "utf8")) as VisualList;
      total += vlist.words.length;
      for (const vw of vlist.words) {
        expect(vw.authored).toBe(true);
        for (const t of vw.templates) expect(templateFor(t).id).toBe(t);
        for (const s of vw.scenes) {
          if (s.template === "object3d" || s.template === "action3d") {
            for (const m of s.models) expect(builtKinds).toContain(m.kind);
          }
          if (s.template === "abstract") expect(drawnKinds).toContain(s.kind);
        }
      }
    }
    expect(total).toBe(135);
  });
});

describe("SRS spaced repetition, personal progress, and backup validation", () => {
  it("advances across 1, 3, 7, 14, 30, 60 day intervals and resets on failure", () => {
    expect(intervals).toEqual([1, 3, 7, 14, 30, 60]);
    const t0 = 1_700_000_000_000;
    let state = reviewResult(undefined, "interview", 0.9, t0);
    expect(state.interval).toBe(0);
    expect(state.selfStatus).toBe("unclassified");
    expect(state.skills?.interview).toBe(0.9);
    expect(state.due).toBe(t0 + 1 * 86400000);

    state = reviewResult(state, "meeting", 1, t0);
    expect(state.interval).toBe(1);
    expect(state.due).toBe(t0 + 3 * 86400000);

    state = reviewResult(state, "quiz", 0.4, t0);
    expect(state.interval).toBe(0);
    expect(state.due).toBe(t0 + 1 * 86400000);
  });

  it("validates backup JSON cleanly and preserves IT study progress", () => {
    const validIds = new Set(["v000001", "v000002"]);
    const payload = JSON.stringify({
      schemaVersion: 1,
      words: {
        v000001: {
          mastery: { interview: 1, meeting: 0.85 },
          skills: { interview: 1, meeting: 0.85 },
          selfStatus: "active",
          repetitions: 2,
          interval: 1,
          last: 1700000000000,
          due: 1700259200000,
          favorite: true,
        },
      },
      positions: { "list01:listening": 3 },
      practice: [],
      exams: [],
      completedPlanDays: [1, 2],
      interviewDone: ["int-001"],
      meetingDone: ["mtg-001"],
    });
    const parsed = parseLearningBackup(payload, validIds);
    expect(parsed.words.v000001.selfStatus).toBe("active");
    expect(parsed.completedPlanDays).toEqual([1, 2]);
    expect(parsed.interviewDone).toEqual(["int-001"]);
    expect(parsed.meetingDone).toEqual(["mtg-001"]);
  });

  it("verifies list01..03 structured learning coverage", () => {
    for (const listId of ["list01", "list02", "list03"]) {
      const list = JSON.parse(readFileSync(`public/data/${listId}.json`, "utf8")) as List;
      const learning = JSON.parse(readFileSync(`public/data/learning/${listId}.json`, "utf8")) as LearningData;
      const rows = coverage(list.items, learning);
      expect(rows.filter((r) => !r.root).map((r) => r.word.word)).toEqual([]);
      expect(rows.filter((r) => r.scenes.length === 0).map((r) => r.word.word)).toEqual([]);
      expect(rows.filter((r) => r.tested === 0).map((r) => r.word.word)).toEqual([]);
    }
  });
});
