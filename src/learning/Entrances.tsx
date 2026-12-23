import { Link } from "react-router-dom";
import { modes } from "./types";
import "./entrances.css";

export function LearningEntrances({ listId }: { listId: string }) {
  return (
    <section className="learning-entrances" aria-label="九维 IT 职场英语学习模式">
      <div className="learning-entrance-title">
        <h2>IT 职场英语九维学习中心</h2>
        <Link to={`/learn/${listId}`}>学习工作台与进度报告 ↗</Link>
      </div>
      <div className="learning-entry-grid">
        {modes.map((mode) => (
          <Link
            className={`learning-entry entry-${mode.id}`}
            to={`/learn/${listId}/${mode.id}`}
            key={mode.id}
          >
            <strong>{mode.zh}</strong>
            <small>{mode.title}</small>
          </Link>
        ))}
      </div>
    </section>
  );
}
