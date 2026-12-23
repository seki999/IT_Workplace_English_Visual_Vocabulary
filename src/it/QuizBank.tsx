import { useEffect, useMemo, useState } from "react";
import type { Word } from "../types";
import { audioItem, matchesTargetWord } from "../learning/data";
import { PlayerPanel, useLearningPlayer } from "../learning/Player";
import { useLearningProgress } from "../learning/progress";
import { loadQuizzes } from "./data";
import type { ITQuizQuestion } from "./types";
import "./it.css";

const QUIZ_TYPES: [string, string][] = [
  ["all", "全部 10 种题型"],
  ["context_fill", "语境填空"],
  ["en_to_zh", "英文选中文释义"],
  ["zh_to_en", "中文选英文词组"],
  ["collocation_fill", "固定搭配填空"],
  ["term_distinction", "技术术语辨析"],
  ["sentence_translation", "英文句子翻译"],
  ["listening_comprehension", "听力理解"],
  ["meeting_comprehension", "工作会议理解"],
  ["interview_response", "技术面试回答（开放）"],
  ["incident_explanation", "故障处理说明（开放）"],
];

export function QuizBank({ listId, allWords }: { listId: string; allWords: Word[] }) {
  const { settings, grade, addExam } = useLearningProgress();
  const [quizzes, setQuizzes] = useState<ITQuizQuestion[]>([]);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<"list" | "all">("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [openTexts, setOpenTexts] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(0);
  const [examSummary, setExamSummary] = useState<string>("");
  const pageSize = 10;

  useEffect(() => {
    let alive = true;
    loadQuizzes()
      .then((items) => alive && setQuizzes(items))
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, []);

  const wordMap = useMemo(() => new Map(allWords.map((w) => [w.id, w])), [allWords]);

  const filtered = useMemo(
    () =>
      quizzes.filter(
        (q) =>
          (scope === "all" || q.listId === listId) &&
          (typeFilter === "all" || q.type === typeFilter),
      ),
    [quizzes, scope, listId, typeFilter],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);

  const queue = useMemo(
    () =>
      visible.flatMap((q) => [
        ...q.transcript.map((line, i) =>
          audioItem(`${q.id}-tr-${i}`, line.en, settings.accent, "transcript", settings, q.testedWordIds[0], line.speaker),
        ),
        audioItem(`${q.id}-q`, q.promptEn, settings.accent, "question", settings, q.testedWordIds[0], "1"),
      ]),
    [visible, settings],
  );
  const control = useLearningPlayer(queue, "it:quiz");

  function submitCurrentPage() {
    const choiceQs = visible.filter((q) => q.mode === "choice");
    if (!choiceQs.length) {
      setExamSummary("当前页为开放口语/写作题，请结合评价标准自评。");
      return;
    }
    const wrong = choiceQs.filter((q) => answers[q.id] !== q.answer);
    const correct = choiceQs.length - wrong.length;
    const revPatch: Record<string, boolean> = {};
    for (const q of choiceQs) {
      revPatch[q.id] = true;
      const ok = answers[q.id] === q.answer ? 1 : 0;
      for (const wid of q.testedWordIds) grade(wid, "quiz", ok);
    }
    setRevealed((prev) => ({ ...prev, ...revPatch }));
    addExam({
      id: crypto.randomUUID(),
      listId: scope === "all" ? "all" : listId,
      at: Date.now(),
      duration: 0,
      questionIds: choiceQs.map((q) => q.id),
      answers: Object.fromEntries(choiceQs.map((q) => [q.id, answers[q.id] ?? -1])),
      correct,
      total: choiceQs.length,
      wrongWordIds: [...new Set(wrong.flatMap((q) => q.testedWordIds))],
      wrongQuestionIds: wrong.map((q) => q.id),
    });
    setExamSummary(`本页选择题得分：${correct} / ${choiceQs.length}（${Math.round((correct / choiceQs.length) * 100)}%），成绩已计入间隔复习系统。`);
  }

  if (error) return <p role="alert">{error}</p>;
  if (!quizzes.length) return <p role="status">正在加载 350 道专项测试题库…</p>;

  return (
    <div className="it-module">
      <section className="it-banner">
        <div>
          <strong>IT 职场英语专项测试题库（共 {quizzes.length} 题 · 100% 覆盖 135 核心词）</strong>
          <p>支持 10 大题型：选择题唯一正确答案与详解，开放式面试/故障题提供评价标准且不要求逐字复述。</p>
        </div>
        <div className="it-controls-inline">
          <label>
            题库范围
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as "list" | "all");
                setPage(0);
              }}
            >
              <option value="all">全部 135 词（{quizzes.length} 题）</option>
              <option value="list">仅当前 {listId}</option>
            </select>
          </label>
          <label>
            题型筛选
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(0);
              }}
            >
              {QUIZ_TYPES.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <div className="learn-actions">
        <button className="primary" onClick={submitCurrentPage}>
          批改本页选择题并记录成绩
        </button>
        <button disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
          上一页
        </button>
        <span>
          第 {page + 1} / {pageCount} 页（共 {filtered.length} 题）
        </span>
        <button disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>
          下一页
        </button>
      </div>
      {examSummary && <p role="status" className="it-status-banner">{examSummary}</p>}

      <div className="it-quiz-list">
        {visible.map((q) => {
          const testedWords = q.testedWordIds
            .map((id) => wordMap.get(id))
            .filter((w): w is Word => Boolean(w));
          const openDraft = openTexts[q.id] ?? "";
          const openHits = testedWords.filter((w) => openDraft.trim() && matchesTargetWord(w.word, openDraft));
          return (
            <article key={q.id} className="learning-card it-quiz-card">
              <div className="it-meta-row">
                <span className="it-pill">{q.typeZh}</span>
                <span className="it-pill secondary">{q.difficulty}</span>
                <span className="it-pill muted">{q.id.toUpperCase()}</span>
              </div>

              {q.passage && <p className="it-context">{q.passage}</p>}

              {q.transcript.length > 0 && (
                <div className="it-partner-bubble">
                  <button
                    onClick={() => {
                      const idx = control.queue.findIndex((i) => i.id.startsWith(`${q.id}-tr-`));
                      if (idx >= 0) control.play(idx);
                    }}
                  >
                    ▶ 播放本题听力音频
                  </button>
                  <details>
                    <summary>查看听力原文</summary>
                    {q.transcript.map((line, i) => (
                      <p key={i}>
                        <strong>Speaker {line.speaker}:</strong> {line.en}
                      </p>
                    ))}
                  </details>
                </div>
              )}

              <h3 className="it-quiz-prompt">{q.promptEn}</h3>
              <p className="it-question-zh">{q.promptZh}</p>

              {q.mode === "choice" ? (
                <div className="it-options">
                  {q.options.map((opt, idx) => (
                    <label key={idx} className="quiz-option">
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === idx}
                        onChange={() => setAnswers({ ...answers, [q.id]: idx })}
                      />
                      {String.fromCharCode(65 + idx)}. {opt}
                    </label>
                  ))}
                </div>
              ) : (
                <div className="it-practice-area">
                  <div className="it-chip-list">
                    {testedWords.map((w) => {
                      const hit = openHits.some((h) => h.id === w.id);
                      return (
                        <span key={w.id} className={"it-chip" + (hit ? " hit" : "")}>
                          {hit ? "✓ " : ""}
                          {w.word}
                        </span>
                      );
                    })}
                  </div>
                  <textarea
                    rows={3}
                    value={openDraft}
                    placeholder="用你自己的真实 IT 表达组织英文回答（系统仅检查目标词覆盖，不要求逐字照抄参考答案）..."
                    onChange={(e) => setOpenTexts({ ...openTexts, [q.id]: e.target.value })}
                  />
                </div>
              )}

              <div className="learn-actions">
                <button onClick={() => setRevealed({ ...revealed, [q.id]: !revealed[q.id] })}>
                  {revealed[q.id] ? "隐藏解析" : "查看答案与解析"}
                </button>
                {q.mode === "open" && (
                  <button
                    onClick={() => {
                      for (const wid of q.testedWordIds) grade(wid, "quiz", 1);
                      setRevealed({ ...revealed, [q.id]: true });
                    }}
                  >
                    完成开放题自评
                  </button>
                )}
              </div>

              {revealed[q.id] && (
                <div className="answer-explanation">
                  {q.mode === "choice" ? (
                    <>
                      <strong>
                        正确答案：{String.fromCharCode(65 + q.answer)}. {q.options[q.answer]}
                        {answers[q.id] !== undefined &&
                          (answers[q.id] === q.answer ? " · ✓ 回答正确" : " · ✗ 还需复习")}
                      </strong>
                    </>
                  ) : (
                    <>
                      <strong>参考回答（示例，不要求逐字复述）：</strong>
                      <p>{q.referenceAnswer}</p>
                      <strong>评价标准 Rubric：</strong>
                      <ul>
                        {q.rubric.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  <p>{q.explanation}</p>
                  <small>中文对照：{q.translation}</small>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <PlayerPanel control={control} types={["transcript", "question"]} />
    </div>
  );
}
