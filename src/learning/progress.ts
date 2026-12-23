import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ITSkillDimension, SelfAssessmentStatus } from "../it/types";
import type { LearningMode, PlaybackSettings } from "./types";
import { modes, playbackDefaults } from "./types";

export interface PracticeRecord {
  id: string;
  wordId?: string;
  contextId?: string;
  level: string;
  reference: string;
  transcript: string;
  similarity: number;
  completeness: number;
  at: number;
}

export interface ExamRecord {
  id: string;
  listId: string;
  at: number;
  duration: number;
  questionIds: string[];
  answers: Record<string, number>;
  correct: number;
  total: number;
  wrongWordIds: string[];
  wrongQuestionIds: string[];
}

export interface WordProgress {
  mastery: Partial<Record<LearningMode, number>>;
  skills?: Partial<Record<ITSkillDimension, number>>;
  selfStatus?: SelfAssessmentStatus;
  repetitions: number;
  interval: number;
  last: number;
  due: number;
  favorite: boolean;
}

export interface ProgressData {
  schemaVersion: 1;
  words: Record<string, WordProgress>;
  positions: Record<string, number>;
  practice: PracticeRecord[];
  exams: ExamRecord[];
  completedPlanDays?: number[];
  interviewDone?: string[];
  meetingDone?: string[];
}

const empty: ProgressData = {
  schemaVersion: 1,
  words: {},
  positions: {},
  practice: [],
  exams: [],
  completedPlanDays: [],
  interviewDone: [],
  meetingDone: [],
};

export const intervals = [1, 3, 7, 14, 30, 60];

const modeToSkill: Partial<Record<LearningMode, ITSkillDimension>> = {
  listening: "listening",
  speaking: "pronunciation",
  roots: "reading",
  "roots-visual": "reading",
  dialogue: "collocation",
  scenarios: "activeSentence",
  interview: "interview",
  meeting: "meeting",
  quiz: "reading",
};

export function reviewResult(
  previous: WordProgress | undefined,
  mode: LearningMode,
  score: number,
  now = Date.now(),
): WordProgress {
  const clamped = Math.max(0, Math.min(1, score));
  const interval =
    clamped >= 0.8
      ? Math.min((previous?.interval ?? -1) + 1, intervals.length - 1)
      : 0;
  const skill = modeToSkill[mode];
  return {
    mastery: { ...previous?.mastery, [mode]: clamped },
    skills: skill
      ? { ...previous?.skills, [skill]: clamped }
      : previous?.skills,
    selfStatus: previous?.selfStatus ?? "unclassified",
    repetitions: (previous?.repetitions ?? 0) + 1,
    interval,
    last: now,
    due: now + (clamped >= 0.8 ? intervals[interval] : 1) * 86400000,
    favorite: previous?.favorite ?? false,
  };
}

function baseWordProgress(previous?: WordProgress): WordProgress {
  return (
    previous ?? {
      mastery: {},
      skills: {},
      selfStatus: "unclassified",
      repetitions: 0,
      interval: 0,
      last: 0,
      due: 0,
      favorite: false,
    }
  );
}

export const useLearningProgress = create<{
  data: ProgressData;
  settings: PlaybackSettings;
  theme: "light" | "dark";
  grade: (wordId: string, mode: LearningMode, score: number) => void;
  setSkill: (wordId: string, skill: ITSkillDimension, score: number) => void;
  setSelfStatus: (wordId: string, status: SelfAssessmentStatus) => void;
  favorite: (wordId: string) => void;
  position: (key: string, value: number) => void;
  togglePlanDay: (day: number) => void;
  markInterviewDone: (id: string) => void;
  markMeetingDone: (id: string) => void;
  addPractice: (record: PracticeRecord) => void;
  addExam: (record: ExamRecord) => void;
  configure: (settings: PlaybackSettings) => void;
  setTheme: (theme: "light" | "dark") => void;
  restore: (data: ProgressData) => void;
}>()(
  persist(
    (set) => ({
      data: empty,
      settings: playbackDefaults,
      theme: "light",
      grade: (id, mode, score) =>
        set((state) => ({
          data: {
            ...state.data,
            words: {
              ...state.data.words,
              [id]: reviewResult(state.data.words[id], mode, score),
            },
          },
        })),
      setSkill: (id, skill, score) =>
        set((state) => {
          const prev = baseWordProgress(state.data.words[id]);
          return {
            data: {
              ...state.data,
              words: {
                ...state.data.words,
                [id]: {
                  ...prev,
                  skills: { ...prev.skills, [skill]: Math.max(0, Math.min(1, score)) },
                  last: Date.now(),
                },
              },
            },
          };
        }),
      setSelfStatus: (id, status) =>
        set((state) => {
          const prev = baseWordProgress(state.data.words[id]);
          return {
            data: {
              ...state.data,
              words: {
                ...state.data.words,
                [id]: { ...prev, selfStatus: status, last: Date.now() },
              },
            },
          };
        }),
      favorite: (id) =>
        set((state) => {
          const previous = baseWordProgress(state.data.words[id]);
          return {
            data: {
              ...state.data,
              words: {
                ...state.data.words,
                [id]: { ...previous, favorite: !previous.favorite },
              },
            },
          };
        }),
      position: (key, value) =>
        set((state) => ({
          data: {
            ...state.data,
            positions: { ...state.data.positions, [key]: value },
          },
        })),
      togglePlanDay: (day) =>
        set((state) => {
          const prev = state.data.completedPlanDays ?? [];
          const next = prev.includes(day)
            ? prev.filter((d) => d !== day)
            : [...prev, day].sort((a, b) => a - b);
          return { data: { ...state.data, completedPlanDays: next } };
        }),
      markInterviewDone: (id) =>
        set((state) => {
          const prev = state.data.interviewDone ?? [];
          if (prev.includes(id)) return state;
          return { data: { ...state.data, interviewDone: [...prev, id] } };
        }),
      markMeetingDone: (id) =>
        set((state) => {
          const prev = state.data.meetingDone ?? [];
          if (prev.includes(id)) return state;
          return { data: { ...state.data, meetingDone: [...prev, id] } };
        }),
      addPractice: (record) =>
        set((state) => ({
          data: {
            ...state.data,
            practice: [...state.data.practice, record].slice(-2000),
          },
        })),
      addExam: (record) =>
        set((state) => ({
          data: {
            ...state.data,
            exams: [...state.data.exams, record].slice(-300),
          },
        })),
      configure: (settings) => set({ settings }),
      setTheme: (theme) => set({ theme }),
      restore: (data) => set({ data }),
    }),
    { name: "it-vocab-learning-v1", version: 1 },
  ),
);

