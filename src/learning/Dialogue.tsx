import { useEffect, useMemo, useState } from "react";
import type { Word } from "../types";
import type { Dialogue } from "./types";
import { useLearningProgress } from "./progress";
import { bilingualQueue } from "./data";
import { PlayerPanel, useLearningPlayer } from "./Player";
import { Highlight } from "./components";
import { Practice } from "./Practice";
import { loadAllDialogues } from "../it/data";

export function DialogueLearning({
  allWords,
  listId,
}: {
  allWords: Word[];
  listId: string;
}) {
  const { settings, position } = useLearningProgress();
  const [episodes, setEpisodes] = useState<(Dialogue & { episode: number; listId: string })[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(0);
  const [english, setEnglish] = useState(true);
  const [chinese, setChinese] = useState(true);
  const [role, setRole] = useState<"" | "1" | "2">("");

  useEffect(() => {
    let alive = true;
    loadAllDialogues()
      .then((eps) => {
        if (!alive) return;
        setEpisodes(eps);
        const firstForList = eps.findIndex((e) => e.listId === listId);
        if (firstForList >= 0) setSelected(firstForList);
      })
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, [listId]);

  const dialogue = episodes[selected];
  const queue = useMemo(
    () =>
      bilingualQueue(
        dialogue?.lines ?? [],
        settings,
        "dialogue",
        role || undefined,
      ),
    [dialogue, settings, role],
  );
  const control = useLearningPlayer(queue, `${listId}:drama-${dialogue?.id ?? "ep01"}`);

  if (error) return <p role="alert">{error}</p>;
  if (!dialogue) return <p role="status">正在加载 10 集跨云 IT 连续剧情…</p>;

  const totalLines = episodes.reduce((s, e) => s + e.lines.length, 0);

  return (
    <>
      <section className="it-banner">
        <div>
          <strong>CloudPulse Global · PulseWatch 跨云监控平台 10 集连续双角色剧情</strong>
          <p>
            共 {episodes.length} 集 · {totalLines} 行中英双语真实对话 · 覆盖全部 135 个核心词汇 · 支持任意角色扮演与隐藏英/中主动回忆
          </p>
        </div>
      </section>

      <div className="learn-grid three">
        <label>
          选择剧集（Episode 01–10）
          <select
            value={selected}
            onChange={(e) => {
              control.stop();
              setSelected(+e.target.value);
              position(listId + ":dialogue", 0);
            }}
          >
            {episodes.map((row, index) => (
              <option value={index} key={row.id}>
                {row.title}（{row.lines.length} 句）
              </option>
            ))}
          </select>
        </label>
        <label>
          角色扮演模式
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
          >
            <option value="">自动双角色连续朗读</option>
            {dialogue.characters.map((character) => (
              <option value={character.speaker} key={character.speaker}>
                我扮演 {character.name}（Speaker {character.speaker}）
              </option>
            ))}
          </select>
        </label>
        <div className="learn-checks">
          <label>
            <input
              type="checkbox"
              checked={english}
              onChange={(e) => setEnglish(e.target.checked)}
            />
            显示英文字幕
          </label>
          <label>
            <input
              type="checkbox"
              checked={chinese}
              onChange={(e) => setChinese(e.target.checked)}
            />
            显示中文字幕
          </label>
        </div>
      </div>

      <p>{dialogue.setting}</p>
      <p>
        {dialogue.characters
          .map(
            (character) =>
              `Speaker ${character.speaker} · ${character.name}（${character.role}）`,
          )
          .join(" / ")}
      </p>

      <div
        className="learning-study dialogue-lines"
        hidden={settings.hiddenText}
      >
        {dialogue.lines.map((line) => (
          <section
            className={`dialogue-bubble speaker-${line.speaker} ${control.active?.id.startsWith(line.id + "-") ? "reading" : ""}`}
            key={line.id}
          >
            <small>
              Speaker {line.speaker} ·{" "}
              {dialogue.characters.find((c) => c.speaker === line.speaker)?.name}
            </small>
            {english ? (
              <p id={`learning-${line.id}-en`}>
                <Highlight
                  text={line.en}
                  words={allWords}
                  ids={line.wordIds}
                />
              </p>
            ) : (
              <p className="masked-hint">（英文字幕已隐藏 · 听音或看中文主动回忆）</p>
            )}
            {chinese && <p id={`learning-${line.id}-zh`}>{line.zh}</p>}
            <button
              onClick={() =>
                control.play(
                  Math.max(
                    0,
                    control.queue.findIndex(
                      (item) => item.id === line.id + "-en",
                    ),
                  ),
                )
              }
            >
              ▶ 从此句播放
            </button>
          </section>
        ))}
      </div>

      {control.turn && (
        <section className="learning-card role-turn">
          <h2>轮到你开口 · Speaker {control.turn.item.speaker}</h2>
          <p>{english ? control.turn.item.displayText : "请根据上下文英文作答（可勾选显示英文字幕查看提示）"}</p>
          <Practice
            key={control.turn.item.id}
            wordId={control.turn.item.wordId}
            contextId={control.turn.item.id}
            reference={control.turn.item.speechText}
            level="role-play"
            accent={settings.accent}
            onModel={() => {
              control.playCustom([{ ...control.turn!.item, practice: false }], {
                ...settings,
                loop: "none",
              });
            }}
            onResult={() => control.finishTurn()}
          />
          <button onClick={control.finishTurn}>手动完成此句，继续剧情</button>
        </section>
      )}

      <PlayerPanel control={control} types={["dialogue", "dialogueZh"]} />
    </>
  );
}
