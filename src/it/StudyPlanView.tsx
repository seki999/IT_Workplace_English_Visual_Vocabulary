import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Word } from "../types";
import { useLearningProgress } from "../learning/progress";
import { loadImageQueue, loadStudyPlan } from "./data";
import {
  itSkillDimensions,
  type ITStudyPlan,
  type ImageGenerationTask,
  type SelfAssessmentStatus,
} from "./types";
import "./it.css";

const STATUS_LABELS: Record<SelfAssessmentStatus, string> = {
  unclassified: "未分类（默认）",
  active: "能主动使用",
  passive: "认识但不会主动用",
  unknown: "还不会",
};

export function StudyPlanView({ allWords }: { allWords: Word[] }) {
  const { data: progress, togglePlanDay, setSelfStatus } = useLearningProgress();
  const [plan, setPlan] = useState<ITStudyPlan>();
  const [queue, setQueue] = useState<{
    total: number;
    generatedCount: number;
    spec: { aspectRatio: string; dimensions: string; format: string };
    tasks: ImageGenerationTask[];
  }>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"plan" | "assessment" | "images">("plan");
  const [weekFilter, setWeekFilter] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([loadStudyPlan(), loadImageQueue()])
      .then(([p, q]) => {
        if (!alive) return;
        setPlan(p);
        setQueue(q);
      })
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, []);

  const wordMap = useMemo(() => new Map(allWords.map((w) => [w.id, w])), [allWords]);

  const statusCounts = useMemo(() => {
    const counts: Record<SelfAssessmentStatus, number> = {
      unclassified: 0,
      active: 0,
      passive: 0,
      unknown: 0,
    };
    for (const w of allWords) {
      const s = progress.words[w.id]?.selfStatus ?? "unclassified";
      counts[s]++;
    }
    return counts;
  }, [allWords, progress.words]);

  if (error) return <p role="alert">{error}</p>;
  if (!plan) return <p role="status">正在加载 28 天学习计划…</p>;

  const completedDays = new Set(progress.completedPlanDays ?? []);
  const visibleDays = plan.days.filter((d) => !weekFilter || d.week === weekFilter);

  return (
    <div className="it-module">
      <section className="it-banner">
        <div>
          <strong>28 天 IT 英语冲刺计划 & 个人七维进度</strong>
          <p>
            每日 {plan.dailyMinutes} 分钟 · 5 天新词 + 1 天综合场景 + 1 天间隔复习测试 · 复习间隔：{plan.reviewIntervals.join(" / ")} 天 · 已打卡 {completedDays.size} / 28 天
          </p>
        </div>
        <div className="it-tab-bar">
          <button className={tab === "plan" ? "selected" : ""} onClick={() => setTab("plan")}>
            28 天日程表
          </button>
          <button className={tab === "assessment" ? "selected" : ""} onClick={() => setTab("assessment")}>
            135 词自评与七维进度
          </button>
          <button className={tab === "images" ? "selected" : ""} onClick={() => setTab("images")}>
            待生成配图清单（{queue?.total ?? 135}）
          </button>
        </div>
      </section>

      {tab === "plan" && (
        <>
          <div className="it-week-grid">
            {plan.weeks.map((wk) => (
              <button
                key={wk.week}
                className={"learning-card it-week-card" + (weekFilter === wk.week ? " selected" : "")}
                onClick={() => setWeekFilter(weekFilter === wk.week ? 0 : wk.week)}
              >
                <small>Week {wk.week}</small>
                <h3>{wk.title}</h3>
                <p>{wk.categories.join(" · ")}</p>
                <strong>{wk.wordCount} 核心词</strong>
              </button>
            ))}
          </div>

          <div className="it-day-list">
            {visibleDays.map((day) => {
              const done = completedDays.has(day.day);
              return (
                <article key={day.day} className={"learning-card it-day-card" + (done ? " done" : "")}>
                  <div className="it-day-head">
                    <div>
                      <span className="it-pill">Week {day.week} · Day {day.day}</span>
                      <span className="it-pill secondary">{day.minutes} 分钟</span>
                      <h3>{day.title}</h3>
                    </div>
                    <label className="inline-check">
                      <input type="checkbox" checked={done} onChange={() => togglePlanDay(day.day)} />
                      {done ? "已完成打卡" : "标记完成"}
                    </label>
                  </div>
                  <ul>
                    {day.tasks.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                  {day.type === "new_words" && (
                    <div className="it-chip-list">
                      {day.wordIds.map((wid) => {
                        const w = wordMap.get(wid);
                        return w ? (
                          <span key={wid} className="it-chip">
                            {w.word} · {w.meaning}
                          </span>
                        ) : null;
                      })}
                    </div>
                  )}
                  <div className="learn-actions">
                    <Link to="/learn/list01/listening">声音记忆 →</Link>
                    <Link to="/learn/list01/roots-visual">3D 可视化 →</Link>
                    <Link to="/learn/list01/dialogue">连续剧情 →</Link>
                    <Link to="/learn/list01/interview">面试专项 →</Link>
                    <Link to="/learn/list01/meeting">会议专项 →</Link>
                    <Link to="/learn/list01/quiz">测试题库 →</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {tab === "assessment" && (
        <section className="learning-card">
          <h2>原始自测基线与 135 词重新评估</h2>
          <p>{plan.baselineSelfTest.note}</p>
          <div className="report-summary">
            <div>
              <strong>{plan.baselineSelfTest.tested}/{plan.baselineSelfTest.total}</strong>
              <span>原始自测总词数</span>
            </div>
            <div>
              <strong>{plan.baselineSelfTest.activeUsable}</strong>
              <span>原始“能用”</span>
            </div>
            <div>
              <strong>{plan.baselineSelfTest.passiveRecognized} + {plan.baselineSelfTest.unknown} = 135</strong>
              <span>本项目重点突破词汇</span>
            </div>
            <div>
              <strong>{statusCounts.unclassified}</strong>
              <span>当前“未分类”词条</span>
            </div>
          </div>

          <div className="report-summary">
            {(["unclassified", "active", "passive", "unknown"] as SelfAssessmentStatus[]).map((st) => (
              <div key={st}>
                <strong>{statusCounts[st]}</strong>
                <span>{STATUS_LABELS[st]}</span>
              </div>
            ))}
          </div>

          <div className="report-table">
            <table>
              <caption>135 词个人掌握状态与七维训练记录</caption>
              <thead>
                <tr>
                  <th>词汇</th>
                  <th>个人自评状态</th>
                  {itSkillDimensions.map((dim) => (
                    <th key={dim.id}>{dim.zh}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allWords.map((w) => {
                  const rec = progress.words[w.id];
                  const st = rec?.selfStatus ?? "unclassified";
                  return (
                    <tr key={w.id}>
                      <td>
                        <strong>{w.word}</strong>
                        <br />
                        <small>{w.meaning}</small>
                      </td>
                      <td>
                        <select
                          aria-label={`${w.word} 自评状态`}
                          value={st}
                          onChange={(e) => setSelfStatus(w.id, e.target.value as SelfAssessmentStatus)}
                        >
                          {(Object.keys(STATUS_LABELS) as SelfAssessmentStatus[]).map((k) => (
                            <option key={k} value={k}>
                              {STATUS_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </td>
                      {itSkillDimensions.map((dim) => {
                        const score = rec?.skills?.[dim.id];
                        return <td key={dim.id}>{score === undefined ? "—" : `${Math.round(score * 100)}%`}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "images" && queue && (
        <section className="learning-card">
          <h2>图片生成任务清单（本阶段严格 0 张静态图片，全部 status: pending）</h2>
          <p>
            规格：{queue.spec.aspectRatio} · {queue.spec.dimensions} · {queue.spec.format.toUpperCase()} · 已登记 {queue.total} 条提示词 · 实际已生成 {queue.generatedCount} 张。
          </p>
          <div className="report-table">
            <table>
              <thead>
                <tr>
                  <th>ID / 词汇</th>
                  <th>分类</th>
                  <th>状态</th>
                  <th>目标文件名</th>
                  <th>视觉概念 & Prompt 摘要</th>
                </tr>
              </thead>
              <tbody>
                {queue.tasks.map((t) => (
                  <tr key={t.wordId}>
                    <td>
                      <strong>{t.word}</strong>
                      <br />
                      <small>{t.wordId}</small>
                    </td>
                    <td>{t.category}</td>
                    <td>
                      <span className="it-pill muted">{t.status}</span>
                    </td>
                    <td>
                      <code>{t.expectedFilename}</code>
                    </td>
                    <td>
                      <p>{t.visualConcept}</p>
                      <small>{t.imagePrompt}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
