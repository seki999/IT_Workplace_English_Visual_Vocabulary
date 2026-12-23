import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { asset, type List, type Manifest } from "../types";
import { loadWords } from "../drafts";
import { modes, type LearningData } from "./types";
import { useLearningProgress } from "./progress";
import { audioItem, loadLearningData } from "./data";
import { PlayerPanel, useLearningPlayer } from "./Player";
import { listeningPrompt, listeningTypes, parseListening } from "./listeningFormat";
import { rootsPrompt, rootsTypes, parseRoots, normalizeRootsText } from "./rootsFormat";
import { dialoguePrompt, dialogueTypes, parseDialogue, normalizeDialogueText } from "./dialogueFormat";
import { Dashboard, LearningReport } from "./Dashboard";
import { Speaking } from "./Speaking";
import { DialogueLearning } from "./Dialogue";
import { ScenarioLearning } from "./Scenarios";
import { parseScenarios, scenarioPrompt, scenarioTypes } from "./scenarioFormat";
import { InterviewTrainer } from "../it/InterviewTrainer";
import { MeetingTrainer } from "../it/MeetingTrainer";
import { QuizBank } from "../it/QuizBank";
import { StudyPlanView } from "../it/StudyPlanView";
import "./learning.css";

const VisualRoots = lazy(() => import("../visual/VisualRoots"));

