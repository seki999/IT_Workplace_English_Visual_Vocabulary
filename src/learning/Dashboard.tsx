import { Link } from "react-router-dom";
import type { List } from "../types";
import { modes, type LearningData } from "./types";
import { useLearningProgress } from "./progress";
import { coverage } from "./data";
import { exportBackup, importBackup } from "./backup";
import { useState } from "react";

export function Dashboard({ list, data }: { list: List; data: LearningData }) {
  const progress = useLearningProgress((state) => state.data);
  const rows = coverage(list.items, data);
  const now = Date.now();
  const due = list.items.filter(
    (word) =>
      progress.words[word.id]?.due && progress.words[word.id].due <= now,
  ).length;
  const available: Record<string, string> = {
    listening: `${list.items.length} 词条 · 双语自动连播 + 主动回忆`,
    speaking: `${list.items.length} 词条 · 单词 / 搭配 / 例句跟读`,
    roots: `${data.roots.filter((row) => row.reviewed).length} / ${list.items.length} 构词与语义联想`,
    "roots-visual": `${list.items.length} / ${list.items.length} 3D 与 Canvas2D 技术原理模型`,
    dialogue: `10 集跨云连续剧 · 420 行对话 · 135 词全覆盖`,
    scenarios: `7 大 IT 场景 · 每词 3 真实语境（共 405 条）`,
    interview: `54 道资深 IT 英文面试题 · 6 大目标岗位`,
    meeting: `50 项 IT 会议实战角色扮演 · 10 类会议场景`,
    quiz: `350 道原创专项测试题 · 10 大题型`,
    plan: `28 天冲刺计划 · 七维进度 · 135 项待生图队列`,
  };

  return (
    <>
      <div className="dashboard-intro">
        <div>
          <p className="eyebrow">IT WORKPLACE ENGLISH VISUAL STUDIO</p>
          <h1>从看懂单词，到在外企面试与技术会议中脱口而出。</h1>
          <p>
            {list.title} · {list.items.length} 条词汇 · 今天待复习 {due} 条 · 28 天计划已打卡 {(progress.completedPlanDays ?? []).length}/28 天
          </p>
        </div>
        <Link className="report-link" to={`/learn/${list.id}/report`}>
          查看学习与覆盖报告 ↗
        </Link>
      </div>
      <div className="learning-mode-grid">
        {modes.map((mode) => {
          const learned = list.items.filter(
            (word) => (progress.words[word.id]?.mastery[mode.id] ?? 0) >= 0.8,
          ).length;
          return (
            <Link
              className={`learning-mode-card entry-${mode.id}`}
              key={mode.id}
              to={`/learn/${list.id}/${mode.id}`}
            >
              <span className="mode-icon" aria-hidden>
                {mode.icon}
              </span>
              <h2>{mode.zh}</h2>
              <p>{mode.title}</p>
              <small>{available[mode.id]}</small>
              <meter min="0" max={list.items.length} value={learned} />
              <span>
                已记录掌握 {learned} / {list.items.length} <b>进入训练 →</b>
              </span>
            </Link>
          );
        })}
      </div>
      {data.notes.length > 0 && (
        <details className="content-notes">
          <summary>内容质量与无图运行说明</summary>
          {data.notes.map((note, n) => (
            <p key={n}>{note}</p>
          ))}
        </details>
      )}
      <p style={{ opacity: 0.78, fontSize: "0.9rem" }}>
        当前 List 内容覆盖：{rows.filter((r) => r.root).length}/{list.items.length} 构词 · {rows.filter((r) => r.scenes.length > 0).length}/{list.items.length} 场景 · {rows.filter((r) => r.tested > 0).length}/{list.items.length} 习题实际考查。
      </p>
    </>
  );
}