export function parseLearningBackup(
  text: string,
  validIds: Set<string>,
): ProgressData {
  if (text.length > 10_000_000) throw Error("学习备份超过 10 MB。");
  const value = JSON.parse(text) as ProgressData;
  if (
    value.schemaVersion !== 1 ||
    !value.words ||
    !value.positions ||
    !Array.isArray(value.practice) ||
    !Array.isArray(value.exams)
  )
    throw Error("不是受支持的学习备份。");
  const words: ProgressData["words"] = {};
  for (const [id, row] of Object.entries(value.words)) {
    if (!validIds.has(id)) continue;
    if (
      !row ||
      !row.mastery ||
      !Number.isFinite(row.due) ||
      !Number.isFinite(row.last) ||
      !Number.isInteger(row.interval) ||
      row.interval < 0 ||
      row.interval >= intervals.length ||
      !Number.isInteger(row.repetitions) ||
      row.repetitions < 0
    )
      throw Error("单词进度数据无效。");
    for (const [mode, score] of Object.entries(row.mastery))
      if (
        !modes.some((item) => item.id === mode) ||
        typeof score !== "number" ||
        score < 0 ||
        score > 1
      )
        throw Error("掌握度无效。");
    words[id] = row;
  }
  const positions = Object.fromEntries(
    Object.entries(value.positions).filter(
      ([key, n]) =>
        /^list\d+:[a-z-]+$/.test(key) &&
        Number.isInteger(n) &&
        n >= 0 &&
        n < 100000,
    ),
  );
  const practice = value.practice.filter((row) =>
    row.wordId ? validIds.has(row.wordId) : typeof row.contextId === "string",
  );
  if (
    practice.some(
      (row) =>
        !row.id ||
        !Number.isFinite(row.at) ||
        typeof row.transcript !== "string" ||
        typeof row.reference !== "string" ||
        !Number.isFinite(row.similarity) ||
        row.similarity < 0 ||
        row.similarity > 1 ||
        !Number.isFinite(row.completeness) ||
        row.completeness < 0 ||
        row.completeness > 1,
    )
  )
    throw Error("跟读记录无效。");
  if (
    value.exams.some(
      (row) =>
        !row.id ||
        !/^(?:list\d+|all)$/.test(row.listId) ||
        !Number.isFinite(row.at) ||
        !Number.isFinite(row.duration) ||
        row.duration < 0 ||
        !Array.isArray(row.questionIds) ||
        !Array.isArray(row.wrongWordIds) ||
        !Array.isArray(row.wrongQuestionIds) ||
        !row.answers ||
        !Number.isInteger(row.correct) ||
        !Number.isInteger(row.total) ||
        row.correct < 0 ||
        row.correct > row.total,
    )
  )
    throw Error("考试记录无效。");
  return {
    schemaVersion: 1,
    words,
    positions,
    practice: practice.slice(-2000),
    exams: value.exams.slice(-300),
    completedPlanDays: Array.isArray(value.completedPlanDays)
      ? value.completedPlanDays.filter(
          (d) => Number.isInteger(d) && d >= 1 && d <= 28,
        )
      : [],
    interviewDone: Array.isArray(value.interviewDone)
      ? value.interviewDone.filter((x) => typeof x === "string")
      : [],
    meetingDone: Array.isArray(value.meetingDone)
      ? value.meetingDone.filter((x) => typeof x === "string")
      : [],
  };
}
