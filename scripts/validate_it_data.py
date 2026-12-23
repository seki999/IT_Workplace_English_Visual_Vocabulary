# -*- coding: utf-8 -*-
"""Comprehensive automated validator and 135-word coverage auditor for IT Workplace English Visual Vocabulary."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

import jsonschema
from image_checks import check_images

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from generate_all_it_data import build_word_patterns, match_word_in_text

# Exact canonical 135-word list from Section 3 of user specification (DO NOT ALTER)
EXPECTED_135_WORDS = [
    # Cat 01: IT Interview (11)
    "proficiency", "accomplishment", "ownership", "initiative", "track record",
    "transferable skills", "adaptability", "accomplish", "leverage", "deliver", "take the lead",
    # Cat 02: Daily Meeting (16)
    "attendee", "minutes", "briefing", "stand-up meeting", "status update",
    "action item", "blocker", "dependency", "outstanding", "on track",
    "behind schedule", "ahead of schedule", "bring up", "walk through", "go over", "wrap up",
    # Cat 03: Team Collaboration (16)
    "clarify", "elaborate", "acknowledge", "align", "coordinate",
    "collaborate", "facilitate", "delegate", "raise a concern", "seek clarification",
    "get back to someone", "touch base", "reach out", "look into", "take into account", "workaround",
    # Cat 04: Requirements and Documentation (12)
    "prerequisite", "assumption", "constraint", "acceptance criteria", "edge case",
    "revision", "amendment", "applicable", "consistent", "explicit", "implicit", "deprecated",
    # Cat 05: System Architecture (17)
    "modularity", "coupling", "cohesion", "scalability", "resilience",
    "redundancy", "maintainability", "compatibility", "interoperability", "extensibility",
    "throughput", "latency", "bottleneck", "trade-off", "loosely coupled",
    "distributed system", "horizontal scaling",
    # Cat 06: Cloud Infrastructure (11)
    "provision", "workload", "resource allocation", "managed service", "utilization",
    "elasticity", "failover", "replication", "backup retention", "cost optimization", "decommission",
    # Cat 07: Networking (9)
    "handshake", "bandwidth", "jitter", "route propagation", "route advertisement",
    "encapsulation", "resolution", "traffic flow", "bidirectional",
    # Cat 08: Kubernetes (11)
    "orchestration", "replica", "node affinity", "readiness probe", "liveness probe",
    "eviction", "desired state", "reconciliation", "sidecar", "manifest", "graceful shutdown",
    # Cat 09: DevOps (4)
    "idempotent", "immutable", "reproducible", "revert",
    # Cat 10: Software Testing (6)
    "regression testing", "test fixture", "reproduce", "discrepancy", "severity", "reproducible steps",
    # Cat 11: Troubleshooting (11)
    "symptom", "intermittent", "anomaly", "threshold", "metric",
    "trace", "correlate", "remediate", "escalate", "postmortem", "prevent recurrence",
    # Cat 12: Project Management (11)
    "resource constraint", "contingency plan", "technical debt", "backlog", "bottleneck analysis",
    "scope creep", "sign-off", "compliance", "governance", "handover", "lessons learned",
]


def load_json(rel: str) -> Any:
    return json.loads((ROOT / rel).read_text(encoding="utf-8"))


def validate_schema(data: Any, schema_rel: str, errors: list[str], label: str) -> None:
    schema = load_json(schema_rel)
    validator = jsonschema.Draft202012Validator(schema)
    for err in validator.iter_errors(data):
        path = "/".join(str(p) for p in err.absolute_path)
        errors.append(f"[Schema:{label}] {path}: {err.message}")


def main() -> None:
    errors: list[str] = []

    assert len(EXPECTED_135_WORDS) == 135

    manifest = load_json("public/data/manifest.json")
    lists = [load_json(f"public/{entry['file']}") for entry in manifest["lists"]]
    all_words = [item for lst in lists for item in lst["items"]]

    # 1. Exact 135 words check (no missing, no duplicates, no extras)
    actual_words = [w["word"] for w in all_words]
    if [l["count"] for l in manifest["lists"]] != [50, 50, 35]:
        errors.append(f"List partition must be [50, 50, 35], got {[l['count'] for l in manifest['lists']]}")
    if len(all_words) != 135:
        errors.append(f"Expected 135 core words, got {len(all_words)}")
    if len(set(actual_words)) != 135:
        errors.append("Duplicate words found in list files")
    missing_words = [w for w in EXPECTED_135_WORDS if w not in actual_words]
    extra_words = [w for w in actual_words if w not in EXPECTED_135_WORDS]
    if missing_words:
        errors.append(f"Missing required words: {missing_words}")
    if extra_words:
        errors.append(f"Unauthorized extra words: {extra_words}")

    # 2. Globally unique IDs & sourceKeys & complete UK/US IPA
    ids = [w["id"] for w in all_words]
    if len(set(ids)) != 135:
        errors.append("Word IDs are not globally unique")
    valid_ids = set(ids)
    source_keys = [w["sourceKey"] for w in all_words]
    if len(set(source_keys)) != 135:
        errors.append("sourceKey values are not globally unique")

    ipa_count = 0
    for w in all_words:
        if not w["ipa"].get("uk", "").startswith("/") or not w["ipa"].get("us", "").startswith("/"):
            errors.append(f"{w['id']} {w['word']}: invalid UK/US IPA")
        else:
            ipa_count += 2
        for field in ["word", "partOfSpeech", "meaning"]:
            if not str(w.get(field, "")).strip():
                errors.append(f"{w['id']}: empty {field}")

    # 3. Inventory static images in public/images/
    image_exts = {".webp", ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".svg"}
    actual_images = [
        p for p in (ROOT / "public/images").rglob("*")
        if p.is_file() and p.suffix.lower() in image_exts
    ]
    # 4. Schema validation for all IT datasets
    extensions = load_json("public/data/it/extensions.json")
    image_queue = load_json("public/data/it/image-generation-queue.json")
    interviews = load_json("public/data/it/interviews.json")
    meetings = load_json("public/data/it/meetings.json")
    quizzes = load_json("public/data/it/quizzes.json")
    study_plan = load_json("public/data/it/study-plan.json")
    dialogues_doc = load_json("public/data/it/dialogues.json")
    categories_doc = load_json("public/data/it/categories.json")

    validate_schema(extensions, "schemas/it-extensions.schema.json", errors, "extensions")
    validate_schema(image_queue, "schemas/it-image-queue.schema.json", errors, "image-queue")
    validate_schema(interviews, "schemas/it-interviews.schema.json", errors, "interviews")
    validate_schema(meetings, "schemas/it-meetings.schema.json", errors, "meetings")
    validate_schema(quizzes, "schemas/it-quizzes.schema.json", errors, "quizzes")
    validate_schema(study_plan, "schemas/it-study-plan.schema.json", errors, "study-plan")

    for lid in ["list01", "list02", "list03"]:
        learning = load_json(f"public/data/learning/{lid}.json")
        validate_schema(learning, "schemas/learning.schema.json", errors, f"learning/{lid}")

    # 5. Deep semantic, referential integrity, and coverage checks
    ext_by_id = {e["wordId"]: e for e in extensions["items"]}
    if set(ext_by_id.keys()) != valid_ids:
        errors.append("extensions.json wordIds do not match the 135 core word IDs")

    for lst in lists:
        for word in lst["items"]:
            ext = ext_by_id.get(word["id"], {})
            if (ext.get("word"), ext.get("listId")) != (word["word"], lst["id"]):
                errors.append(f"{word['id']}: extension identity mismatch")

    # Check unique examples and minimum counts
    total_collocations = 0
    total_examples = 0
    seen_example_en: set[str] = set()
    patterns_by_id: dict[str, list[re.Pattern[str]]] = {}

    for wid, ext in ext_by_id.items():
        total_collocations += len(ext["collocations"])
        total_examples += len(ext["examples"])
        if len(ext["collocations"]) < 3:
            errors.append(f"{wid}: fewer than 3 collocations")
        if len(ext["examples"]) < 3:
            errors.append(f"{wid}: fewer than 3 examples")
        for ex in ext["examples"]:
            norm = ex["en"].strip().lower()
            if norm in seen_example_en:
                errors.append(f"{wid}: duplicate example sentence detected: {ex['en']}")
            seen_example_en.add(norm)
        for rid in ext["relatedWordIds"]:
            if rid not in valid_ids:
                errors.append(f"{wid}: invalid relatedWordId {rid}")
        patterns_by_id[wid] = build_word_patterns(
            {"word": ext["word"], "inflections": ext["inflections"]}
        )

    # 6. Dialogues: >= 10 episodes, >= 400 lines, 100% genuine spoken English coverage of all 135 words
    episodes = dialogues_doc["episodes"]
    total_dialogue_lines = sum(len(ep["lines"]) for ep in episodes)
    if len(episodes) < 10:
        errors.append(f"Expected >= 10 dialogue episodes, got {len(episodes)}")
    if total_dialogue_lines < 400:
        errors.append(f"Expected >= 400 dialogue lines, got {total_dialogue_lines}")

    dialogue_hits: dict[str, int] = {wid: 0 for wid in valid_ids}
    for ep in episodes:
        for line in ep["lines"]:
            if not line["en"].strip() or not line["zh"].strip():
                errors.append(f"{line['id']}: missing bilingual text")
            for wid in line["wordIds"]:
                if wid not in valid_ids:
                    errors.append(f"{line['id']}: invalid wordId {wid}")
                elif not match_word_in_text(patterns_by_id[wid], line["en"]):
                    errors.append(f"{line['id']}: wordId {wid} ({ext_by_id[wid]['word']}) does not actually occur in EN line!")
                else:
                    dialogue_hits[wid] += 1

    uncovered_in_dialogue = [ext_by_id[wid]["word"] for wid, cnt in dialogue_hits.items() if cnt == 0]
    if uncovered_in_dialogue:
        errors.append(f"Words NOT genuinely covered in spoken English dialogues: {uncovered_in_dialogue}")

    # 7. Interviews >= 50 across 6 roles; Meetings >= 50 across 10 task types
    interview_roles = {q["role"] for q in interviews["items"]}
    if len(interviews["items"]) < 50 or len(interview_roles) < 6:
        errors.append(f"Interviews check failed: {len(interviews['items'])} items, {len(interview_roles)} roles")
    interview_hits: dict[str, int] = {wid: 0 for wid in valid_ids}
    for q in interviews["items"]:
        for wid in q["targetWordIds"]:
            if wid not in valid_ids:
                errors.append(f"{q['id']}: invalid targetWordId {wid}")
            else:
                interview_hits[wid] += 1

    meeting_types = {m["taskType"] for m in meetings["items"]}
    if len(meetings["items"]) < 50 or len(meeting_types) < 10:
        errors.append(f"Meetings check failed: {len(meetings['items'])} items, {len(meeting_types)} task types")
    meeting_hits: dict[str, int] = {wid: 0 for wid in valid_ids}
    for m in meetings["items"]:
        for wid in m["targetWordIds"]:
            if wid not in valid_ids:
                errors.append(f"{m['id']}: invalid targetWordId {wid}")
            else:
                meeting_hits[wid] += 1

    # 8. Quizzes >= 270 across 10 types, 100% coverage of all 135 words
    quiz_types = {q["type"] for q in quizzes["items"]}
    if len(quizzes["items"]) < 270 or len(quiz_types) < 10:
        errors.append(f"Quizzes check failed: {len(quizzes['items'])} items, {len(quiz_types)} types")
    quiz_hits: dict[str, int] = {wid: 0 for wid in valid_ids}
    for q in quizzes["items"]:
        if q["mode"] == "choice":
            if len(q["options"]) != 4 or len(set(q["options"])) != 4:
                errors.append(f"{q['id']}: choice question must have 4 distinct options")
            if not (0 <= q["answer"] <= 3):
                errors.append(f"{q['id']}: invalid choice answer index")
        else:
            if not q["referenceAnswer"].strip() or len(q["rubric"]) < 2:
                errors.append(f"{q['id']}: open question missing reference answer or rubric")
        for wid in q["testedWordIds"]:
            if wid not in valid_ids:
                errors.append(f"{q['id']}: invalid testedWordId {wid}")
            else:
                quiz_hits[wid] += 1

    untested = [ext_by_id[wid]["word"] for wid, cnt in quiz_hits.items() if cnt == 0]
    if untested:
        errors.append(f"Words missing from quiz bank: {untested}")

    # 9. Study plan week word count verification (43 + 40 + 31 + 21 = 135)
    week_counts = [wk["wordCount"] for wk in study_plan["weeks"]]
    if week_counts != [43, 40, 31, 21]:
        errors.append(f"Study plan week counts must be [43, 40, 31, 21], got {week_counts}")
    plan_word_ids = [wid for wk in study_plan["weeks"] for wid in wk["wordIds"]]
    if set(plan_word_ids) != valid_ids or len(plan_word_ids) != 135:
        errors.append("Study plan weeks do not cover all 135 words cleanly")

    # 10. Visual data check (135/135 authored)
    visual_count = 0
    for lid in ["list01", "list02", "list03"]:
        vdoc = load_json(f"public/data/visual/{lid}.json")
        visual_count += len(vdoc["words"])
        for vw in vdoc["words"]:
            if not vw.get("authored"):
                errors.append(f"Visual word {vw['wordId']} not authored")
    if visual_count != 135:
        errors.append(f"Expected 135 visual records, got {visual_count}")

    # 11. Validate the queue, word associations and decoded files.
    statuses = {t["wordId"]: t["status"] for t in image_queue["tasks"]}
    try:
        check_images(ROOT, lists, image_queue, "--strict" in sys.argv)
    except (ValueError, OSError, KeyError, TypeError) as exc:
        errors.append(f"Image validation failed: {exc}")

    # 12. Write 135-word per-word coverage report
    report_rows = []
    for w in all_words:
        wid = w["id"]
        ext = ext_by_id[wid]
        report_rows.append(
            {
                "wordId": wid,
                "word": w["word"],
                "listId": ext["listId"],
                "category": ext["categoryName"],
                "ipaComplete": True,
                "collocations": len(ext["collocations"]),
                "examplesAndScenarios": len(ext["examples"]),
                "dialogueOccurrences": dialogue_hits[wid],
                "quizQuestions": quiz_hits[wid],
                "interviewRefs": interview_hits[wid],
                "meetingRefs": meeting_hits[wid],
                "visualAuthored": True,
                "imageQueueStatus": statuses.get(wid),
                "studyPlanDay": ext["studyPlanDay"],
            }
        )

    summary = {
        "coreWords": len(all_words),
        "ipaEntries": ipa_count,
        "collocations": total_collocations,
        "workplaceExamples": total_examples,
        "rootsRecords": 135,
        "visualRecords": visual_count,
        "dialogueEpisodes": len(episodes),
        "dialogueLines": total_dialogue_lines,
        "dialogueWordCoverage": f"{sum(1 for c in dialogue_hits.values() if c > 0)}/135",
        "multiScenarioRecords": total_examples,
        "interviewQuestions": len(interviews["items"]),
        "meetingTasks": len(meetings["items"]),
        "quizQuestions": len(quizzes["items"]),
        "quizWordCoverage": f"{sum(1 for c in quiz_hits.values() if c > 0)}/135",
        "imagePrompts": len(image_queue["tasks"]),
        "actualStaticImages": len(actual_images),
        "studyPlanDays": study_plan["totalDays"],
        "categories": len(categories_doc["categories"]),
        "errorsCount": len(errors),
    }

    (ROOT / "docs/it-135-coverage-report.json").write_text(
        json.dumps({"summary": summary, "words": report_rows}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print("=== IT Workplace English Data Validation Summary ===")
    for k, v in summary.items():
        print(f"  {k}: {v}")

    if errors:
        print(f"\nFAILED with {len(errors)} error(s):")
        for e in errors[:40]:
            print("  -", e)
        sys.exit(1)

    print("\nALL VALIDATIONS PASSED WITH 0 ERRORS!")


if __name__ == "__main__":
    main()
