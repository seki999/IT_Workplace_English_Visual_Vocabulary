import { useEffect, useState } from "react";
import { asset, type Word } from "../types";
import { imageBlob } from "../drafts";
import { useLearningProgress } from "./progress";
import type { LearningMode } from "./types";
import { wordPattern } from "./data";

export function LearnImage({ src, alt }: { src?: string; alt: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let objectUrl = "";
    setFailed(false);
    setUrl(src ? asset(src) : "");
    if (src)
      void imageBlob(src)
        .then((blob) => {
          if (!alive || !blob) return;
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        })
        .catch(() => {});
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);
  if (!src || failed)
    return (
      <div className="learning-image-fallback">
        {src ? "图片暂时无法加载" : "配图待生成（21:9 · 已登记任务清单，可使用 3D 动态可视化）"}
      </div>
    );
  return (
    <img
      className="learning-image"
      src={url || asset(src)}
      loading="lazy"
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}

export function Highlight({
  text,
  words,
  ids,
}: {
  text: string;
  words: Word[];
  ids?: string[];
}) {
  const targets = words.filter((w) => !ids || ids.includes(w.id));
  if (!targets.length) return <>{text}</>;

  // Build combined regex across all targeted words using our inflection-aware wordPattern
  const combinedSource = targets
    .map((w) => wordPattern(w.word).source)
    .join("|");
  const splitRegex = new RegExp(`(${combinedSource})`, "gi");
  const parts = text.split(splitRegex);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 ? (
          <mark
            key={index}
            title={targets
              .filter((w) => wordPattern(w.word).test(part))
              .map((w) => w.word + " · " + w.meaning)
              .join(" / ")}
          >
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

export function WordHeading({
  word,
  activeType,
  idPrefix = word.id,
}: {
  word: Word;
  activeType?: string;
  idPrefix?: string;
}) {
  const active = (type: string) => (activeType === type ? "reading" : "");
  return (
    <header className="learn-word-heading">
      <h2 id={`learning-${idPrefix}-word`} className={active("word")}>
        {word.word}
      </h2>
      <p>
        <span id={`learning-${idPrefix}-ipaUK`} className={active("ipaUK")}>
          UK {word.ipa.uk}
        </span>{" "}
        ·{" "}
        <span id={`learning-${idPrefix}-ipaUS`} className={active("ipaUS")}>
          US {word.ipa.us}
        </span>
      </p>
      <p>
        <span id={`learning-${idPrefix}-meaning`} className={active("meaning")}>
          {word.meaning}
        </span>{" "}
        <span
          id={`learning-${idPrefix}-partOfSpeech`}
          className={active("partOfSpeech")}
        >
          {word.partOfSpeech}
        </span>
      </p>
    </header>
  );
}

export function WordActions({
  word,
  mode,
}: {
  word: Word;
  mode: LearningMode;
}) {
  const { data, grade, favorite, setSelfStatus } = useLearningProgress();
  const record = data.words[word.id];
  const status = record?.selfStatus ?? "unclassified";
  return (
    <div className="learn-actions">
      <button
        aria-pressed={record?.favorite ?? false}
        onClick={() => favorite(word.id)}
      >
        {record?.favorite ? "★ 已收藏" : "☆ 收藏"}
      </button>
      <button onClick={() => grade(word.id, mode, 1)}>我已掌握</button>
      <button onClick={() => grade(word.id, mode, 0.4)}>还需复习</button>
      <label className="status-inline-select">
        自评分类
        <select
          value={status}
          onChange={(e) => setSelfStatus(word.id, e.target.value as typeof status)}
        >
          <option value="unclassified">未分类</option>
          <option value="active">能主动使用</option>
          <option value="passive">认识但不会用</option>
          <option value="unknown">还不会</option>
        </select>
      </label>
      {record?.mastery[mode] !== undefined && (
        <small>
          本模式 {Math.round((record.mastery[mode] ?? 0) * 100)}% · 下次复习{" "}
          {new Date(record.due).toLocaleDateString()}
        </small>
      )}
    </div>
  );
}
