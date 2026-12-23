import { asset } from "../types";
import type { Dialogue } from "../learning/types";
import type {
  ITCategory,
  ITInterviewQuestion,
  ITMeetingTask,
  ITQuizQuestion,
  ITStudyPlan,
  ITWordExtension,
  ImageGenerationTask,
} from "./types";

const cache = new Map<string, Promise<unknown>>();

function fetchJson<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetch(asset(path)).then(async (res) => {
        if (!res.ok) throw new Error(`无法加载 ${path} (${res.status})`);
        return res.json() as Promise<T>;
      }),
    );
  }
  return cache.get(path) as Promise<T>;
}

export async function loadCategories(): Promise<ITCategory[]> {
  const data = await fetchJson<{ categories: ITCategory[] }>("data/it/categories.json");
  return data.categories;
}

export async function loadExtensions(): Promise<Map<string, ITWordExtension>> {
  const data = await fetchJson<{ items: ITWordExtension[] }>("data/it/extensions.json");
  return new Map(data.items.map((item) => [item.wordId, item]));
}

export async function loadStudyPlan(): Promise<ITStudyPlan> {
  return fetchJson<ITStudyPlan>("data/it/study-plan.json");
}

export async function loadInterviews(): Promise<ITInterviewQuestion[]> {
  const data = await fetchJson<{ items: ITInterviewQuestion[] }>("data/it/interviews.json");
  return data.items;
}

export async function loadMeetings(): Promise<ITMeetingTask[]> {
  const data = await fetchJson<{ items: ITMeetingTask[] }>("data/it/meetings.json");
  return data.items;
}

export async function loadQuizzes(): Promise<ITQuizQuestion[]> {
  const data = await fetchJson<{ items: ITQuizQuestion[] }>("data/it/quizzes.json");
  return data.items;
}

export async function loadAllDialogues(): Promise<
  (Dialogue & { episode: number; listId: string })[]
> {
  const data = await fetchJson<{
    episodes: (Dialogue & { episode: number; listId: string })[];
  }>("data/it/dialogues.json");
  return data.episodes;
}

export async function loadImageQueue(): Promise<{
  total: number;
  generatedCount: number;
  spec: { aspectRatio: string; dimensions: string; format: string };
  tasks: ImageGenerationTask[];
}> {
  return fetchJson("data/it/image-generation-queue.json");
}
