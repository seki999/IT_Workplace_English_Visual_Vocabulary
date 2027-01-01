// 「动态可视化记忆」: narrated, animated word roots study page for one List.
import { useEffect, useMemo, useRef, useState } from "react";
import { asset, type List } from "../types";
import type { LearningData } from "../learning/types";
import { useLearningProgress } from "../learning/progress";
import { normalizeRootsText } from "../learning/rootsFormat";
import { buildVisualList } from "./build.ts";
import { VisualPlayer, defaultOptions, type VisualOptions, type VisualSnapshot } from "./engine.ts";
import { Stage, stageVariance, type StageView } from "./Stage.tsx";
import { Quiz } from "./templates.tsx";
import { templateFor } from "./registry.ts";
import type { VisualList, VisualWord } from "./types.ts";
import "./visual.css";

interface Prefs extends VisualOptions {
  shuffle: boolean;
  hideZh: boolean;
  hideEn: boolean;
  auto: boolean;
  view: StageView;
}
const prefsKey = "it-vocab-visual-v1";
function loadPrefs(): Prefs {
  const base: Prefs = { ...defaultOptions, shuffle: false, hideZh: false, hideEn: false, auto: true, view: "narration" };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(prefsKey) ?? "{}") };
  } catch {
    return base;
  }
}

async function loadVisual(list: List, data: LearningData): Promise<VisualList> {
  const response = await fetch(asset(`data/visual/${list.id}.json`));
  // Some static servers answer a missing file with the HTML index page, so check the type too.
  const published = response.ok && (response.headers.get("content-type") ?? "").includes("json")
    ? ((await response.json().catch(() => undefined)) as VisualList | undefined)
    : undefined;
  if (published?.words) {
    // Keep the published visuals but follow the vocabulary order and records actually loaded.
    if (published.words.length === list.items.length && published.words.every((w, i) => w.wordId === list.items[i].id)) return published;
  }
  const roots = await fetch(asset(`data/memory/${list.id}/roots.txt`));
  const text = roots.ok ? normalizeRootsText(await roots.text()) : "";
  return buildVisualList(list, data.roots, text);
}

function shuffled(n: number) {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export default function VisualRoots({ list, data }: { list: List; data: LearningData }) {
  const [visual, setVisual] = useState<VisualList>();
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    loadVisual(list, data).then((v) => alive && setVisual(v)).catch((e) => alive && setError(String(e)));
    return () => { alive = false; };
  }, [list, data]);
  if (error) return <p role="alert">{error}</p>;
  if (!visual) return <p role="status">正在准备动态可视化内容…</p>;
  return <VisualPlayerView list={list} words={visual.words} />;
}

