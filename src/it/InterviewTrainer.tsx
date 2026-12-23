import { useEffect, useMemo, useState } from "react";
import type { Word } from "../types";
import { audioItem, matchesTargetWord } from "../learning/data";
import { PlayerPanel, useLearningPlayer } from "../learning/Player";
import { Practice } from "../learning/Practice";
import { Highlight } from "../learning/components";
import { useLearningProgress } from "../learning/progress";
import { loadInterviews } from "./data";
import type { ITInterviewQuestion } from "./types";
import "./it.css";

const ROLES = [
  "全部岗位",
  "Senior Software Engineer",
  "Cloud Infrastructure Engineer",
  "Senior DevOps Engineer",
  "Site Reliability Engineer",
  "Cloud Architect",
  "Technical Lead",
] as const;

export function InterviewTrainer({ allWords }: { allWords: Word[] }) {
  const { settings, data: progress, grade, markInterviewDone } = useLearningProgress();
  const [items, setItems] = useState<ITInterviewQuestion[]>([]);
  const [error, setError] = useState("");
  const [role, setRole] = useState<string>("全部岗位");
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [hideAnswer, setHideAnswer] = useState(true);
  const [answerStyle, setAnswerStyle] = useState<"short" | "detailed">("detailed");
  const [showZh, setShowZh] = useState(true);
  const [userDraft, setUserDraft] = useState("");

  useEffect(() => {
    let alive = true;
    loadInterviews()
      .then((list) => alive && setItems(list))
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (item) =>
        (role === "全部岗位" || item.role === role) &&
        (!q ||
          item.questionEn.toLowerCase().includes(q) ||
          item.questionZh.toLowerCase().includes(q) ||
          item.topic.toLowerCase().includes(q)),
    );
  }, [items, role, query]);

  const current = filtered[Math.min(selectedIdx, Math.max(0, filtered.length - 1))];
  const wordMap = useMemo(() => new Map(allWords.map((w) => [w.id, w])), [allWords]);

  const queue = useMemo(() => {
    if (!current) return [];
    const ansText = answerStyle === "short" ? current.shortAnswerEn : current.detailedAnswerEn;
    return [
      audioItem(`${current.id}-q`, current.questionEn, settings.accent, "question", settings, current.targetWordIds[0], "1"),
      audioItem(`${current.id}-a`, ansText, settings.accent, "answer", settings, current.targetWordIds[0], "2"),
      audioItem(`${current.id}-zh`, current.answerZh, "zh-CN", "translation", settings, current.targetWordIds[0], "2"),
    ];
  }, [current, answerStyle, settings]);

  const control = useLearningPlayer(queue, "it:interview");

  const targetWords = useMemo(
    () => (current ? current.targetWordIds.map((id) => wordMap.get(id)).filter((w): w is Word => Boolean(w)) : []),
    [current, wordMap],
  );

  const usedTargetWords = useMemo(
    () => targetWords.filter((w) => userDraft.trim() && matchesTargetWord(w.word, userDraft)),
    [targetWords, userDraft],
  );

  if (error) return <p role="alert">{error}</p>;
  if (!items.length) return <p role="status">正在加载 54 道 IT 技术面试题库…</p>;

  const doneSet = new Set(progress.interviewDone ?? []);

  return (
    <div className="it-module">
      <section className="it-banner">
        <div>
          <strong>IT 英语技术面试专项训练</strong>
          <p>
            覆盖 6 大资深工程师岗位 · 共 {items.length} 道真实高频英文面试题 · 已练习 {doneSet.size} / {items.length} 题
          </p>
        </div>
        <div className="it-controls-inline">
          <label>
            目标岗位
            <select
              value={role}
              onChange={(e) => {
                control.stop();
                setRole(e.target.value);
                setSelectedIdx(0);
              }}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label>
            搜索题目
            <input
              type="search"
              placeholder="如 Terraform, failover, STAR..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIdx(0);
              }}
            />
          </label>
        </div>
      </section>

      {!current ? (
        <p className="missing-content">当前筛选条件下没有匹配的面试题，请清空关键词重试。</p>
      ) : (
        <div className="it-split">
          <aside className="it-sidebar" aria-label="面试题列表">
            <h3>
              题目目录（{filtered.length} 题）
            </h3>
            <ol>
              {filtered.map((q, idx) => (
                <li key={q.id}>
                  <button
                    className={(idx === selectedIdx ? "active " : "") + (doneSet.has(q.id) ? "done" : "")}
                    onClick={() => {
                      control.stop();
                      setSelectedIdx(idx);
                      setUserDraft("");
                    }}
                  >
                    <small>
                      {q.id.toUpperCase()} · {q.role} · {q.topic} {doneSet.has(q.id) ? "✓" : ""}
                    </small>
                    <span>{q.questionZh}</span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>

          <section className="learning-card it-detail">
            <div className="it-meta-row">
              <span className="it-pill">{current.role}</span>
              <span className="it-pill secondary">{current.topic}</span>
              <span className="it-pill muted">{current.id.toUpperCase()}</span>
            </div>

            <h2 className="it-question-en">{current.questionEn}</h2>
            {showZh && <p className="it-question-zh">{current.questionZh}</p>}

            <div className="learn-actions">
              <button onClick={() => control.play(0)}>▶ 朗读面试官提问</button>
              <button onClick={() => setHideAnswer(!hideAnswer)}>
                {hideAnswer ? "显示英文参考答案" : "隐藏参考答案（主动回忆）"}
              </button>
              <button onClick={() => setShowZh(!showZh)}>
                {showZh ? "隐藏中文辅助" : "显示中文辅助"}
              </button>
              <button
                onClick={() => {
                  markInterviewDone(current.id);
                  for (const id of current.targetWordIds) grade(id, "interview", 1);
                }}
              >
                {doneSet.has(current.id) ? "✓ 已记录完成" : "标记本题已掌握"}
              </button>
            </div>

            <div className="it-target-box">
              <h4>本题目核心目标词汇（{usedTargetWords.length}/{targetWords.length} 已在下方草稿命中）</h4>
              <div className="it-chip-list">
                {targetWords.map((w) => {
                  const hit = usedTargetWords.some((u) => u.id === w.id);
                  return (
                    <span key={w.id} className={"it-chip" + (hit ? " hit" : "")} title={`${w.ipa.us} ${w.meaning}`}>
                      {hit ? "✓ " : ""}
                      {w.word} · {w.meaning}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="it-practice-area">
              <label>
                我的英文面试演练草稿（输入或语音转写后自动检测目标词汇覆盖）
                <textarea
                  rows={4}
                  value={userDraft}
                  placeholder="在这里组织你的英文回答要点（不要求逐字背诵参考答案，自然用上目标表达即可）..."
                  onChange={(e) => setUserDraft(e.target.value)}
                />
              </label>
            </div>

            {!hideAnswer && (
              <div className="it-answer-panel">
                <div className="it-tab-bar">
                  <button
                    className={answerStyle === "short" ? "selected" : ""}
                    onClick={() => setAnswerStyle("short")}
                  >
                    简短版英文参考（30秒）
                  </button>
                  <button
                    className={answerStyle === "detailed" ? "selected" : ""}
                    onClick={() => setAnswerStyle("detailed")}
                  >
                    详细版英文参考（60-90秒）
                  </button>
                  <button onClick={() => control.play(1)}>▶ 朗读参考答案</button>
                </div>

                <p className="it-ref-en">
                  <Highlight
                    text={answerStyle === "short" ? current.shortAnswerEn : current.detailedAnswerEn}
                    words={allWords}
                    ids={current.targetWordIds}
                  />
                </p>
                {showZh && <p className="it-ref-zh">{current.answerZh}</p>}
                <p className="it-custom-note">💡 个人经历替换提示：{current.customizableNote}</p>

                <div className="it-subgrid">
                  <div>
                    <h4>核心固定搭配</h4>
                    <ul>
                      {current.coreCollocations.map((c, i) => (
                        <li key={i}>
                          <strong>{c.en}</strong> — {c.zh}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4>面试官常见追问（Follow-ups）</h4>
                    <ul>
                      {current.followUps.map((f, i) => (
                        <li key={i}>
                          <strong>{f.en}</strong>
                          <br />
                          <small>{f.zh}</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="it-subgrid">
                  <div>
                    <h4>回答技巧</h4>
                    <ul>
                      {current.tips.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4>常见表达雷区</h4>
                    <ul>
                      {current.commonMistakes.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            <Practice
              contextId={current.id}
              wordId={current.targetWordIds[0]}
              reference={answerStyle === "short" ? current.shortAnswerEn : current.detailedAnswerEn}
              level="interview"
              accent={settings.accent}
              onModel={() => control.play(1)}
            />

            <div className="learn-actions">
              <button disabled={selectedIdx <= 0} onClick={() => setSelectedIdx((n) => Math.max(0, n - 1))}>
                上一题
              </button>
              <span>
                {selectedIdx + 1} / {filtered.length}
              </span>
              <button
                disabled={selectedIdx >= filtered.length - 1}
                onClick={() => setSelectedIdx((n) => Math.min(filtered.length - 1, n + 1))}
              >
                下一题
              </button>
            </div>
          </section>
        </div>
      )}

      <PlayerPanel control={control} types={["question", "answer", "translation"]} />
    </div>
  );
}