export function LearningReport({
  list,
  lists,
  data,
}: {
  list: List;
  lists: List[];
  data: LearningData;
}) {
  const {
    data: progress,
    settings,
    restore,
    configure,
    theme,
    setTheme,
  } = useLearningProgress();
  const [message, setMessage] = useState("");
  const rows = coverage(list.items, data);
  const all = lists.flatMap((row) => row.items);
  const due = list.items.filter(
    (word) =>
      progress.words[word.id]?.due && progress.words[word.id].due <= Date.now(),
  );
  const exams = progress.exams.filter(
    (row) => row.listId === list.id || row.listId === "all",
  );

  return (
    <>
      <h1>学习进度与覆盖报告 · {list.title}</h1>
      <p>
        间隔复习周期为 1、3、7、14、30、60 天；答错或标记“还需复习”后重置为 1 天。数据保存在独立命名空间 <code>it-vocab-learning-v1</code>，不会与 CET-4 站点冲突。
      </p>
      <div className="report-summary">
        <div>
          <strong>{due.length}</strong>
          <span>到期复习</span>
        </div>
        <div>
          <strong>
            {list.items.filter((word) => progress.words[word.id]?.favorite).length}
          </strong>
          <span>收藏词条</span>
        </div>
        <div>
          <strong>{(progress.interviewDone ?? []).length} / 54</strong>
          <span>面试专项已完成</span>
        </div>
        <div>
          <strong>{(progress.meetingDone ?? []).length} / 50</strong>
          <span>会议专项已完成</span>
        </div>
        <div>
          <strong>{exams.length}</strong>
          <span>测试提交记录</span>
        </div>
      </div>
      <div className="learn-actions">
        <button
          onClick={() =>
            void exportBackup(progress, settings, theme)
              .then(() => setMessage("IT 职场英语学习进度、设置及录音备份 ZIP 已导出。"))
              .catch((error) => setMessage(String(error)))
          }
        >
          导出学习备份 ZIP
        </button>
        <label className="file-button">
          导入并合并备份
          <input
            type="file"
            accept=".json,.zip"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void importBackup(
                file,
                new Set(all.map((word) => word.id)),
                progress,
              )
                .then((value) => {
                  restore(value.data);
                  if (value.settings) configure(value.settings);
                  if (value.theme) setTheme(value.theme);
                  setMessage(
                    "导入完成，单词进度按最新时间合并，练习与测试记录去重保留。",
                  );
                })
                .catch((error) => setMessage(String(error)));
              event.target.value = "";
            }}
          />
        </label>
        <Link to={`/learn/${list.id}/plan`}>管理 28 天计划与自评状态 →</Link>
      </div>
      {message && <p role="status">{message}</p>}
      {due.length > 0 && (
        <section className="learning-card">
          <h2>到期复习词汇</h2>
          <p>
            {due
              .map((word) => word.word + "（" + word.meaning + "）")
              .join("、")}
          </p>
          <Link to={`/learn/${list.id}/speaking`}>进入跟读复习 →</Link>
        </section>
      )}
      <div className="report-table">
        <table>
          <caption>当前 List 词条掌握进度与内容覆盖</caption>
          <thead>
            <tr>
              <th>词条 / 词义</th>
              <th>自评状态</th>
              <th>声音</th>
              <th>跟读</th>
              <th>面试</th>
              <th>会议</th>
              <th>测试</th>
              <th>内容覆盖</th>
              <th>下次复习</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const record = progress.words[row.word.id];
              const fmt = (m: keyof NonNullable<typeof record>["mastery"]) =>
                record?.mastery[m] === undefined
                  ? "—"
                  : Math.round((record.mastery[m] ?? 0) * 100) + "%";
              return (
                <tr key={row.word.id}>
                  <td>
                    {row.word.word}
                    <small>
                      {row.word.meaning} {row.word.partOfSpeech}
                    </small>
                  </td>
                  <td>{record?.selfStatus ?? "unclassified"}</td>
                  <td>{fmt("listening")}</td>
                  <td>{fmt("speaking")}</td>
                  <td>{fmt("interview")}</td>
                  <td>{fmt("meeting")}</td>
                  <td>{fmt("quiz")}</td>
                  <td>
                    词源 {row.root ? "已校审" : "待核实"} · 场景 {row.scenes.length} · 习题 {row.tested}
                  </td>
                  <td>
                    {record?.due
                      ? new Date(record.due).toLocaleDateString()
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