function VisualPlayerView({ list, words }: { list: List; words: VisualWord[] }) {
  const settings = useLearningProgress((s) => s.settings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [prefs, setPrefs] = useState(loadPrefs);
  const [snap, setSnap] = useState<VisualSnapshot>({ state: "idle", word: 0, step: 0, revealed: false, recallLeft: 0, char: -1 });
  const [quiz, setQuiz] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [player] = useState(
    () =>
      new VisualPlayer(
        "speechSynthesis" in window ? window.speechSynthesis : undefined,
        setSnap,
        (lang, speaker) => {
          const s = settingsRef.current;
          const voice = s.speakers[speaker];
          return { lang: lang === "zh" ? "zh-CN" : s.accent, voiceURI: voice.voice, rate: voice.rate, volume: voice.volume };
        },
      ),
  );
  const order = useMemo(() => (prefs.shuffle ? shuffled(words.length) : words.map((_, i) => i)), [prefs.shuffle, words]);
  useEffect(() => {
    const start = Number(new URLSearchParams(location.hash.split("?")[1] ?? "").get("word") ?? -1);
    player.setWords(words, order);
    if (start >= 0 && start < words.length) player.select(start);
  }, [player, words, order]);
  useEffect(() => {
    player.setOptions(prefs);
    try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch { /* storage full or disabled */ }
  }, [player, prefs]);
  useEffect(() => () => player.destroy(), [player]);

  const word = words[snap.word] ?? words[0];
  const steps = useMemo(() => (prefs.speakExample ? word.steps : word.steps.filter((s) => s.kind !== "example")), [word, prefs.speakExample]);
  const step = steps[Math.min(snap.step, steps.length - 1)];
  const scene = word.scenes.find((s) => s.id === step.scene) ?? word.scenes[0];
  const activeRelation = step.spans?.find(
    ({ start, end }) => snap.char >= start && snap.char < end,
  )?.relationId;
  const infoPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    const panel = infoPanel.current;
    if (!panel) return;
    const firstGroup = panel.querySelector(".v-relations");
    if (scene.template === "relations" && firstGroup) {
      panel.scrollTop += firstGroup.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
    } else if (step.kind === "word") {
      panel.scrollTop = 0;
    }
  }, [word.id, scene.template, step.kind]);
  useEffect(() => {
    const panel = infoPanel.current;
    const active = panel?.querySelector('.v-relations [aria-current="true"]');
    if (!active || !panel) return;
    const row = active.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    if (row.bottom > bounds.bottom) panel.scrollTop += row.bottom - bounds.bottom + 8;
    else if (row.top < bounds.top) panel.scrollTop += row.top - bounds.top - 8;
  }, [activeRelation]);
  const playing = snap.state === "playing" || snap.state === "recall";
  const masked = (hide: boolean) => hide && !snap.revealed;
  const set = (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }));

  // Keyboard: space play/pause, arrows switch words, Escape stops.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest("input,select,textarea,button")) return;
      if (event.code === "Space") { event.preventDefault(); player.toggle(); }
      else if (event.key === "ArrowRight") player.next();
      else if (event.key === "ArrowLeft") player.prev();
      else if (event.key === "Escape") player.stop();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [player]);
  useEffect(() => {
    document.getElementById("vword-" + word.id)?.scrollIntoView({ block: "nearest" });
  }, [word.id]);
  // Test hooks for real-browser checks (blank 3D scene detection, current state).
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__visual = { snapshot: () => player.snapshot, variance: () => stageVariance(document.querySelector(".visual-stage")), player };
  }, [player]);

  const position = order.indexOf(snap.word) + 1;
  const relations = word.scenes.find((s) => s.template === "relations");
  const subtitle = step.text;
  const spoken = snap.char < 0 ? 0 : Math.min(subtitle.length, snap.char === Number.MAX_SAFE_INTEGER ? subtitle.length : snap.char);
  return (
    <div className={"visual-app" + (masked(prefs.hideZh) ? " mask-zh" : "") + (masked(prefs.hideEn) ? " mask-en" : "")}>
      <div className="v-top">
        <div className="v-word">
          <h2 className="en">{word.word}</h2>
          <span className="v-pos">{word.partOfSpeech}</span>
          {word.sense.count > 1 && <span className="v-sense">义项 {word.sense.index + 1}/{word.sense.count}</span>}
        </div>
        <div className="v-ipa"><span>英 {word.ipa.uk}</span><span>美 {word.ipa.us}</span></div>
        <div className="v-progress" aria-label={`学习进度 ${position}/${words.length}`}>
          <span>{list.title} · {position}/{words.length}</span>
          <progress max={words.length} value={position} />
        </div>
      </div>

      <nav className={"v-list" + (listOpen ? " open" : "")} aria-label="当前 List 单词">
        <button className="v-list-toggle" onClick={() => setListOpen(!listOpen)} aria-expanded={listOpen}>单词列表 ({words.length})</button>
        <ol>
          {words.map((w, i) => (
            <li key={w.id} id={"vword-" + w.id}>
              <button className={i === snap.word ? "on" : ""} onClick={() => { player.select(i); setListOpen(false); }}>
                <span className="en">{w.word}</span>
                <small className="zh">{w.partOfSpeech} {w.meaning}</small>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="v-center">
        <Stage activeRelation={activeRelation} word={word} words={words} index={snap.word} scene={scene} beat={step.beat} playing={playing} auto={prefs.auto} view={prefs.view} onSelect={(i) => player.select(i)} />
        {(snap.state === "recall" || quiz) && (
          <div className="v-quiz-layer">
            <Quiz word={word} words={words} left={snap.state === "recall" ? snap.recallLeft : 0} total={prefs.recallMs} revealed={snap.state === "recall" && snap.revealed} onAnswer={() => snap.state === "recall" && player.reveal()} />
            {quiz && <button className="v-quiz-close" onClick={() => setQuiz(false)}>关闭测试</button>}
          </div>
        )}
        <ol className="v-steps" aria-label="讲解片段">
          {steps.map((s, i) => (
            <li key={s.id}>
              <button className={(i === snap.step ? "on" : "") + (i < snap.step ? " done" : "")} title={s.text} onClick={() => player.seekStep(i)}>{i + 1}</button>
            </li>
          ))}
        </ol>
      </div>

      <section ref={infoPanel} className="v-info" aria-label="词汇信息">
        <section>
          <h3>构词</h3>
          <div className="v-parts">
            {word.parts.map((p, i) => (
              <span key={i} className={"part-" + p.kind}><b className="en">{p.text}</b><small>{{ prefix: "前缀", root: "词根", suffix: "后缀", whole: "完整词形" }[p.kind] ?? p.kind}</small><em className="zh">{p.meaning}</em></span>
            ))}
          </div>
          {word.etymology && <p className="v-ety zh">词源 · {word.etymology}</p>}
        </section>
        <section>
          <h3>词性与释义</h3>
          <p><b>{word.partOfSpeech}</b> <span className="zh">{word.meaning}</span></p>
        </section>
        {word.derivatives.length > 0 && (
          <section>
            <h3>派生 / 词形</h3>
            <ul className="v-derive">{word.derivatives.map((d) => <li key={d.word}><b className="en">{d.word}</b> <span className="zh">{d.zh}</span></li>)}</ul>
          </section>
        )}
        <section>
          <h3>固定搭配</h3>
          <p><b className="en">{word.collocation.en}</b> <span className="zh">{word.collocation.zh}</span></p>
          <p className="en v-example">{word.example.en}</p>
          <p className="zh v-example">{word.example.zh}</p>
        </section>
        {relations?.groups.map(({ type, words }) => {
          if (type !== "synonym" && type !== "antonym") return null;
          return (
            <section key={type} className="v-relations">
              <h3>{type === "synonym" ? "同义词" : "反义词"}</h3>
              {words.map(({ w, zh }, i) => (
                <p key={w} aria-current={activeRelation === `${type}:${i}`}>
                  <b className="en">{w}</b>
                  <span className="zh">{zh}</span>
                </p>
              ))}
            </section>
          );
        })}
        <section>
          <h3>本词动画</h3>
          <p className="v-templates">{word.templates.map((t) => <span key={t}>{templateFor(t).zh}</span>)}</p>
        </section>
      </section>

      <div className="v-bottom">
        <div className="v-subtitle" aria-live="polite">
          <span className="v-speaker">{step.speaker === "1" ? "Speaker 1" : "Speaker 2"}</span>
          {step.spans?.length ? (
            <p data-testid="visual-subtitle">
              {step.spans.map(({ start, end, lang }, i, spans) => (
                <span key={start}>
                  <span className={lang + (snap.char >= start && snap.char < end ? " said" : "")}>
                    {subtitle.slice(start, end)}
                  </span>
                  {subtitle.slice(end, spans[i + 1]?.start)}
                </span>
              ))}
            </p>
          ) : (
            <p className={step.lang === "zh" ? "zh" : "en"} data-testid="visual-subtitle">
              <span className="said">{subtitle.slice(0, spoken)}</span>{subtitle.slice(spoken)}
            </p>
          )}
          {step.translation && <p className="v-translation zh">{step.translation}</p>}
          {step.kind === "word" && <p className="v-translation">{word.sourceIpa}</p>}
        </div>
        <div className="v-controls" role="toolbar" aria-label="播放控制">
          <button onClick={() => player.prev()} aria-label="上一词">⏮ 上一词</button>
          <button className="primary" onClick={() => player.toggle()} aria-label={playing ? "暂停" : snap.state === "paused" ? "继续" : "播放"}>
            {playing ? "⏸ 暂停" : snap.state === "paused" ? "▶ 继续" : "▶ 播放"}
          </button>
          <button onClick={() => player.stop()} aria-label="停止">⏹ 停止</button>
          <button onClick={() => player.next()} aria-label="下一词">下一词 ⏭</button>
          <button className="v-more" onClick={() => setMore(!more)} aria-expanded={more}>{more ? "收起设置" : "更多设置"}</button>
          <div className={"v-extra" + (more ? " open" : "")}>
          <label>循环
            <select value={prefs.loop} onChange={(e) => set({ loop: e.target.value as Prefs["loop"] })}>
              <option value="none">不循环</option>
              <option value="word">单词循环</option>
              <option value="list">列表循环</option>
            </select>
          </label>
          <label>倍速
            <select value={prefs.speed} onChange={(e) => set({ speed: Number(e.target.value) })}>
              {[0.6, 0.8, 1, 1.25, 1.5, 2].map((v) => <option key={v} value={v}>{v}×</option>)}
            </select>
          </label>
          <label><input type="checkbox" checked={prefs.shuffle} onChange={(e) => set({ shuffle: e.target.checked })} />随机</label>
          <label><input type="checkbox" checked={prefs.hideZh} onChange={(e) => set({ hideZh: e.target.checked })} />隐藏中文</label>
          <label><input type="checkbox" checked={prefs.hideEn} onChange={(e) => set({ hideEn: e.target.checked })} />隐藏拼写</label>
          <label><input type="checkbox" checked={prefs.recall} onChange={(e) => set({ recall: e.target.checked })} />主动回忆</label>
          <label><input type="checkbox" checked={prefs.autoReveal} onChange={(e) => set({ autoReveal: e.target.checked })} />自动显示答案</label>
          <label><input type="checkbox" checked={prefs.speakExample} onChange={(e) => set({ speakExample: e.target.checked })} />朗读例句</label>
          <button onClick={() => player.reveal()} disabled={snap.revealed}>显示答案</button>
          <button onClick={() => set({ auto: !prefs.auto })} aria-pressed={!prefs.auto}>{prefs.auto ? "自动讲解" : "手动探索"}</button>
          <button onClick={() => set({ view: prefs.view === "palace" ? "narration" : "palace" })} aria-pressed={prefs.view === "palace"}>{prefs.view === "palace" ? "返回讲解场景" : "记忆宫殿"}</button>
          <button onClick={() => { player.pause(); setQuiz(true); }}>测试本词</button>
          </div>
          <span className="v-state" role="status">{{ idle: "未播放", playing: "播放中", paused: "已暂停", recall: "回忆中…", completed: "已播完" }[snap.state]}</span>
        </div>
      </div>
    </div>
  );
}
