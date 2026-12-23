import { useEffect, useMemo, useState } from "react";
import type { Word } from "../types";
import { audioItem, matchesTargetWord } from "../learning/data";
import { PlayerPanel, useLearningPlayer } from "../learning/Player";
import { Practice } from "../learning/Practice";
import { Highlight } from "../learning/components";
import { useLearningProgress } from "../learning/progress";
import { loadMeetings } from "./data";
import type { ITMeetingTask } from "./types";
import "./it.css";

const TASK_TYPES: [string, string][] = [
  ["all", "全部 10 类会议场景"],
  ["yesterday_report", "汇报昨日完成的工作"],
  ["today_plan", "介绍今天的计划"],
  ["report_blocker", "报告 blocker"],
  ["clarify_requirements", "请求澄清需求"],
  ["polite_disagreement", "提出不同意见"],
  ["technical_risk", "讨论技术风险"],
  ["network_incident", "解释网络故障"],
  ["cross_team_coordination", "协调其他团队"],
  ["change_request", "讨论变更请求"],
  ["meeting_summary", "总结会议及 action items"],
];

export function MeetingTrainer({ allWords }: { allWords: Word[] }) {
  const { settings, data: progress, grade, markMeetingDone } = useLearningProgress();
  const [tasks, setTasks] = useState<ITMeetingTask[]>([]);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showEn, setShowEn] = useState(true);
  const [showZh, setShowZh] = useState(true);
  const [hideRef, setHideRef] = useState(true);
  const [userResponse, setUserResponse] = useState("");
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    loadMeetings()
      .then((list) => alive && setTasks(list))
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(
    () => tasks.filter((t) => typeFilter === "all" || t.taskType === typeFilter),
    [tasks, typeFilter],
  );
  const current = filtered[Math.min(selectedIdx, Math.max(0, filtered.length - 1))];
  const wordMap = useMemo(() => new Map(allWords.map((w) => [w.id, w])), [allWords]);

  const queue = useMemo(() => {
    if (!current) return [];
    return [
      audioItem(`${current.id}-prompt`, current.partnerPromptEn, settings.accent, "dialogue", settings, current.targetWordIds[0], "1"),
      audioItem(`${current.id}-prompt-zh`, current.partnerPromptZh, "zh-CN", "dialogueZh", settings, current.targetWordIds[0], "1"),
      audioItem(`${current.id}-ref`, current.referenceResponseEn, settings.accent, "answer", settings, current.targetWordIds[0], "2"),
      audioItem(`${current.id}-ref-zh`, current.referenceResponseZh, "zh-CN", "translation", settings, current.targetWordIds[0], "2"),
    ];
  }, [current, settings]);

  const control = useLearningPlayer(queue, "it:meeting");

  const targetWords = useMemo(
    () => (current ? current.targetWordIds.map((id) => wordMap.get(id)).filter((w): w is Word => Boolean(w)) : []),
    [current, wordMap],
  );

  const usedWords = useMemo(
    () => targetWords.filter((w) => userResponse.trim() && matchesTargetWord(w.word, userResponse)),
    [targetWords, userResponse],
  );

  if (error) return <p role="alert">{error}</p>;
  if (!tasks.length) return <p role="status">正在加载 50 项 IT 会议实战任务…</p>;

  const doneSet = new Set(progress.meetingDone ?? []);

  return (
    <div className="it-module">
      <section className="it-banner">
        <div>
          <strong>IT 英语会议专项训练（角色扮演 + 词汇使用检测）</strong>
          <p>
            涵盖 10 类真实 IT 职场会议任务 · 共 {tasks.length} 项 · 已完成 {doneSet.size} / {tasks.length} 项
          </p>
        </div>
        <div className="it-controls-inline">
          <label>
            会议场景分类
            <select
              value={typeFilter}
              onChange={(e) => {
                control.stop();
                setTypeFilter(e.target.value);
                setSelectedIdx(0);
              }}
            >
              {TASK_TYPES.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="learn-checks">
            <label>
              <input type="checkbox" checked={showEn} onChange={(e) => setShowEn(e.target.checked)} />
              英文字幕
            </label>
            <label>
              <input type="checkbox" checked={showZh} onChange={(e) => setShowZh(e.target.checked)} />
              中文字幕
            </label>
          </div>
        </div>
      </section>

      {current && (
        <div className="it-split">
          <aside className="it-sidebar" aria-label="会议任务列表">
            <h3>任务目录（{filtered.length} 项）</h3>
            <ol>
              {filtered.map((t, idx) => (
                <li key={t.id}>
                  <button
                    className={(idx === selectedIdx ? "active " : "") + (doneSet.has(t.id) ? "done" : "")}
                    onClick={() => {
                      control.stop();
                      setSelectedIdx(idx);
                      setUserResponse("");
                    }}
                  >
                    <small>
                      {t.id.toUpperCase()} · {t.taskTypeZh} {doneSet.has(t.id) ? "✓" : ""}
                    </small>
                    <span>{t.titleZh}</span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>

          <section className="learning-card it-detail">
            <div className="it-meta-row">
              <span className="it-pill">{current.taskTypeZh}</span>
              <span className="it-pill secondary">你的角色：{current.yourRole}</span>
              <span className="it-pill muted">对方角色：{current.partnerRole}</span>
            </div>

            <h2>{current.titleEn}</h2>
            <p className="it-context">{current.context}</p>

            <div className="it-partner-bubble">
              <small>对方发言 · {current.partnerRole}</small>
              {showEn && <p className="it-question-en">{current.partnerPromptEn}</p>}
              {showZh && <p className="it-question-zh">{current.partnerPromptZh}</p>}
              <button onClick={() => control.play(0)}>▶ 朗读对方发言</button>
            </div>

            <div className="it-target-box">
              <h4>
                目标词汇使用检查（已命中 {usedWords.length} / {targetWords.length}，支持词形变化与短语变形识别）
              </h4>
              <div className="it-chip-list">
                {targetWords.map((w) => {
                  const hit = usedWords.some((u) => u.id === w.id);
                  return (
                    <span key={w.id} className={"it-chip" + (hit ? " hit" : "")}>
                      {hit ? "✓ " : ""}
                      {w.word}（{w.meaning}）
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="it-practice-area">
              <label>
                轮到你发言（输入或口述转写你的英文回应，实时检查目标词汇使用情况）
                <textarea
                  rows={4}
                  value={userResponse}
                  placeholder="尝试用清晰、礼貌、结构化的 IT 职场英语回复对方..."
                  onChange={(e) => setUserResponse(e.target.value)}
                />
              </label>
            </div>

            <div className="it-checklist">
              <h4>自查要点 Checklist</h4>
              {current.checklist.map((item, idx) => {
                const key = `${current.id}-${idx}`;
                return (
                  <label key={key} className="inline-check">
                    <input
                      type="checkbox"
                      checked={!!checkedSteps[key]}
                      onChange={(e) => setCheckedSteps({ ...checkedSteps, [key]: e.target.checked })}
                    />
                    {item}
                  </label>
                );
              })}
            </div>

            <div className="learn-actions">
              <button onClick={() => setHideRef(!hideRef)}>
                {hideRef ? "显示参考发言与对比" : "隐藏参考发言"}
              </button>
              <button onClick={() => control.play(2)}>▶ 朗读参考发言</button>
              <button
                onClick={() => {
                  markMeetingDone(current.id);
                  for (const id of current.targetWordIds) grade(id, "meeting", 1);
                }}
              >
                {doneSet.has(current.id) ? "✓ 已完成本任务" : "标记本会议任务完成"}
              </button>
            </div>

            {!hideRef && (
              <div className="it-answer-panel">
                <h4>参考发言（{current.yourRole}）</h4>
                {showEn && (
                  <p className="it-ref-en">
                    <Highlight
                      text={current.referenceResponseEn}
                      words={allWords}
                      ids={current.targetWordIds}
                    />
                  </p>
                )}
                {showZh && <p className="it-ref-zh">{current.referenceResponseZh}</p>}
                <h4>高频会议表达</h4>
                <ul>
                  {current.keyExpressions.map((expr, i) => (
                    <li key={i}>
                      <strong>{expr.en}</strong> — {expr.zh}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Practice
              contextId={current.id}
              wordId={current.targetWordIds[0]}
              reference={current.referenceResponseEn}
              level="meeting"
              accent={settings.accent}
              onModel={() => control.play(2)}
            />

            <div className="learn-actions">
              <button disabled={selectedIdx <= 0} onClick={() => setSelectedIdx((n) => Math.max(0, n - 1))}>
                上一任务
              </button>
              <span>
                {selectedIdx + 1} / {filtered.length}
              </span>
              <button
                disabled={selectedIdx >= filtered.length - 1}
                onClick={() => setSelectedIdx((n) => Math.min(filtered.length - 1, n + 1))}
              >
                下一任务
              </button>
            </div>
          </section>
        </div>
      )}

      <PlayerPanel control={control} types={["dialogue", "dialogueZh", "answer", "translation"]} />
    </div>
  );
}
