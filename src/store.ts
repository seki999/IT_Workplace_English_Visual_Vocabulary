import { create } from "zustand";
import { persist } from "zustand/middleware";
import { fields, type Field } from "./types";

export interface Settings {
  mode: "both" | "text" | "image";
  font: number;
  ratio: number;
  visible: Field[];
  showWordPosition?: boolean;
  overlay: Field[];
  imageIpa: boolean;
  overlayPosition: "top" | "center" | "bottom";
  overlayColor: string;
  overlaySize: number;
  overlayBackground: number;
  reveal: boolean;
  order: Field[];
  enRate: number;
  zhRate: number;
  pitch: number;
  volume: number;
  enVoice: string;
  zhVoice: string;
  accent: "en-US" | "en-GB";
  repeat: number;
  fieldRepeat: number;
  gap: number;
  itemGap: number;
  loop: boolean;
  allLists: boolean;
  playbackListIds?: string[];
  currentOnly: boolean;
  autoScroll: boolean;
  scrollPosition: ScrollLogicalPosition;
  pauseFollow: boolean;
  wake: boolean;
  compress: boolean;
  quality: number;
}

export const defaults: Settings = {
  mode: "image",
  font: 18,
  ratio: 65,
  showWordPosition: true,
  visible: [
    "word",
    "meaning",
    "collocation.en",
    "collocation.zh",
    "example.en",
    "example.zh",
  ],
  overlay: [...fields],
  imageIpa: true,
  overlayPosition: "bottom",
  overlayColor: "#38bdf8",
  overlaySize: 30,
  overlayBackground: 0.72,
  reveal: false,
  order: ["word", "meaning", "example.en"],
  enRate: 0.85,
  zhRate: 1.15,
  pitch: 1,
  volume: 1,
  enVoice: "",
  zhVoice: "",
  accent: "en-US",
  repeat: 1,
  fieldRepeat: 1,
  gap: 300,
  itemGap: 500,
  loop: true,
  allLists: true,
  currentOnly: false,
  autoScroll: true,
  scrollPosition: "center",
  pauseFollow: true,
  wake: true,
  compress: true,
  quality: 0.82,
};

export const readingDefaults = {
  order: defaults.order,
  allLists: defaults.allLists,
  playbackListIds: undefined,
  loop: defaults.loop,
  currentOnly: defaults.currentOnly,
  wake: defaults.wake,
};

export const imageDefaults = {
  mode: defaults.mode,
  ratio: defaults.ratio,
  overlaySize: defaults.overlaySize,
  overlayPosition: defaults.overlayPosition,
  scrollPosition: defaults.scrollPosition,
};

interface SavedReader {
  listId: string;
  positions: Record<string, number>;
  settings: Settings;
}

export const useStore = create<SavedReader & {
  setList: (id: string) => void;
  setPosition: (id: string, n: number) => void;
  set: (s: Partial<Settings>) => void;
}>()(
  persist(
    (set) => ({
      listId: "list01",
      positions: {},
      settings: defaults,
      setList: (listId) => set({ listId }),
      setPosition: (id, n) =>
        set((s) => ({ positions: { ...s.positions, [id]: n } })),
      set: (settings) =>
        set((s) => ({ settings: { ...s.settings, ...settings } })),
    }),
    {
      name: "it-vocab-settings-v1",
      // Keep the original key so returning readers retain their positions.
      version: 2,
      partialize: ({ listId, positions, settings }): SavedReader => ({
        listId, positions, settings,
      }),
      migrate: (stored, version): SavedReader => {
        const reader = stored as SavedReader;
        if (version >= 2) return reader;
        return {
          ...reader,
          settings: {
            ...defaults,
            ...reader.settings,
            ...readingDefaults,
            ...imageDefaults,
          },
        };
      },
    },
  ),
);