function SubSwitch({
  items,
}: {
  items: { label: string; to: string; active: boolean }[];
}) {
  return (
    <nav className="roots-view-switch" aria-label="子视图切换">
      {items.map((item) => (
        <Link key={item.to} className={item.active ? "selected" : ""} to={item.to}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

async function resources(listId: string) {
  const response = await fetch(asset("data/manifest.json"));
  if (!response.ok) throw Error("无法加载词汇清单。");
  const manifest = (await response.json()) as Manifest;
  if (!manifest.lists.some((entry) => entry.id === listId))
    throw Error("此 List 不存在。");
  const [lists, data, drafts] = await Promise.all([
    Promise.all(
      manifest.lists.map(async (entry) => {
        const result = await fetch(asset(entry.file));
        if (!result.ok) throw Error("无法加载 " + entry.title);
        return result.json() as Promise<List>;
      }),
    ),
    loadLearningData(listId),
    loadWords(),
  ]);
  const merged = lists.map((list) => ({
    ...list,
    items: list.items.map((word) => {
      const draft = drafts.find((row) => row.id === word.id);
      return draft
        ? { ...draft, images: draft.images.length ? draft.images : word.images }
        : word;
    }),
  }));
  return { lists: merged, data };
}

type MemoryMode = "listening" | "roots" | "dialogue" | "scenarios";

function CustomText({
  listId,
  mode,
  words = [],
  phonetics,
}: {
  listId: string;
  mode: MemoryMode;
  words?: string[];
  phonetics?: Record<string, string>;
}) {
  const key = "it-vocab-custom-text:" + listId + ":" + mode;
  const [draft, setDraft] = useState<string | null>(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const [published, setPublished] = useState<string | null>(null);
  const [contentState, setContentState] = useState<
    "loading" | "available" | "missing" | "error"
  >("loading");
  const sourceText = draft ?? published ?? "";
  const text =
    mode === "dialogue"
      ? normalizeDialogueText(sourceText)
      : mode === "roots"
        ? normalizeRootsText(sourceText)
        : sourceText;

  useEffect(() => {
    const request = new AbortController();
    void (async () => {
      try {
        const response = await fetch(asset(`data/memory/${listId}/${mode}.txt`), {
          signal: request.signal,
        });
        if (request.signal.aborted) return;
        if (response.status === 404) {
          setContentState("missing");
          return;
        }
        if (!response.ok) throw new Error("Cannot load published memory text");
        const content = await response.text();
        if (request.signal.aborted) return;
        if (!/^\s*Speaker\s*1[:：]/i.test(content))
          throw new Error("Invalid published memory text");
        setPublished(content.trim());
        setContentState("available");
      } catch {
        if (!request.signal.aborted) setContentState("error");
      }
    })();
    return () => request.abort();
  }, [listId, mode]);

  const [error, setError] = useState("");
  const settings = useLearningProgress((state) => state.settings);
  const scenes = useMemo(
    () => (mode === "scenarios" ? parseScenarios(text, settings) : undefined),
    [mode, text, settings],
  );
  const [sceneFilter, setSceneFilter] = useState(0);
  const parsed = useMemo(
    () =>
      mode === "listening"
        ? parseListening(text, settings)
        : mode === "roots"
          ? parseRoots(text, settings, phonetics)
          : mode === "dialogue"
            ? parseDialogue(text, settings)
            : scenes,
    [mode, text, settings, scenes, phonetics],
  );
  const queue = useMemo(() => {
    if (scenes && sceneFilter) {
      const ids = new Set(
        scenes.words.flatMap((word) =>
          word.scenes
            .filter((scene) => scene.number === sceneFilter)
            .flatMap((scene) => scene.ids),
        ),
      );
      return scenes.items.filter((item) => ids.has(item.id));
    }
    if (parsed) return parsed.items;
    let speaker: "1" | "2" = "1";
    return text.split(/\r?\n/).flatMap((raw, index) => {
      const match = raw.match(/^\s*Speaker\s*([12])\s*[:：]\s*/i);
      if (match) speaker = match[1] === "2" ? "2" : "1";
      const body = raw.slice(match?.[0].length ?? 0).trim();
      if (!body) return [];
      const ipa =
        /^(?:(?:UK|US)\s*)?\/[^/]+\/(?:\s*[,，·]?\s*(?:(?:UK|US)\s*)?\/[^/]+\/)*\s*$/i.test(
          body,
        );
      const zh = /\p{Script=Han}/u.test(body);
      return [
        audioItem(
          "custom-" + index,
          body,
          zh ? "zh-CN" : settings.accent,
          ipa ? "ipaUK" : zh ? "customZh" : "customEn",
          settings,
          undefined,
          match || /^\s*Speaker/i.test(text) ? speaker : zh ? "2" : "1",
        ),
      ];
    });
  }, [text, settings, parsed, scenes, sceneFilter]);

  const control = useLearningPlayer(queue, listId + ":" + mode);

  function change(value: string) {
    control.stop();
    setDraft(value);
    try {
      localStorage.setItem(key, value);
      setError("");
    } catch {
      setError("浏览器存储失败，请复制内容自行备份。");
    }
  }

  function restorePublished() {
    if (draft !== null && !window.confirm("恢复网站内置内容并删除当前浏览器的自定义修改？"))
      return;
    control.stop();
    try {
      localStorage.removeItem(key);
      setDraft(null);
      setError("");
    } catch {
      setError("浏览器存储失败，不能删除本地修改。");
    }
  }

  const queueIndex = new Map(control.queue.map((item, index) => [item.id, index]));

  return (
    <>
      <section className="learning-card" hidden={settings.hiddenText}>
        <details>
          <summary>
            {mode === "roots"
              ? "词根与整词联想"
              : mode === "dialogue"
                ? "速记对话脚本"
                : mode === "scenarios"
                  ? "多场景双语文本"
                  : "声音记忆脚本"}{" "}
            · 生成规范与提示词
          </summary>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {mode === "roots"
              ? rootsPrompt
              : mode === "dialogue"
                ? dialoguePrompt
                : mode === "scenarios"
                  ? scenarioPrompt
                  : listeningPrompt}
          </pre>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  (mode === "roots"
                    ? rootsPrompt
                    : mode === "dialogue"
                      ? dialoguePrompt
                      : mode === "scenarios"
                        ? scenarioPrompt
                        : listeningPrompt) +
                    "\n\n本次词汇：\n" +
                    words.join("\n"),
                );
                setError("");
              } catch {
                setError("复制失败，请手动复制。");
              }
            }}
          >
            复制提示词和当前 List 词汇
          </button>
        </details>

        <label htmlFor="custom-learning-text">Speaker 1 / Speaker 2 学习文本（支持连续自动播放）</label>
        <p>
          {draft !== null
            ? "正在使用此浏览器中的自定义内容。"
            : contentState === "available"
              ? "正在使用 IT 职场英语内置学习脚本，点击下方播放按钮即可免鼠标自动连播全部词汇。"
              : contentState === "loading"
                ? "正在加载内置学习内容…"
                : "暂无内置内容，可粘贴自定义文本。"}
        </p>
        <textarea
          id="custom-learning-text"
          value={text}
          rows={10}
          onChange={(event) => change(event.target.value)}
          style={{ width: "100%", boxSizing: "border-box", resize: "vertical" }}
        />
        <div className="learn-actions">
          <button
            disabled={!text}
            onClick={() => {
              if (window.confirm("清空当前页面的学习内容？")) change("");
            }}
          >
            清空
          </button>
          {published !== null && draft !== null && (
            <button onClick={restorePublished}>恢复网站内置内容</button>
          )}
          <small>支持 Speaker 1（英文）/ Speaker 2（中文）自动分语种朗读。</small>
        </div>

        {parsed && text.trim() && (
          <p role="status">
            已识别 {parsed.groups} 组标准学习内容；{parsed.unmatched} 行非标准行。
          </p>
        )}

        {scenes && text.trim() && (
          <>
            <p>
              完整多场景例句：{scenes.totalScenes} 条 · 当前 List 覆盖：
              {new Set(
                scenes.words
                  .map((w) => w.word.toLowerCase())
                  .filter((w) => words.some((target) => target.toLowerCase() === w)),
              ).size}{" "}
              / {new Set(words.map((w) => w.toLowerCase())).size}
            </p>
            <label>
              场景播放范围
              <select
                value={sceneFilter}
                onChange={(event) => {
                  control.stop();
                  setSceneFilter(Number(event.target.value));
                }}
              >
                <option value={0}>全部场景与基础讲解</option>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    仅各词汇的场景 {n}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        {error && <p role="alert">{error}</p>}

        {queue.map((item) => (
          <p
            key={item.id}
            id={"learning-" + item.id}
            className={
              control.state !== "idle" && control.active?.id === item.id
                ? "reading"
                : ""
            }
          >
            <button
              onClick={() => {
                const index = queueIndex.get(item.id);
                if (index !== undefined) control.play(index);
              }}
              disabled={!queueIndex.has(item.id)}
            >
              ▶
            </button>
            {" Speaker " + item.speaker + ": " + item.displayText}
          </p>
        ))}
      </section>
      <PlayerPanel
        control={control}
        types={
          mode === "listening"
            ? listeningTypes
            : mode === "roots"
              ? rootsTypes
              : mode === "dialogue"
                ? dialogueTypes
                : scenarioTypes
        }
      />
    </>
  );
}

function Workspace({ listId, mode }: { listId: string; mode: string }) {
  const navigate = useNavigate();
  const { theme, setTheme } = useLearningProgress();
  const [loaded, setLoaded] = useState<{ lists: List[]; data: LearningData }>();
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    void resources(listId)
      .then((value) => {
        if (alive) setLoaded(value);
      })
      .catch((reason) => {
        if (alive) setError(String(reason));
      });
    return () => {
      alive = false;
    };
  }, [listId]);

  const list = loaded?.lists.find((row) => row.id === listId);
  const allWords = useMemo(
    () => loaded?.lists.flatMap((l) => l.items) ?? [],
    [loaded],
  );
  const phonetics = useMemo(
    () =>
      Object.fromEntries(
        (list?.items ?? []).map((word) => [word.word.toLowerCase(), word.ipa.us]),
      ),
    [list],
  );

  const normalizedMode =
    mode === "dialogue-script"
      ? "dialogue"
      : mode === "scenarios-text"
        ? "scenarios"
        : mode;
  const selected = modes.find((row) => row.id === normalizedMode);
  const index = loaded?.lists.findIndex((row) => row.id === listId) ?? -1;
  const route = (id: string) => `/learn/${id}${mode ? "/" + mode : ""}`;

  return (
    <div className="learning-shell" data-theme={theme}>
      <header className="learning-topbar">
        <Link to={`/learn/${listId}`} className="learning-brand">
          IT ENGLISH <span>STUDIO</span>
        </Link>
        <nav aria-label="学习导航">
          <Link to={`/list/${listId}`}>返回词库主视图</Link>
          <Link to={`/learn/${listId}`}>九维学习首页</Link>
          <Link to={`/learn/${listId}/plan`}>28天计划</Link>
          <Link to={`/learn/${listId}/report`}>学习报告</Link>
        </nav>
        <button
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          aria-label="切换深浅主题"
        >
          {theme === "light" ? "深色模式" : "浅色模式"}
        </button>
      </header>
      <main className="learning-main">
        <div className="learning-breadcrumb">
          <span>
            {list?.title ?? listId} {selected ? " / " + selected.zh : ""}
          </span>
          {loaded && (
            <div className="learning-list-switcher" role="group" aria-label="切换 List">
              <button
                disabled={index <= 0}
                onClick={() => navigate(route(loaded.lists[index - 1].id))}
              >
                上一个 List
              </button>
              <label className="learning-list-select">
                <span>切换 List</span>
                <select
                  value={listId}
                  onChange={(e) => navigate(route(e.target.value))}
                >
                  {loaded.lists.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.title}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={index >= loaded.lists.length - 1}
                onClick={() => navigate(route(loaded.lists[index + 1].id))}
              >
                下一个 List
              </button>
            </div>
          )}
        </div>

        {mode && (
          <nav className="learning-mode-nav" aria-label="切换学习模式">
            {modes.map((row) => (
              <Link
                key={row.id}
                className={normalizedMode === row.id ? "selected" : ""}
                to={`/learn/${listId}/${row.id}`}
              >
                {row.zh}
              </Link>
            ))}
          </nav>
        )}

        {selected && (
          <header className="mode-heading">
            <p>{selected.title}</p>
            <h1>{selected.zh}</h1>
          </header>
        )}

        {error ? (
          <p role="alert">{error}</p>
        ) : !list || !loaded ? (
          <p role="status">正在加载学习内容…</p>
        ) : mode === "" ? (
          <Dashboard list={list} data={loaded.data} />
        ) : mode === "report" ? (
          <LearningReport list={list} lists={loaded.lists} data={loaded.data} />
        ) : mode === "listening" ? (
          <CustomText
            listId={list.id}
            mode="listening"
            words={list.items.map((word) => word.word)}
          />
        ) : mode === "speaking" ? (
          <Speaking list={list} />
        ) : mode === "roots" ? (
          <>
            <SubSwitch
              items={[
                { label: "词根与整词联想朗读", to: `/learn/${list.id}/roots`, active: true },
                { label: "3D 动态可视化记忆", to: `/learn/${list.id}/roots-visual`, active: false },
              ]}
            />
            <CustomText
              listId={list.id}
              mode="roots"
              words={list.items.map((word) => word.word)}
              phonetics={phonetics}
            />
          </>
        ) : mode === "roots-visual" ? (
          <>
            <SubSwitch
              items={[
                { label: "词根与整词联想朗读", to: `/learn/${list.id}/roots`, active: false },
                { label: "3D 动态可视化记忆", to: `/learn/${list.id}/roots-visual`, active: true },
              ]}
            />
            <Suspense fallback={<p role="status">正在加载 3D 动态可视化引擎…</p>}>
              <VisualRoots list={list} data={loaded.data} />
            </Suspense>
          </>
        ) : mode === "dialogue" ? (
          <>
            <SubSwitch
              items={[
                { label: "10 集跨云连续剧情（角色扮演）", to: `/learn/${list.id}/dialogue`, active: true },
                { label: "逐词问答连播脚本 (dialogue.txt)", to: `/learn/${list.id}/dialogue-script`, active: false },
              ]}
            />
            <DialogueLearning allWords={allWords} listId={list.id} />
          </>
        ) : mode === "dialogue-script" ? (
          <>
            <SubSwitch
              items={[
                { label: "10 集跨云连续剧情（角色扮演）", to: `/learn/${list.id}/dialogue`, active: false },
                { label: "逐词问答连播脚本 (dialogue.txt)", to: `/learn/${list.id}/dialogue-script`, active: true },
              ]}
            />
            <CustomText
              listId={list.id}
              mode="dialogue"
              words={list.items.map((word) => word.word)}
            />
          </>
        ) : mode === "scenarios" ? (
          <>
            <SubSwitch
              items={[
                { label: "七大 IT 职场结构化场景与测试", to: `/learn/${list.id}/scenarios`, active: true },
                { label: "多场景双语语音连播 (scenarios.txt)", to: `/learn/${list.id}/scenarios-text`, active: false },
              ]}
            />
            <ScenarioLearning list={list} data={loaded.data} />
          </>
        ) : mode === "scenarios-text" ? (
          <>
            <SubSwitch
              items={[
                { label: "七大 IT 职场结构化场景与测试", to: `/learn/${list.id}/scenarios`, active: false },
                { label: "多场景双语语音连播 (scenarios.txt)", to: `/learn/${list.id}/scenarios-text`, active: true },
              ]}
            />
            <CustomText
              listId={list.id}
              mode="scenarios"
              words={[...new Set(list.items.map((word) => word.word))]}
            />
          </>
        ) : mode === "interview" ? (
          <InterviewTrainer allWords={allWords} />
        ) : mode === "meeting" ? (
          <MeetingTrainer allWords={allWords} />
        ) : mode === "quiz" ? (
          <QuizBank listId={list.id} allWords={allWords} />
        ) : mode === "plan" ? (
          <StudyPlanView allWords={allWords} />
        ) : (
          <p role="alert">学习模式不存在，请使用上方入口。</p>
        )}
      </main>
    </div>
  );
}

export default function LearningRouter() {
  const { listId = "list01", mode = "" } = useParams();
  return <Workspace key={listId + ":" + mode} listId={listId} mode={mode} />;
}
