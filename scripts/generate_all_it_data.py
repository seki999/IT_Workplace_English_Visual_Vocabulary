# -*- coding: utf-8 -*-
"""Unified master data generator for IT Workplace English Visual Vocabulary.

Generates all canonical datasets, JSON files, Speaker 1/2 memory texts, Excel workbook,
28-day study plan, 320+ quiz bank, 135-item image generation queue,
and 135-word visual authoring specs.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from it_data.words_part1 import WORDS_PART1
from it_data.words_part2a import WORDS_PART2A
from it_data.words_part2b import WORDS_PART2B
from it_data.words_part3 import WORDS_PART3
from it_data.dialogues_ep1_5 import DIALOGUES_EP1_5
from it_data.dialogues_ep6_10 import DIALOGUES_EP6_10
from it_data.interviews_data import INTERVIEW_QUESTIONS_RAW
from it_data.meetings_data import MEETING_TASKS_RAW

CATEGORIES = [
    ("cat01", "01", "IT Interview", "IT 技术面试", 1, "资深软件工程师英文面试自我介绍、履历实绩与主动担当表达"),
    ("cat02", "02", "Daily Meeting", "每日例会与站会", 1, "每日站会进度同步、阻塞项汇报、议程引导与收尾表达"),
    ("cat03", "03", "Team Collaboration", "跨团队沟通协作", 1, "跨时区/跨部门需求澄清、方案对齐、协调委派与应急绕行"),
    ("cat04", "04", "Requirements and Documentation", "需求与技术文档", 2, "架构 RFC、API 规格、约束条件、验收标准与生命周期状态"),
    ("cat05", "05", "System Architecture", "系统架构设计", 2, "模块化、高内聚低耦合、扩展性、韧性、吞吐延迟与架构权衡"),
    ("cat06", "06", "Cloud Infrastructure", "云基础设施", 3, "AWS/OCI/Azure 资源开通、托管服务、容灾复制、弹性与 FinOps 降本"),
    ("cat07", "07", "Networking", "云网络与跨云互联", 3, "TCP/TLS 握手、带宽抖动、BGP 路由宣告传播、VPN 封装与 DNS 解析"),
    ("cat08", "08", "Kubernetes", "Kubernetes 容器编排", 3, "容器编排、探针健康检查、节点亲和性、驱逐、调谐循环、边车与优雅停机"),
    ("cat09", "09", "DevOps", "DevOps 与工程自动化", 4, "幂等部署、不可变基础设施、可复现构建与安全回退"),
    ("cat10", "10", "Software Testing", "软件测试与质量保障", 4, "回归测试、测试夹具隔离、缺陷复现步骤、差异分析与严重定级"),
    ("cat11", "11", "Troubleshooting", "监控排障与应急响应", 2, "表象与根因区分、间歇异常、阈值指标追踪、关联分析、整改与复盘"),
    ("cat12", "12", "Project Management", "项目管理与云治理", 4, "资源约束、应急预案、技术债、需求蔓延防范、签核合规与复盘沉淀"),
]
CAT_MAP = {c[0]: c for c in CATEGORIES}

# 7 core IT workplace scenario categories (Section 9)
SEVEN_SCENARIO_TYPES = [
    ("IT Technical Interview", "IT 技术面试"),
    ("Daily Stand-up Meeting", "每日站会"),
    ("Architecture Design Review", "架构设计评审"),
    ("Cloud Infrastructure Deployment", "云基础设施部署"),
    ("Network Troubleshooting", "网络故障排查"),
    ("Incident Response Meeting", "故障应急响应"),
    ("Project Management and Retrospective", "项目管理与复盘"),
]


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text.rstrip() + "\n", encoding="utf-8")


def stable_source_key(word: str, category: str) -> str:
    raw = f"it-workplace-vocab:v1:{category}:{word.lower()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def build_word_patterns(word_obj: dict[str, Any]) -> list[re.Pattern[str]]:
    word = word_obj["word"]
    forms = set(word_obj["inflections"]) | {word}
    if "someone" in word:
        for f in list(forms):
            forms.add(f.replace(" someone", ""))
            forms.add(f.replace("someone", "you"))
            forms.add(f.replace("someone", "us"))
            forms.add(f.replace("someone", "them"))
            forms.add(f.replace("someone", "everyone"))
            forms.add(f.replace("someone", "the team"))
    # Handle plural/singular & hyphen variants
    if "-" in word:
        forms.add(word.replace("-", " "))
    patterns = [
        re.compile(r"\b" + re.escape(f) + r"\b", re.IGNORECASE)
        for f in sorted(forms, key=len, reverse=True)
        if f.strip()
    ]
    if word == "take into account":
        patterns.insert(
            0,
            re.compile(r"\b(?:take|takes|took|taken|taking)\b[^.?!]{0,65}\binto account\b", re.IGNORECASE),
        )
    if word == "walk through":
        patterns.insert(
            0,
            re.compile(r"\b(?:walk|walks|walked|walking)\b[^.?!]{0,25}\bthrough\b", re.IGNORECASE),
        )
    if word == "raise a concern":
        patterns.insert(
            0,
            re.compile(r"\b(?:raise|raises|raised|raising)\b[^.?!]{0,25}\bconcerns?\b", re.IGNORECASE),
        )
    if word == "bring up":
        patterns.insert(
            0,
            re.compile(r"\b(?:bring|brings|brought|bringing)\b[^.?!]{0,25}\bup\b", re.IGNORECASE),
        )
    if word == "failover":
        patterns.append(re.compile(r"\b(?:fail|fails|failed|failing)\s+over\b", re.IGNORECASE))
    if word == "sign-off":
        patterns.append(re.compile(r"\b(?:sign|signs|signed|signing)\s+off\b", re.IGNORECASE))
    if word == "handover":
        patterns.append(re.compile(r"\b(?:hand|hands|handed|handing)\s+over\b", re.IGNORECASE))
    if word == "cost optimization":
        patterns.append(re.compile(r"\boptimize\w*\s+costs?\b", re.IGNORECASE))
    if word == "reproducible steps":
        patterns.append(re.compile(r"\bsteps\s+to\s+reproduce\b", re.IGNORECASE))
    return patterns


def match_word_in_text(patterns: list[re.Pattern[str]], text: str) -> bool:
    return any(p.search(text) for p in patterns)


def assign_study_plan(words: list[dict[str, Any]]) -> tuple[dict[str, Any], dict[str, tuple[int, int]]]:
    """Build exact 28-day study plan matching Section 14 requirements."""
    week_defs = [
        (1, "Week 1: 面试、日常会议与团队协作", ["cat01", "cat02", "cat03"]),       # 11+16+16 = 43
        (2, "Week 2: 需求文档、系统架构与故障排障", ["cat04", "cat05", "cat11"]),    # 12+17+11 = 40
        (3, "Week 3: 云基础设施、跨云网络与 Kubernetes", ["cat06", "cat07", "cat08"]),  # 11+9+11 = 31
        (4, "Week 4: DevOps、软件测试与项目管理", ["cat09", "cat10", "cat12"]),      # 4+6+11 = 21
    ]
    weeks_json = []
    days_json = []
    word_day_map: dict[str, tuple[int, int]] = {}
    day_counter = 1

    for week_num, week_title, cat_ids in week_defs:
        week_words = [w for w in words if w["category"] in cat_ids]
        week_word_ids = [w["id"] for w in week_words]
        weeks_json.append(
            {
                "week": week_num,
                "title": week_title,
                "categories": [CAT_MAP[cid][3] for cid in cat_ids],
                "wordCount": len(week_word_ids),
                "wordIds": week_word_ids,
            }
        )
        # Split week_words across 5 new-word learning days evenly
        chunks: list[list[dict[str, Any]]] = [[] for _ in range(5)]
        base = len(week_words) // 5
        rem = len(week_words) % 5
        idx = 0
        for d in range(5):
            size = base + (1 if d < rem else 0)
            chunks[d] = week_words[idx : idx + size]
            idx += size

        for d in range(5):
            chunk = chunks[d]
            c_ids = [w["id"] for w in chunk]
            c_cats = list(dict.fromkeys(CAT_MAP[w["category"]][3] for w in chunk))
            for wid in c_ids:
                word_day_map[wid] = (week_num, day_counter)
            days_json.append(
                {
                    "day": day_counter,
                    "week": week_num,
                    "dayOfWeek": d + 1,
                    "type": "new_words",
                    "title": f"Day {day_counter:02d} · 新词精学（{len(c_ids)} 词）",
                    "minutes": 45,
                    "focusCategories": c_cats,
                    "wordIds": c_ids,
                    "tasks": [
                        f"声音记忆 + 朗读跟读：完成当日 {len(c_ids)} 个核心词汇的英美发音与固定搭配跟读（15 分钟）",
                        "词根/整词联想 + 3D 动态可视化记忆：掌握技术原理与常见表达纠错（15 分钟）",
                        "主动造句与会议/面试实战：用当日词汇完成 2 轮口头复述与微测试（15 分钟）",
                    ],
                }
            )
            day_counter += 1

        # Day 6 of week: Integrated Scenario Training
        days_json.append(
            {
                "day": day_counter,
                "week": week_num,
                "dayOfWeek": 6,
                "type": "scenario_integration",
                "title": f"Day {day_counter:02d} · Week {week_num} 综合场景与对话实战",
                "minutes": 45,
                "focusCategories": [CAT_MAP[cid][3] for cid in cat_ids],
                "wordIds": week_word_ids,
                "tasks": [
                    f"连续双角色对话角色扮演：隐藏英文字幕跟读 Week {week_num} 对应剧情（20 分钟）",
                    "多场景记忆 + IT 会议/面试专项训练：完成 4 项口语情景模拟与录音回听对比（25 分钟）",
                ],
            }
        )
        day_counter += 1

        # Day 7 of week: Weekly Review & Quiz
        days_json.append(
            {
                "day": day_counter,
                "week": week_num,
                "dayOfWeek": 7,
                "type": "review_test",
                "title": f"Day {day_counter:02d} · Week {week_num} 间隔复习与专项测试",
                "minutes": 45,
                "focusCategories": [CAT_MAP[cid][3] for cid in cat_ids],
                "wordIds": week_word_ids,
                "tasks": [
                    "艾宾浩斯间隔复习（1/3/7/14/30/60 天）：清空本周到期词条与收藏难点词（15 分钟）",
                    f"专项测试题库模拟考：检验本周全部 {len(week_word_ids)} 词的辨析、搭配与语境应用（20 分钟）",
                    "错题复盘与自我状态重评估：更新“能用 / 认识不会用 / 不会”个人掌握标签（10 分钟）",
                ],
            }
        )
        day_counter += 1

    plan = {
        "schemaVersion": 1,
        "totalDays": 28,
        "dailyMinutes": 45,
        "reviewIntervals": [1, 3, 7, 14, 30, 60],
        "baselineSelfTest": {
            "tested": 298,
            "total": 300,
            "activeUsable": 163,
            "passiveRecognized": 42,
            "unknown": 93,
            "targetFocusCount": 135,
            "defaultWordStatus": "unclassified",
            "note": "学习者原始自测结果为 298/300（能用 163、认识但不会主动使用 42、不会 93）。由于缺少逐词原始标签，全部 135 个重点词汇默认标记为“未分类 (unclassified)”，请按实际掌握情况在系统中自行分类与动态评估。",
        },
        "weeks": weeks_json,
        "days": days_json,
    }
    return plan, word_day_map


def build_visual_authoring(word_obj: dict[str, Any]) -> dict[str, Any]:
    """Generate tailored IT 3D/Canvas2D visual authoring specs for each of the 135 words."""
    w = word_obj["word"]
    wl = w.lower()
    cat = word_obj["category"]
    meaning = word_obj["meaning"]

    # Map specific flagship words & technical themes to dedicated IT Canvas2D & 3D scenes!
    abstract_overrides: dict[str, tuple[str, dict[str, str], str]] = {
        "scalability": ("it_scalability", {"title": "Horizontal Scale 1 → 6", "sub": "按流量自动横向扩容"}, "server_rack"),
        "horizontal scaling": ("it_scalability", {"title": "Scale Out Pods", "sub": "无状态 Pod 水平扩展"}, "k8s_pod"),
        "elasticity": ("it_scalability", {"title": "Elastic Auto-Scale", "sub": "波峰扩容 · 波谷自动缩容"}, "cloud_hub"),
        "bottleneck": ("it_bottleneck", {"title": "Processing Bottleneck", "sub": "请求在狭窄节点排队积压"}, "network_router"),
        "bottleneck analysis": ("it_bottleneck", {"title": "Pipeline Bottleneck Scan", "sub": "精准定位最慢限速环节"}, "metric_screen"),
        "blocker": ("it_bottleneck", {"title": "Delivery Blocker", "sub": "卡点阻断推进 · 亟需解除"}, "pipeline_gate"),
        "failover": ("it_failover", {"title": "Primary → Standby Failover", "sub": "主节点故障 · 秒级切备节点"}, "cloud_hub"),
        "redundancy": ("it_failover", {"title": "Active / Standby Redundancy", "sub": "消除单点故障双路冗余"}, "network_router"),
        "contingency plan": ("it_failover", {"title": "Plan A → Plan B Fallback", "sub": "割接应急兜底预案"}, "pipeline_gate"),
        "resilience": ("it_failover", {"title": "Fault Resilience", "sub": "吸收故障冲击并迅速自愈"}, "shield_vault"),
        "replication": ("it_replication", {"title": "Tokyo → Osaka Replication", "sub": "数据持续同步至多副本节点"}, "database_cylinder"),
        "replica": ("it_replication", {"title": "Multi-AZ Replicas", "sub": "多可用区对等运行副本"}, "k8s_pod"),
        "backup retention": ("it_replication", {"title": "35-Day Backup Vaults", "sub": "合规周期归档保留"}, "shield_vault"),
        "latency": ("it_latency", {"title": "Request ↔ Response RTT", "sub": "端到端往返耗时（ms）"}, "network_router"),
        "throughput": ("it_latency", {"title": "Peak Throughput (RPS)", "sub": "单位时间有效处理总量"}, "server_rack"),
        "bandwidth": ("it_latency", {"title": "1 Gbps Dedicated Pipe", "sub": "网络最大传输带宽"}, "network_router"),
        "orchestration": ("it_orchestration", {"title": "K8s Container Orchestration", "sub": "控制面自动调度与编排容器"}, "k8s_pod"),
        "node affinity": ("it_orchestration", {"title": "Node Affinity Labels", "sub": "按标签亲和调度至目标节点池"}, "k8s_pod"),
        "eviction": ("it_orchestration", {"title": "Node Pressure Eviction", "sub": "资源告急驱逐并重调度 Pod"}, "k8s_pod"),
        "sidecar": ("it_orchestration", {"title": "App + Sidecar Proxy Pod", "sub": "同 Pod 协同边车容器"}, "k8s_pod"),
        "manifest": ("it_orchestration", {"title": "Declarative YAML Manifest", "sub": "声明式资源清单驱动编排"}, "k8s_pod"),
        "graceful shutdown": ("it_orchestration", {"title": "SIGTERM Graceful Drain", "sub": "排空在途请求后平滑退出"}, "k8s_pod"),
        "reconciliation": ("it_reconciliation", {"title": "Actual → Desired State Loop", "sub": "持续调谐消除配置漂移"}, "k8s_pod"),
        "desired state": ("it_reconciliation", {"title": "Declarative Desired State", "sub": "以 Git 蓝图定义目标状态"}, "cloud_hub"),
        "consistent": ("it_reconciliation", {"title": "Consistent State Across Nodes", "sub": "多环境多节点保持高度一致"}, "database_cylinder"),
        "discrepancy": ("it_reconciliation", {"title": "Detect State Discrepancy", "sub": "比对识别预期与实际差异"}, "metric_screen"),
        "ownership": ("it_ownership", {"title": "End-to-End Ownership", "sub": "从架构设计到生产运维负责到底"}, "person"),
        "take the lead": ("it_ownership", {"title": "Step Up & Take the Lead", "sub": "主动牵头推动跨团队交付"}, "person"),
        "initiative": ("it_ownership", {"title": "Proactive Initiative", "sub": "不等指派主动发起改进"}, "person"),
        "deliver": ("it_ownership", {"title": "Reliable Production Delivery", "sub": "按期高质量兑现交付成果"}, "pipeline_gate"),
        "accomplish": ("it_ownership", {"title": "Accomplish Complex Goal", "sub": "攻克难题达成里程碑"}, "pipeline_gate"),
        "accomplishment": ("it_ownership", {"title": "Measurable Accomplishment", "sub": "可验证的实际工程成果"}, "metric_screen"),
        "handover": ("it_ownership", {"title": "Structured Shift Handover", "sub": "文档与值班职责平稳交接"}, "person"),
        "delegate": ("it_ownership", {"title": "Effective Delegation", "sub": "明确边界合理授权委派"}, "person"),
        "handshake": ("it_handshake", {"title": "TCP / TLS Handshake", "sub": "SYN → SYN-ACK → ACK 安全建连"}, "network_router"),
        "acknowledge": ("it_handshake", {"title": "ACK Confirmation Signal", "sub": "协议确认 / 告警认领回应"}, "network_router"),
        "encapsulation": ("it_handshake", {"title": "IPSec / VXLAN Encapsulation", "sub": "数据载荷层层封装传输"}, "shield_vault"),
        "jitter": ("it_jitter", {"title": "Packet Jitter & Backoff", "sub": "消除网络抖动 / 错峰随机退避"}, "metric_screen"),
        "intermittent": ("it_jitter", {"title": "Intermittent Failure Pattern", "sub": "不规则偶发波动最需长时追踪"}, "metric_screen"),
        "idempotent": ("it_idempotent", {"title": "f(f(x)) = f(x) Idempotent", "sub": "重复执行多次结果完全一致"}, "pipeline_gate"),
        "immutable": ("it_idempotent", {"title": "Immutable Image Replacement", "sub": "永不原地篡改 · 重建替换升级"}, "k8s_pod"),
        "reproducible": ("it_idempotent", {"title": "Reproducible CI Builds", "sub": "任意环境稳定重现一致结果"}, "pipeline_gate"),
        "revert": ("it_idempotent", {"title": "Safe Git / Release Revert", "sub": "快速干净回退至健康版本"}, "pipeline_gate"),
        "route propagation": ("it_routing", {"title": "Dynamic Route Propagation", "sub": "BGP 路由自动写入子网路由表"}, "network_router"),
        "route advertisement": ("it_routing", {"title": "BGP Route Advertisement", "sub": "边界网关向外宣告网段前缀"}, "network_router"),
        "traffic flow": ("it_routing", {"title": "End-to-End Traffic Flow", "sub": "追踪请求与回程完整路径"}, "network_router"),
        "bidirectional": ("it_routing", {"title": "Bidirectional AWS ↔ OCI", "sub": "跨云双向畅通互访验证"}, "network_router"),
        "resolution": ("it_routing", {"title": "Private DNS Resolution", "sub": "跨云域名精准解析为内网 IP"}, "network_router"),
        "loosely coupled": ("it_coupling", {"title": "Loosely Coupled Events", "sub": "EventBridge 异步解耦微服务"}, "cloud_hub"),
        "coupling": ("it_coupling", {"title": "Tight vs Loose Coupling", "sub": "降低服务间直接绑定耦合"}, "cloud_hub"),
        "cohesion": ("it_coupling", {"title": "High Module Cohesion", "sub": "相关职责紧密内聚在同一边界"}, "server_rack"),
        "modularity": ("it_coupling", {"title": "Modular Architecture", "sub": "独立可复用模块自由组合"}, "server_rack"),
        "extensibility": ("it_coupling", {"title": "Plugin Extensibility", "sub": "零重写平滑扩展新云适配器"}, "cloud_hub"),
        "compatibility": ("it_coupling", {"title": "Backward Compatibility", "sub": "新旧 API 版本平滑兼容共存"}, "pipeline_gate"),
        "interoperability": ("it_coupling", {"title": "Cross-Cloud Interoperability", "sub": "开放标准打通 AWS/OCI/Azure"}, "cloud_hub"),
        "distributed system": ("it_coupling", {"title": "Distributed Cloud Mesh", "sub": "多节点跨区域协同计算系统"}, "cloud_hub"),
        "anomaly": ("it_monitoring", {"title": "Baseline Anomaly Detection", "sub": "自动捕获偏离基线的异常尖峰"}, "metric_screen"),
        "threshold": ("it_monitoring", {"title": "Alert Threshold Trigger", "sub": "指标越过临界线触发告警"}, "metric_screen"),
        "metric": ("it_monitoring", {"title": "Time-Series Metrics", "sub": "持续量化采集系统健康度"}, "metric_screen"),
        "trace": ("it_monitoring", {"title": "Distributed Trace Waterfall", "sub": "端到端追踪请求每跳耗时"}, "metric_screen"),
        "correlate": ("it_monitoring", {"title": "Correlate Logs & Metrics", "sub": "多源时间线交叉关联定位"}, "metric_screen"),
        "symptom": ("it_monitoring", {"title": "Symptom → Root Cause", "sub": "透过表象告警深挖底层根因"}, "metric_screen"),
        "remediate": ("it_monitoring", {"title": "Automated Remediation", "sub": "快速整改修复恢复健康态"}, "shield_vault"),
        "readiness probe": ("it_monitoring", {"title": "Readiness Probe Gate", "sub": "确认就绪后再接入生产流量"}, "k8s_pod"),
        "liveness probe": ("it_monitoring", {"title": "Liveness Heartbeat Check", "sub": "检测进程僵死自动重启自愈"}, "k8s_pod"),
    }

    category_default_visual: dict[str, tuple[str, str]] = {
        "cat01": ("it_ownership", "person"),
        "cat02": ("it_ownership", "metric_screen"),
        "cat03": ("it_coupling", "cloud_hub"),
        "cat04": ("it_reconciliation", "pipeline_gate"),
        "cat05": ("it_coupling", "server_rack"),
        "cat06": ("it_scalability", "cloud_hub"),
        "cat07": ("it_routing", "network_router"),
        "cat08": ("it_orchestration", "k8s_pod"),
        "cat09": ("it_idempotent", "pipeline_gate"),
        "cat10": ("it_reconciliation", "pipeline_gate"),
        "cat11": ("it_monitoring", "metric_screen"),
        "cat12": ("it_failover", "shield_vault"),
    }

    if wl in abstract_overrides:
        abs_kind, abs_labels, emblem = abstract_overrides[wl]
    else:
        abs_kind, emblem = category_default_visual[cat]
        abs_labels = {"title": w, "sub": meaning}

    scenes: list[dict[str, Any]] = []
    parts = word_obj["roots"]["parts"]
    # 1. Interactive 3D technical / workplace model scene
    scenes.append(
        {
            "id": "tech3d",
            "template": "object3d",
            "ground": "#132238",
            "sky": "#0b1628",
            "models": [
                {
                    "id": "primary",
                    "kind": emblem,
                    "pos": [-1.2, 0, 0],
                    "scale": 1.15,
                    "label": w,
                    "info": f"{w}：{meaning}。{word_obj['tech_bg']}",
                },
                {
                    "id": "context",
                    "kind": "cloud_hub" if emblem != "cloud_hub" else "server_rack",
                    "pos": [1.4, 0, 0],
                    "scale": 1.0,
                    "label": CAT_MAP[cat][2],
                    "info": f"高频搭配：{word_obj['collocations'][0][0]}（{word_obj['collocations'][0][1]}）",
                },
            ],
            "beats": [
                {"focus": None, "action": "pulse", "caption": f"{w} · {meaning}"},
                {"focus": "primary", "action": "rise", "caption": word_obj["collocations"][0][0]},
                {"focus": "context", "action": "orbit", "caption": word_obj["mnemonic"]},
            ],
        }
    )

    # 2. Dedicated Canvas 2D dynamic concept visualization
    scenes.append(
        {
            "id": "concept",
            "template": "abstract",
            "kind": abs_kind,
            "labels": abs_labels,
        }
    )

    # 3. Morphology breakdown if word has prefix/root/suffix
    if any(p["kind"] != "whole" for p in parts):
        scenes.append(
            {
                "id": "morph",
                "template": "morph",
                "base": w,
                "parts": parts,
                "steps": [
                    {
                        "result": w,
                        "rule": " + ".join(f"{p['text']}（{p['meaning']}）" for p in parts),
                    }
                ],
            }
        )

    # 4. Inflection / workflow flow chart if multiple forms exist
    if len(word_obj["inflections"]) >= 2:
        forms = word_obj["inflections"][:4]
        nodes = [{"id": f"f{i}", "text": f, "zh": meaning if i == 0 else "常见变形"} for i, f in enumerate(forms)]
        edges = [{"from": "f0", "to": f"f{i}", "label": "变形"} for i in range(1, len(forms))]
        scenes.append({"id": "flow", "template": "flow", "nodes": nodes, "edges": edges})

    binds: list[list[Any]] = [
        ["", "concept", 0],
        ["常用搭配", "tech3d", 1],
        ["可以联想", "tech3d", 2],
    ]
    if any(s["id"] == "morph" for s in scenes):
        binds.insert(1, ["构词拆解", "morph", 0])
    if any(s["id"] == "flow" for s in scenes):
        binds.insert(2 if any(s["id"] == "morph" for s in scenes) else 1, ["常见词形", "flow", 0])

    return {
        "scenes": scenes,
        "binds": binds,
        "emblem": emblem,
        "intro": ["tech3d", 0],
    }


def generate_quizzes(words: list[dict[str, Any]], word_by_name: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Generate 320+ original IT workplace quiz questions across all 10 required question types,
    guaranteeing 100% coverage of all 135 core words."""
    quizzes: list[dict[str, Any]] = []
    qid = 1

    def next_id() -> str:
        nonlocal qid
        s = f"quiz-{qid:03d}"
        qid += 1
        return s

    # Helper to deterministically pick 3 distinct distractors
    def pick_distractors(target: dict[str, Any], pool: list[dict[str, Any]], key_fn, seed: int) -> list[str]:
        target_val = key_fn(target)
        # Prefer same category first, then neighbor categories
        same_cat = [x for x in pool if x["id"] != target["id"] and x["category"] == target["category"] and key_fn(x) != target_val]
        other_cat = [x for x in pool if x["id"] != target["id"] and x["category"] != target["category"] and key_fn(x) != target_val]
        ordered = same_cat + other_cat
        chosen: list[str] = []
        step = max(1, (seed % 7) + 1)
        idx = seed % len(ordered)
        while len(chosen) < 3 and len(chosen) < len(ordered):
            val = key_fn(ordered[idx % len(ordered)])
            if val not in chosen and val != target_val:
                chosen.append(val)
            idx += step
        return chosen

    def place_options(correct: str, distractors: list[str], seed: int) -> tuple[list[str], int]:
        pos = seed % 4
        opts = list(distractors[:3])
        opts.insert(pos, correct)
        return opts, pos

    # 1. Context Fill-in (ALL 135 words! Ensures 100% of 135 words have at least one contextual question!)
    for idx, w in enumerate(words):
        ex_en, ex_zh, ctx = w["examples"][0]
        # Replace word or inflection in ex_en with ____
        blanked = ex_en
        matched_form = None
        for f in sorted(set(w["inflections"]) | {w["word"]}, key=len, reverse=True):
            pat = re.compile(r"\b" + re.escape(f) + r"\b", re.IGNORECASE)
            m = pat.search(blanked)
            if m:
                matched_form = m.group(0)
                blanked = pat.sub("________", blanked, count=1)
                break
        if matched_form is None:
            # Fallback to example 1 or 2
            for ex2_en, ex2_zh, _ in w["examples"][1:]:
                for f in sorted(set(w["inflections"]) | {w["word"]}, key=len, reverse=True):
                    pat = re.compile(r"\b" + re.escape(f) + r"\b", re.IGNORECASE)
                    m = pat.search(ex2_en)
                    if m:
                        ex_en, ex_zh = ex2_en, ex2_zh
                        matched_form = m.group(0)
                        blanked = pat.sub("________", ex2_en, count=1)
                        break
                if matched_form:
                    break
        if matched_form is None:
            matched_form = w["word"]
            blanked = f"In our cloud team, we emphasize ________ ({w['collocations'][0][1]})."
        distractors = pick_distractors(w, words, lambda x: x["word"], idx * 3 + 5)
        options, ans = place_options(matched_form, distractors, idx + 1)
        quizzes.append(
            {
                "id": next_id(),
                "listId": w["listId"],
                "categoryId": w["category"],
                "type": "context_fill",
                "typeZh": "语境填空",
                "mode": "choice",
                "promptEn": f"Choose the best word or phrase to complete this IT workplace sentence:\n{blanked}",
                "promptZh": "选择最恰当的英语词汇或词组填入以下 IT 职场句子空白处：",
                "passage": "",
                "transcript": [],
                "options": options,
                "answer": ans,
                "referenceAnswer": matched_form,
                "rubric": [],
                "translation": ex_zh,
                "explanation": f"正确答案是 “{matched_form}”（{w['word']}：{w['meaning']}）。{w['tech_bg']}",
                "testedWordIds": [w["id"]],
                "difficulty": "B2",
            }
        )

    # 2. EN -> ZH meaning selection (50 words evenly distributed)
    for idx, w in enumerate(words[::3]):  # 45 words
        distractors = pick_distractors(w, words, lambda x: x["meaning"], idx * 5 + 2)
        options, ans = place_options(w["meaning"], distractors, idx + 2)
        quizzes.append(
            {
                "id": next_id(),
                "listId": w["listId"],
                "categoryId": w["category"],
                "type": "en_to_zh",
                "typeZh": "英文选中文释义",
                "mode": "choice",
                "promptEn": f'In IT workplace English, what does "{w["word"]}" ({w["pos"]}) mean?',
                "promptZh": f'在 IT 职场英语语境中，“{w["word"]}” ({w["pos"]}) 的准确中文含义是？',
                "passage": "",
                "transcript": [],
                "options": options,
                "answer": ans,
                "referenceAnswer": w["meaning"],
                "rubric": [],
                "translation": f"{w['word']}：{w['meaning']}（{w['en_def']}）",
                "explanation": f"“{w['word']}” 在 {CAT_MAP[w['category']][3]} 语境中意为“{w['meaning']}”。常见搭配：{w['collocations'][0][0]}（{w['collocations'][0][1]}）。",
                "testedWordIds": [w["id"]],
                "difficulty": "B1",
            }
        )

    # 3. ZH -> EN phrase selection (45 words offset by 1)
    for idx, w in enumerate(words[1::3]):  # 45 words
        distractors = pick_distractors(w, words, lambda x: x["word"], idx * 7 + 3)
        options, ans = place_options(w["word"], distractors, idx + 3)
        quizzes.append(
            {
                "id": next_id(),
                "listId": w["listId"],
                "categoryId": w["category"],
                "type": "zh_to_en",
                "typeZh": "中文选英文词组",
                "mode": "choice",
                "promptEn": f"Select the most accurate IT English expression for: {w['meaning']}",
                "promptZh": f"请选择与中文“{w['meaning']}”最匹配的 IT 职场英文表达：",
                "passage": "",
                "transcript": [],
                "options": options,
                "answer": ans,
                "referenceAnswer": w["word"],
                "rubric": [],
                "translation": f"{w['meaning']} → {w['word']} ({w['ipa_us']})",
                "explanation": f"正确表达为 “{w['word']}”。英文释义：{w['en_def']}",
                "testedWordIds": [w["id"]],
                "difficulty": "B1",
            }
        )

    # 4. Collocation Fill-in (45 words offset by 2)
    for idx, w in enumerate(words[2::3]):  # 45 words
        c_en, c_zh = w["collocations"][0]
        distractors = pick_distractors(w, words, lambda x: x["collocations"][0][0], idx * 4 + 1)
        options, ans = place_options(c_en, distractors, idx)
        quizzes.append(
            {
                "id": next_id(),
                "listId": w["listId"],
                "categoryId": w["category"],
                "type": "collocation_fill",
                "typeZh": "固定搭配填空",
                "mode": "choice",
                "promptEn": f'Which English IT collocation matches "{c_zh}"?',
                "promptZh": f"下列哪项英文固定搭配准确对应“{c_zh}”？",
                "passage": "",
                "transcript": [],
                "options": options,
                "answer": ans,
                "referenceAnswer": c_en,
                "rubric": [],
                "translation": f"{c_en} = {c_zh}",
                "explanation": f"固定搭配 “{c_en}” 意为“{c_zh}”。其他常用搭配还包括：{w['collocations'][1][0]}（{w['collocations'][1][1]}）。",
                "testedWordIds": [w["id"]],
                "difficulty": "B2",
            }
        )

    # 5. Technical Term Distinction (20 curated high-value IT comparison questions!)
    distinction_pairs = [
        ("scalability", "extensibility", "We added a clean CloudEvent plugin interface so onboarding Azure requires zero core code rewrites. Which architectural property does this illustrate?", "我们新增了 CloudEvent 插件接口以便零重写核心代码接入 Azure，这体现了哪项架构属性？", "extensibility", ["scalability", "elasticity", "redundancy"], "extensibility 指方便扩展新功能/插件，而 scalability 指扛住更大并发和流量规模。"),
        ("readiness probe", "liveness probe", "Which Kubernetes probe stops routing Service traffic to an overloaded pod WITHOUT restarting the container?", "哪一种 Kubernetes 探针会在 Pod 过载时停止向其分发流量，但不会重启容器？", "readiness probe", ["liveness probe", "eviction", "sidecar"], "readiness probe 控制 Pod 是否进入 Service 端点接流量；liveness probe 失败则会触发容器重启。"),
        ("route propagation", "route advertisement", "Which BGP process announces your AWS VPC CIDR prefixes outward to your OCI peer gateway?", "哪一项 BGP 过程负责把你的 AWS VPC CIDR 网段向外宣告给 OCI 对端网关？", "route advertisement", ["route propagation", "encapsulation", "resolution"], "route advertisement 是本端向外宣告网段前缀；route propagation 是把学到的路由自动写入本地子网路由表。"),
        ("deprecated", "decommission", "An old SNMP v2c endpoint is still running for backward compatibility but scheduled for removal next quarter. What is its current status?", "旧版 SNMP v2c 端点目前仍可兼容运行，但已计划下季度下线，它当前属于什么状态？", "deprecated", ["decommissioned", "immutable", "idempotent"], "deprecated 表示已弃用但尚未拆除；decommissioned 表示已彻底下线退役。"),
        ("severity", "blocker", "Which term classifies the technical damage and customer impact level (such as SEV-1 vs SEV-3) of a production outage?", "哪一个术语用于划分生产故障的技术破坏力和客户影响等级（如 SEV-1 与 SEV-3）？", "severity", ["priority", "backlog", "utilization"], "severity 衡量故障或漏洞的技术严重程度（SEV-1~4），而 priority 决定排期修复的先后顺序。"),
        ("symptom", "postmortem", "Elevated 504 timeouts visible to dashboard users are caused by an exhausted DB pool. What do we call the 504 timeouts?", "用户看到的 504 超时是由数据库连接池耗尽引起的，这些 504 超时属于什么？", "symptom", ["root cause", "postmortem", "workaround"], "symptom 是用户和监控表层观察到的故障表象，root cause 才是底层根因。"),
        ("coupling", "cohesion", "In clean microservice design, we aim for high ________ inside each module and low ________ across separate services.", "在整洁微服务设计中，我们追求每个模块内部高____、服务之间低____。", "cohesion / coupling", ["coupling / cohesion", "latency / throughput", "redundancy / resilience"], "经典架构准则：high cohesion（高内聚），low coupling（低耦合）。"),
        ("idempotent", "immutable", "Running the exact same Terraform apply or HTTP PUT call three times produces the exact same end state without duplicates. Which adjective describes this?", "把同一条 Terraform apply 或 HTTP PUT 连续执行三次得到完全相同的结果且不产生重复记录，这叫什么特性？", "idempotent", ["immutable", "intermittent", "implicit"], "idempotent 指重复执行结果不变（幂等）；immutable 指创建后不可原地修改（不可变）。"),
        ("clarify", "elaborate", "The reviewer understands your high-level idea and asks you to add deeper technical details about BGP timers. Which verb fits best?", "评审人已听懂你的大意，希望你就 BGP 计时器补充更深入的技术细节，哪个动词最恰当？", "elaborate", ["clarify", "escalate", "revert"], "elaborate (on) 表示展开补充更多细节；clarify 旨在消除模糊和歧义。"),
        ("explicit", "implicit", "In AWS IAM, an ________ deny rule always overrides any allow policy, whereas missing permissions fall back to an ________ deny.", "在 AWS IAM 中，____拒绝规则永远覆盖允许策略，而未配置权限则默认触发____拒绝。", "explicit / implicit", ["implicit / explicit", "immutable / idempotent", "consistent / applicable"], "explicit deny 是明文写出的显式拒绝，implicit deny 是默认未授权时的隐式拒绝。"),
        ("bandwidth", "throughput", "Our Direct Connect circuit is provisioned at 1 Gbps (maximum link capacity), while actual measured data transfer is 940 Mbps. Which pair matches these two numbers?", "我们的 Direct Connect 专线开通规格是 1 Gbps，实测数据传输速率是 940 Mbps，这两个数字分别对应？", "bandwidth / throughput", ["throughput / latency", "jitter / latency", "utilization / elasticity"], "bandwidth 是理论最大管道宽度，throughput 是实际每秒有效通过的数据吞吐量。"),
        ("latency", "jitter", "Average ping stays at 25 ms, yet consecutive packets swing wildly between 8 ms and 95 ms. What is that irregular variation called?", "平均延迟保持在 25 ms，但连续数据包在 8 ms 和 95 ms 之间剧烈波动，这种不规则变化叫什么？", "jitter", ["throughput", "encapsulation", "resolution"], "jitter 指数据包到达延迟的忽高忽低抖动幅度。"),
        ("replication", "backup retention", "Continuous cross-region copying to Osaka does not protect against an accidental DROP TABLE. What complementary mechanism protects historical snapshots?", "向大阪的持续跨区域复制无法防止误删表，需要哪项互补机制保护历史快照留存？", "backup retention", ["horizontal scaling", "route propagation", "node affinity"], "replication 会同步误删除操作，因此必须搭配受 backup retention 保护的不可变历史备份。"),
        ("workaround", "contingency plan", "A pre-approved Plan B prepared BEFORE a migration window in case cutover fails is called a ________.", "割接开始之前就预先制定并演练好的 Plan B 兜底方案叫什么？", "contingency plan", ["workaround", "postmortem", "technical debt"], "contingency plan 是事前备好的应急预案；workaround 往往是故障发生后采取的临时绕行方案。"),
        ("scope creep", "amendment", "Uncontrolled, unapproved feature additions sneaking into a sprint without adjusting timeline or budget are known as ________.", "未经审批、不调工期和预算就悄悄塞进迭代的失控需求膨胀叫什么？", "scope creep", ["amendment", "backlog", "sign-off"], "scope creep 是失控的需求蔓延；amendment 是经正式签批的条款范围修正案。"),
        ("outstanding", "ahead of schedule", "When a PMO asks 'Are there any outstanding security tickets before sign-off?', what does 'outstanding' mean here?", "当 PMO 问 'Are there any outstanding security tickets before sign-off?' 时，这里的 outstanding 是什么意思？", "Unresolved / still remaining open", ["Exceptionally well written", "Already decommissioned", "Scheduled for next year"], "职场会议中 outstanding issues/tickets 指“尚未解决的遗留事项”，不是“优秀的”！"),
        ("desired state", "reconciliation", "Which term refers to the continuous Kubernetes control loop that heals drift so live pods match Git manifests?", "哪一个术语指 Kubernetes 持续比对现状并消除漂移、使集群收敛至 Git 清单的控制循环？", "reconciliation", ["eviction", "encapsulation", "handover"], "reconciliation（调谐循环）不断比对实际状态与 desired state 并自动纠偏。"),
        ("discrepancy", "anomaly", "A nightly billing check found that DynamoDB totals did not match the audit ledger. What is this unexpected mismatch called?", "每晚计费对账发现 DynamoDB 汇总与审计账本对不上，这种意外不一致叫什么？", "discrepancy", ["anomaly", "severity", "cohesion"], "discrepancy 指两个本应一致的数据源或文档之间出现偏差；anomaly 偏时间序列指标偏离基线。"),
        ("governance", "compliance", "Which term refers to the overarching framework of cloud guardrails, roles, and review policies (rather than audit conformance itself)?", "哪一个术语指企业制定云护栏、权责与评审制度的顶层治理框架（而非合规达标状态本身）？", "governance", ["compliance", "handover", "backlog"], "governance 是制定护栏和制度的治理体系，compliance 是遵守法规标准的合规状态。"),
        ("sidecar", "replica", "A Fluent Bit container running inside the exact same Kubernetes Pod as our Spring Boot app to ship Syslog streams is called a ________.", "与 Spring Boot 应用部署在同一个 Pod 内负责转发 Syslog 的 Fluent Bit 辅助容器叫什么？", "sidecar", ["replica", "manifest", "test fixture"], "同 Pod 共享 localhost 与存储卷的辅助容器叫 sidecar（边车容器）。"),
    ]
    for idx, (w1, w2, p_en, p_zh, correct, dists, expl) in enumerate(distinction_pairs):
        w_obj = word_by_name[w1]
        tested = [w_obj["id"]]
        if w2 in word_by_name:
            tested.append(word_by_name[w2]["id"])
        options, ans = place_options(correct, dists, idx)
        quizzes.append(
            {
                "id": next_id(),
                "listId": w_obj["listId"],
                "categoryId": w_obj["category"],
                "type": "term_distinction",
                "typeZh": "技术术语辨析",
                "mode": "choice",
                "promptEn": p_en,
                "promptZh": p_zh,
                "passage": "",
                "transcript": [],
                "options": options,
                "answer": ans,
                "referenceAnswer": correct,
                "rubric": [],
                "translation": p_zh,
                "explanation": expl,
                "testedWordIds": tested,
                "difficulty": "C1",
            }
        )

    # 6. Listening Comprehension (15 questions with authentic IT spoken transcripts!)
    listening_items = [
        ("proficiency", "list01", "cat01", "Speaker 1: What makes this candidate stand out for our multi-cloud role?\nSpeaker 2: She has hands-on proficiency in Terraform and a strong track record of delivering AWS and OCI platforms.", "What does Speaker 2 emphasize about the candidate?", "第二位说话人强调了候选人的哪一点？", "Her practical skill in Terraform and proven multi-cloud delivery history", ["She prefers manual server setup over Terraform", "She has never worked with OCI before", "She only manages frontend CSS design"], "说话人明确提到 hands-on proficiency in Terraform 与 strong track record of delivering AWS and OCI platforms。"),
        ("blocker", "list01", "cat02", "Speaker 1: Any blockers on the Tokyo EKS rollout today?\nSpeaker 2: Yes, my IAM role lacks KMS key creation rights, so terraform apply is blocked until Security approves.", "Why is Speaker 2 currently blocked?", "第二位说话人目前受阻的原因是什么？", "Missing IAM permissions to create a KMS key", ["The EKS cluster crashed overnight", "GitHub Actions is down globally", "The Osaka VPC CIDR overlapped"], "说话人指出 IAM 角色缺少 KMS 密钥创建权限导致 terraform apply 受阻。"),
        ("behind schedule", "list01", "cat02", "Speaker 1: Are we on track for Friday's VPN cutover?\nSpeaker 2: We are two days behind schedule because the partner firewall rules were delayed, though we have a contingency plan ready.", "What is the current schedule status?", "当前项目进度状态如何？", "Two days behind schedule due to partner firewall delays", ["Two days ahead of schedule", "Cancelled permanently", "Already deployed to production"], "对话中明确说明因合作方防火墙规则延期而落后计划两天（two days behind schedule）。"),
        ("get back to someone", "list01", "cat03", "Speaker 1: Do you know the exact DynamoDB read capacity cost for Osaka?\nSpeaker 2: I do not have the exact figure right in front of me—let me verify and get back to you by 3 p.m.", "What will Speaker 2 do next?", "第二位说话人接下来会怎么做？", "Check the exact figure and respond by 3 p.m.", ["Guess a rough number immediately", "Delete the Osaka DynamoDB table", "Cancel the afternoon stand-up"], "get back to you by 3 p.m. 意为核实准确数字后在下午三点前回复对方。"),
        ("workaround", "list01", "cat03", "Speaker 1: How did you restore Syslog telemetry while FastConnect was degraded?\nSpeaker 2: We routed traffic over our backup IPSec VPN as a temporary workaround and escalated to OCI Support.", "How did the team restore service temporarily?", "团队如何临时恢复了服务？", "By routing traffic through the backup IPSec VPN", ["By shutting down all monitoring dashboards", "By deleting the Syslog logs", "By waiting three days without action"], "团队将流量切到备用 IPSec VPN 作为 temporary workaround 临时恢复。"),
        ("acceptance criteria", "list01", "cat04", "Speaker 1: Is the failover module ready to close in Jira?\nSpeaker 2: Almost—we still need to verify the final acceptance criterion of automatic recovery under sixty seconds.", "What is required before closing the Jira ticket?", "关闭该 Jira 工单前还需要完成什么？", "Confirming automatic failover completes in under 60 seconds", ["Rewriting the UI in another language", "Disabling all automated alerts", "Removing the standby cluster"], "说话人提到需要验证最后一条验收标准（acceptance criterion）：60 秒内自动恢复。"),
        ("trade-off", "list02", "cat05", "Speaker 1: Why did you choose DynamoDB Global Tables instead of synchronous SQL replication between Tokyo and Osaka?\nSpeaker 2: It is an explicit trade-off: we gain low write latency and high throughput while relying on immutable backups for deletion safety.", "What advantage did Speaker 2 prioritize in this trade-off?", "在这项架构权衡中，第二位说话人优先选择了什么优势？", "Low write latency and high throughput", ["Zero network bandwidth cost", "Complex multi-table SQL joins", "Manual overnight copy scripts"], "说话人明确指出权衡结果是换取低写入延迟和高吞吐量。"),
        ("cost optimization", "list02", "cat06", "Speaker 1: How did we reduce monthly AWS spend by twenty-eight percent?\nSpeaker 2: Mainly through right-sizing underutilized staging nodes and moving cold Syslog archives to S3 Infrequent Access.", "Which actions drove the cloud cost optimization?", "哪些举措推动了此次云成本优化？", "Right-sizing low-utilization staging nodes and tiering cold logs to S3 IA", ["Turning off production KMS encryption", "Removing multi-AZ database redundancy", "Stopping automated backups"], "通过调优低利用率预发节点规格和将冷日志分层至 S3 低频层实现降本。"),
        ("encapsulation", "list02", "cat07", "Speaker 1: Pings pass over the VPN, so why are TLS handshakes timing out?\nSpeaker 2: IPSec encapsulation adds header overhead, causing 1500-byte certificate packets to fragment and drop.", "What caused the TLS handshakes to fail over the VPN?", "是什么导致 VPN 上的 TLS 握手失败？", "Extra header bytes from IPSec encapsulation exceeding the tunnel MTU", ["An expired domain name", "A typo in the React frontend", "Missing Kubernetes node labels"], "IPSec 封装增加了包头字节，导致 1500 字节的证书包超限被丢弃。"),
        ("resolution", "list02", "cat07", "Speaker 1: Why is AWS Lambda throwing NXDOMAIN for our OCI internal collector?\nSpeaker 2: Private DNS resolution failed because the Route 53 forwarding rule pointed to an old staging listener IP.", "What broke private DNS resolution?", "是什么破坏了私有 DNS 解析？", "The Route 53 forwarding rule pointed to an outdated listener IP", ["Lambda ran out of memory", "The TLS certificate expired", "The DynamoDB table was deleted"], "Route 53 转发规则指向了旧的预发监听 IP，导致私有域名解析失败。"),
        ("node affinity", "list02", "cat08", "Speaker 1: Why is the new Go collector pod stuck in Pending state?\nSpeaker 2: Its node affinity manifest asks for label telemetry-highmem, while the OKE nodes are labeled highmem.", "Why could the Kubernetes scheduler not place the pod?", "为什么 Kubernetes 调度器无法调度该 Pod？", "The pod's node affinity label did not match any worker node label", ["The container image did not exist", "The node disk was completely full", "The pod failed its liveness probe"], "清单中的 node affinity 标签与节点实际标签不匹配，导致 Pod 卡在 Pending。"),
        ("graceful shutdown", "list03", "cat08", "Speaker 1: How did we eliminate those brief 502 errors during rolling deployments?\nSpeaker 2: We added a preStop hook and enabled SIGTERM graceful shutdown so pods finish in-flight requests before exiting.", "What eliminated the 502 errors during rolling updates?", "是什么消除了滚动升级期间的 502 错误？", "Adding a preStop hook and SIGTERM graceful shutdown", ["Doubling the database storage size", "Disabling readiness probes", "Using manual SSH restarts"], "配置 preStop 钩子和 SIGTERM 优雅停机让在途请求排空后再退出。"),
        ("revert", "list03", "cat09", "Speaker 1: Error rates spiked right after the 2 p.m. release—should we debug live?\nSpeaker 2: No, let us revert the pull request immediately to restore service, then reproduce the bug in staging.", "What action does Speaker 2 recommend first?", "第二位说话人建议优先采取什么行动？", "Immediately revert the release to restore customer service", ["SSH into production to edit files live", "Wait until tomorrow's stand-up", "Silence all PagerDuty alerts"], "先回退版本（revert）快速止血恢复业务，再去预发复现排查。"),
        ("correlate", "list03", "cat11", "Speaker 1: Did the Go release cause the latency spike?\nSpeaker 2: When we correlated traces with network metrics, the Go pod took only 5 ms—the delay came from OCI optical packet loss.", "What did correlating traces and network metrics prove?", "将追踪与网络指标关联分析后证实了什么？", "The latency came from OCI optical packet loss rather than the Go release", ["The Go release had a memory leak", "DynamoDB was completely offline", "No latency spike occurred"], "关联追踪和网络指标排除了 Go 发布嫌疑，锁定 OCI 光路丢包。"),
        ("scope creep", "list03", "cat12", "Speaker 1: The client asked to add Azure Sentinel monitoring two weeks before go-live.\nSpeaker 2: Let us prevent scope creep by proposing a formal Phase 2 amendment right after launch.", "How does Speaker 2 propose handling the late request?", "第二位说话人建议如何处理这个临门一脚的新需求？", "Defer it cleanly into a formal Phase 2 amendment", ["Skip regression testing to squeeze it in", "Ignore the client's email", "Cancel the AWS and OCI launch"], "通过正式二期修正案（Phase 2 amendment）承接需求，防止一期需求蔓延。"),
    ]
    for idx, (w_key, lid, cid, transcript_raw, p_en, p_zh, correct, dists, expl) in enumerate(listening_items):
        w_obj = word_by_name[w_key]
        lines = []
        for raw_line in transcript_raw.split("\n"):
            spk = "1" if raw_line.startswith("Speaker 1:") else "2"
            body = raw_line.split(":", 1)[1].strip()
            lines.append({"speaker": spk, "en": body, "zh": expl if spk == "2" else p_zh})
        options, ans = place_options(correct, dists, idx)
        quizzes.append(
            {
                "id": next_id(),
                "listId": lid,
                "categoryId": cid,
                "type": "listening_comprehension",
                "typeZh": "听力理解",
                "mode": "choice",
                "promptEn": p_en,
                "promptZh": p_zh,
                "passage": "",
                "transcript": lines,
                "options": options,
                "answer": ans,
                "referenceAnswer": correct,
                "rubric": [],
                "translation": p_zh,
                "explanation": expl,
                "testedWordIds": [w_obj["id"]],
                "difficulty": "B2",
            }
        )

    # 7. Workplace Meeting Comprehension (10 questions)
    meeting_comp_items = [
        ("minutes", "list01", "cat02", "At the end of the architecture review, Hannah said: 'Thanks everyone—I will circulate the minutes with tagged action items in Confluence before 5 p.m.'", "What will Hannah share before 5 p.m.?", "汉娜下午五点前会分享什么？", "The written meeting summary and assigned follow-up tasks", ["A brand-new Terraform repository", "The raw 60-minute audio file only", "A list of deprecated Docker images"], "minutes 是会议纪要，action items 是带负责人的待办行动项。"),
        ("align", "list01", "cat03", "Kenji opened the call: 'Let us align on the EventBridge payload schema today so Java and React teams do not diverge during Sprint 3.'", "What is the main objective of Kenji's meeting?", "健二召开这次会议的主要目标是？", "Ensuring backend and frontend teams agree on the same event schema", ["Replacing React with Vue immediately", "Deleting EventBridge from AWS", "Postponing Sprint 3 indefinitely"], "align on the schema 意为就事件数据结构达成一致，避免两边走偏（diverge）。"),
        ("facilitate", "list01", "cat03", "Elena noted: 'Kenji facilitated a blameless postmortem where every attendee felt comfortable raising concerns about our monitoring thresholds.'", "How did Kenji contribute to the postmortem?", "健二在复盘会中发挥了什么作用？", "He guided a constructive discussion where everyone spoke openly about system gaps", ["He blamed the on-call engineer publicly", "He cancelled the monitoring alerts", "He skipped inviting the SRE team"], "facilitate 指高效引导会议，使参会者敢于坦诚提出系统改进担忧。"),
        ("assumption", "list02", "cat04", "During the RFC walkthrough, Priya warned: 'Our capacity chart relies on the implicit assumption that alert bursts stay below 5,000 events per second.'", "What risk did Priya point out?", "普里娅指出了什么风险？", "The capacity chart depends on an unverified traffic ceiling assumption", ["The chart colors are hard to read", "The team has too many servers", "SNMP is deprecated in Tokyo"], "她指出了容量图背后隐藏着一个未明言的流量上限假设（implicit assumption）。"),
        ("bottleneck analysis", "list02", "cat05", "Marcus reported: 'Our CI bottleneck analysis showed Docker image builds—not unit tests—consumed 70% of pipeline time.'", "Where should the team focus first to speed up CI?", "团队应该最先聚焦优化哪一环来给 CI 提速？", "Optimizing Docker image build caching", ["Deleting all unit tests", "Buying larger developer monitors", "Disabling GitHub Actions completely"], "瓶颈分析显示 70% 时间耗在 Docker 镜像构建上，因此应优先优化构建缓存。"),
        ("managed service", "list02", "cat06", "Elena concluded: 'Given our small SRE headcount, leveraging managed services like EKS, DynamoDB, and KMS is the clearest path to high maintainability.'", "Why did Elena favor managed services?", "埃琳娜为什么倾向采用云托管服务？", "They reduce operational toil and improve maintainability for a lean team", ["They eliminate all cloud costs permanently", "They require self-patching every Linux kernel", "They remove the need for IAM security"], "托管服务减轻精干 SRE 团队的运维负担并提升可维护性。"),
        ("bidirectional", "list02", "cat07", "Priya updated the channel: 'Direct Connect and FastConnect now pass bidirectional TCP and DNS checks at 9 ms RTT—ready for staging pods.'", "What did Priya confirm in her status update?", "普里娅在状态同步中确认了什么？", "Both directions of cross-cloud TCP and DNS traffic work with 9 ms latency", ["Only outbound traffic from AWS works", "DNS resolution is still broken", "Latency is over 900 ms"], "bidirectional 表示双向连通均已验证畅通。"),
        ("eviction", "list03", "cat08", "Marcus explained in stand-up: 'Leftover debug logs in the Fluent Bit sidecar triggered DiskPressure pod evictions on two staging nodes.'", "What triggered the Kubernetes pod evictions?", "是什么触发了 Kubernetes Pod 驱逐？", "Excessive debug logs filling node ephemeral disk space", ["A missing DNS forwarding rule", "Too many React users logging in", "An expired SSL certificate"], "边车容器遗留的 debug 日志写满节点磁盘，触发了 DiskPressure 驱逐。"),
        ("remediate", "list03", "cat11", "Hannah asked in the steering call: 'Can we remediate the overly broad staging IAM role before Wednesday's security sign-off?'", "What is Hannah asking the team to complete by Wednesday?", "汉娜希望团队在周三前完成什么？", "Tighten and fix the staging IAM permissions to pass security review", ["Ignore the security audit finding", "Grant admin access to every developer", "Delay sign-off by two months"], "remediate 指整改修复安全或合规配置缺陷。"),
        ("handover", "list03", "cat12", "Before closing the launch readiness call, Kenji confirmed: 'We finished the two-week handover with Osaka SRE, and every escalation runbook is verified.'", "What milestone did Kenji confirm?", "健二确认完成了哪项里程碑？", "Operational knowledge and verified runbooks have been transferred to Osaka SRE", ["The project was cancelled before launch", "All runbooks were deleted", "Osaka SRE refused to join on-call"], "structured handover 意味着运维手册与值班职责已平稳移交。"),
    ]
    for idx, (w_key, lid, cid, passage, p_en, p_zh, correct, dists, expl) in enumerate(meeting_comp_items):
        w_obj = word_by_name[w_key]
        options, ans = place_options(correct, dists, idx)
        quizzes.append(
            {
                "id": next_id(),
                "listId": lid,
                "categoryId": cid,
                "type": "meeting_comprehension",
                "typeZh": "工作会议理解",
                "mode": "choice",
                "promptEn": p_en,
                "promptZh": p_zh,
                "passage": passage,
                "transcript": [],
                "options": options,
                "answer": ans,
                "referenceAnswer": correct,
                "rubric": [],
                "translation": p_zh,
                "explanation": expl,
                "testedWordIds": [w_obj["id"]],
                "difficulty": "B2",
            }
        )

    # 8. Sentence Translation (15 choice questions with natural IT workplace translations)
    translation_words = [
        "ownership", "take the lead", "bring up", "walk through", "take into account",
        "prerequisite", "loosely coupled", "horizontal scaling", "provision", "failover",
        "route propagation", "orchestration", "reconciliation", "prevent recurrence", "lessons learned",
    ]
    for idx, wk in enumerate(translation_words):
        w_obj = word_by_name[wk]
        ex_en, ex_zh, _ = w_obj["examples"][1]
        # Build 3 plausible but clearly inaccurate distractors from other words' examples
        dists = pick_distractors(w_obj, words, lambda x: x["examples"][1][0], idx * 5 + 7)
        options, ans = place_options(ex_en, dists, idx)
        quizzes.append(
            {
                "id": next_id(),
                "listId": w_obj["listId"],
                "categoryId": w_obj["category"],
                "type": "sentence_translation",
                "typeZh": "英文句子翻译",
                "mode": "choice",
                "promptEn": f"Choose the most accurate, natural IT English translation for:\n「{ex_zh}」",
                "promptZh": f"请选择以下 IT 职场中文句子最准确地道的英文翻译：「{ex_zh}」",
                "passage": "",
                "transcript": [],
                "options": options,
                "answer": ans,
                "referenceAnswer": ex_en,
                "rubric": [],
                "translation": ex_zh,
                "explanation": f"参考译文：{ex_en}。核心词汇为 “{w_obj['word']}”（{w_obj['meaning']}）。",
                "testedWordIds": [w_obj["id"]],
                "difficulty": "B2",
            }
        )

    # 9. Open-ended Technical Interview Response (10 questions — rubric-based, NOT verbatim!)
    for idx, item in enumerate(INTERVIEW_QUESTIONS_RAW[:10]):
        role, topic, q_en, q_zh, short_en, _, ans_zh, t_words, _, _, tips, _, _ = item
        w_ids = [word_by_name[tw]["id"] for tw in t_words if tw in word_by_name]
        lead_w = word_by_name[t_words[0]]
        quizzes.append(
            {
                "id": next_id(),
                "listId": lead_w["listId"],
                "categoryId": lead_w["category"],
                "type": "interview_response",
                "typeZh": "技术面试回答（开放口语/写作）",
                "mode": "open",
                "promptEn": f"[{role}] {q_en}",
                "promptZh": f"【{role} · {topic}】{q_zh}",
                "passage": "",
                "transcript": [],
                "options": [],
                "answer": -1,
                "referenceAnswer": short_en,
                "rubric": [
                    f"自然融入至少 2 个目标核心表达：{', '.join(t_words[:4])}",
                    "结构清晰（结论先行 + 架构/工程细节 + 权衡或结果），不要求逐字背诵参考答案",
                    tips[0],
                ],
                "translation": ans_zh,
                "explanation": "开放式面试回答不要求逐字复述参考答案，重点检查是否用准确的技术术语清晰表达个人工程思路与权衡。",
                "testedWordIds": w_ids,
                "difficulty": "C1",
            }
        )

    # 10. Open-ended Incident Handling Explanation (10 questions — rubric-based, NOT verbatim!)
    incident_open_prompts = [
        ("symptom", ["symptom", "correlate", "trace", "remediate"], "During a Sev-1 bridge, explain why restarting pods only hides the symptom and how you will locate the real root cause.", "在 Sev-1 故障桥上，用英语解释为什么重启 Pod 只是掩盖表象，以及你将如何定位真正根因。", "Restarting pods only relieves the symptom temporarily. Let us correlate latency metrics with recent deployments and inspect OpenTelemetry traces to find and remediate the actual root cause.", "说明区分表象与根因的必要性；清晰给出关联指标与链路追踪排查步骤。"),
        ("intermittent", ["intermittent", "jitter", "failover", "workaround"], "Explain to an executive why an intermittent FastConnect packet loss caused timeouts and how your VPN workaround stabilized service.", "向高管用英语解释为什么 FastConnect 间歇性丢包引发了超时，以及 VPN 临时方案如何稳住了业务。", "A degraded optical link caused intermittent packet loss and high jitter even though BGP stayed up. We failed over traffic to our backup IPSec VPN as a temporary workaround and restored normal latency immediately.", "通俗说明灰色故障/间歇丢包现象；点出 VPN 切换止血结果。"),
        ("eviction", ["eviction", "sidecar", "threshold", "prevent recurrence"], "Brief the SRE team on why staging pods suffered DiskPressure eviction and what guardrails will prevent recurrence.", "向 SRE 团队用英语简报预发 Pod 遭遇磁盘压力驱逐的原因，以及防止复发的护栏措施。", "Verbose debug logs in the Fluent Bit sidecar filled ephemeral storage and crossed kubelet's eviction threshold. We fixed log rotation, added explicit storage limits, and set earlier disk alerts to prevent recurrence.", "点明边车日志撑爆临时存储的根因；列出具体的防复发护栏。"),
        ("readiness probe", ["readiness probe", "liveness probe", "graceful shutdown"], "Explain in a postmortem why misconfigured probes caused CrashLoopBackOff and 502 errors during rolling updates.", "在复盘会上用英语解释探针配置不当为何引发 CrashLoopBackOff 和滚动更新 502 错误。", "Pointing the liveness probe at a downstream DB check caused cascading restarts, while missing preStop graceful shutdown dropped in-flight requests. Separating readiness from liveness probes and draining connections cleanly resolved both issues.", "清晰区分就绪探针与存活探针；说明优雅停机如何消除 502。"),
        ("route propagation", ["route propagation", "route advertisement", "bidirectional"], "Summarize how you debugged one-way packet timeouts between AWS Tokyo VPC and OCI Osaka VCN.", "用英语总结你是如何排查并解决 AWS 东京 VPC 与 OCI 大阪 VCN 之间单向通不通的问题的。", "We traced the traffic flow and found two gaps: missing route propagation on the EKS subnet route table and an incomplete BGP route advertisement prefix. Fixing both in Terraform restored clean bidirectional connectivity.", "明确指出路由传播和路由宣告两处遗漏；强调通过 Terraform 修复并验证双向连通。"),
        ("encapsulation", ["encapsulation", "handshake", "remediate"], "Explain to backend developers why TCP pings worked over IPSec VPN while HTTPS TLS handshakes timed out.", "向后端开发者用英语解释为何 IPSec VPN 上 TCP ping 能通而 HTTPS TLS 握手超时。", "IPSec encapsulation adds header overhead, so small pings pass while larger TLS handshake certificate packets exceed MTU and drop silently. Clamping TCP MSS and lowering tunnel MTU to 1400 remediated the timeouts.", "准确解释封装开销与 MTU 分片因果；给出 MSS/MTU 修复方案。"),
        ("revert", ["revert", "immutable", "reproduce", "regression testing"], "Justify your decision to immediately revert a faulty production deployment instead of hot-patching live.", "用英语说明你为什么决定立刻回退异常生产版本，而不是在线热修补丁。", "Customer recovery comes first. Because our builds are immutable, reverting the commit restored production in two minutes; we can now safely reproduce the bug in staging and add regression testing before rolling forward.", "体现先恢复业务、坚守不可变镜像、回预发复现并补回归测试的严谨思维。"),
        ("postmortem", ["postmortem", "action item", "escalate", "prevent recurrence"], "Close a blameless postmortem meeting by summarizing two key preventive action items and escalation improvements.", "用英语为一次无指责复盘会做总结，概述两条关键防复发行动项和升级路径改进。", "In this blameless postmortem, our goal is stronger guardrails, not blame. Our two action items to prevent recurrence are adding jittered retries in Lambda and automating earlier escalation when packet loss exceeds 0.5 percent.", "传达对事不对人的复盘原则；明确可落地的系统改进行动项。"),
        ("bottleneck", ["bottleneck", "throughput", "utilization", "latency"], "Explain why scaling web pods did not fix outbound latency and how bottleneck analysis revealed the real culprit.", "用英语解释为什么扩容 Web Pod 没有改善出站延迟，以及瓶颈分析如何揭示真正元凶。", "Adding web replicas increased contention on our single NAT gateway port table—that was the real bottleneck, not pod CPU utilization. Moving to per-AZ NAT gateways restored peak throughput and low p99 latency.", "用实证逻辑说明扩容非瓶颈层无效；点出真正瓶颈与解决效果。"),
        ("handover", ["handover", "status update", "workaround", "anomaly"], "Give a crisp 30-second shift handover briefing to the incoming SRE taking over monitoring after a stabilized outage.", "做一次 30 秒的值班交接英文简报，把已趋于稳定的故障现状移交给下一班 SRE。", "Quick handover status update: Tokyo alert latency has been steady under 70 ms for two hours. Cross-cloud traffic remains on our IPSec VPN workaround while OCI replaces the Osaka transceiver—please watch for any packet-loss anomaly and keep the escalated vendor ticket updated.", "包含当前健康指标、生效中的临时方案、以及交接班需重点盯防的异常点。"),
    ]
    for idx, (wk, t_words, p_en, p_zh, ref_ans, rubric_tip) in enumerate(incident_open_prompts):
        w_obj = word_by_name[wk]
        w_ids = [word_by_name[tw]["id"] for tw in t_words if tw in word_by_name]
        quizzes.append(
            {
                "id": next_id(),
                "listId": w_obj["listId"],
                "categoryId": w_obj["category"],
                "type": "incident_explanation",
                "typeZh": "故障处理说明（开放口语/写作）",
                "mode": "open",
                "promptEn": p_en,
                "promptZh": p_zh,
                "passage": "",
                "transcript": [],
                "options": [],
                "answer": -1,
                "referenceAnswer": ref_ans,
                "rubric": [
                    f"至少自然运用 2 个目标术语：{', '.join(t_words)}",
                    rubric_tip,
                    "表达清晰冷静、因果明确即可，不要求与参考回答逐字一致",
                ],
                "translation": p_zh,
                "explanation": "开放式故障说明题重点训练生产排障时的英文结构化口头汇报能力（现象 → 根因 → 止血 → 防复发）。",
                "testedWordIds": w_ids,
                "difficulty": "C1",
            }
        )

    return quizzes


def build_structured_scenarios_for_list(
    list_id: str,
    list_words: list[dict[str, Any]],
    all_dialogues: list[dict[str, Any]],
    word_patterns: dict[str, list[re.Pattern[str]]],
) -> list[dict[str, Any]]:
    """Build 7 rich structured IT workplace scenarios per list (matching schemas/learning.schema.json
    and Section 9: background, roles, dialogue, Chinese translation, target words, key expressions,
    technical notes, comprehension questions & answers, imagePending: true)."""
    # Partition list_words into 7 buckets matching the 7 IT scenario types
    buckets: list[list[dict[str, Any]]] = [[] for _ in range(7)]
    for i, w in enumerate(list_words):
        buckets[i % 7].append(w)

    scenarios = []
    for s_idx, (sc_en, sc_zh) in enumerate(SEVEN_SCENARIO_TYPES):
        bucket = buckets[s_idx]
        lines = []
        notes = []
        for l_idx, w in enumerate(bucket):
            # Pick the best matching example sentence from the word's 3 examples
            chosen = w["examples"][l_idx % len(w["examples"])]
            spk = "1" if l_idx % 2 == 0 else "2"
            # Compute actual matched wordIds in this English sentence
            matched_ids = [
                lw["id"]
                for lw in list_words
                if match_word_in_text(word_patterns[lw["id"]], chosen[0])
            ]
            if w["id"] not in matched_ids:
                matched_ids.insert(0, w["id"])
            lines.append(
                {
                    "id": f"{list_id}-sc{s_idx+1}-l{l_idx+1}",
                    "speaker": spk,
                    "en": chosen[0],
                    "zh": chosen[1],
                    "wordIds": matched_ids,
                    "scene": f"{sc_zh} · {w['collocations'][0][0]}",
                }
            )
            notes.append(
                {
                    "wordId": w["id"],
                    "text": f"【{w['collocations'][0][0]}（{w['collocations'][0][1]}）】{w['tech_bg']}",
                }
            )

        lead = bucket[0]
        second = bucket[min(1, len(bucket) - 1)]
        questions = [
            {
                "prompt": f"In this {sc_en} scenario, what does \"{lead['word']}\" refer to?",
                "options": [
                    lead["meaning"],
                    second["meaning"] if second["meaning"] != lead["meaning"] else "手动重启测试机",
                    "静态网页排版样式",
                    "个人休假审批流程",
                ],
                "answer": 0,
                "explanation": f"在本场景中，{lead['word']} 意为“{lead['meaning']}”。{lead['tech_bg']}",
            }
        ]

        scenarios.append(
            {
                "id": f"{list_id}-sc{s_idx+1}",
                "title": f"{sc_zh} ({sc_en})",
                "kind": sc_en,
                "imagePending": True,
                "lines": lines,
                "notes": notes,
                "questions": questions,
            }
        )
    return scenarios


def build_memory_texts(list_words: list[dict[str, Any]]) -> dict[str, str]:
    """Generate listening.txt, roots.txt, dialogue.txt, and scenarios.txt compatible with Speaker 1/2 parsers."""
    listening_lines: list[str] = []
    roots_lines: list[str] = []
    dialogue_lines: list[str] = []
    scenarios_lines: list[str] = []

    for w in list_words:
        word = w["word"]
        ipa_uk = w["ipa_uk"]
        ipa_us = w["ipa_us"]
        pos = w["pos"]
        meaning = w["meaning"]
        c0_en, c0_zh = w["collocations"][0]
        c1_en, c1_zh = w["collocations"][1]
        c2_en, c2_zh = w["collocations"][2]
        ex0_en, ex0_zh, _ = w["examples"][0]

        # 1. listening.txt (strict 5-line Speaker 1/1/2/2/1 format parsed by parseListening!)
        # Includes word, UK/US IPA, ZH meaning, collocations, IT workplace example, AND active recall prompt!
        listening_lines.extend(
            [
                f"Speaker 1: {ipa_uk} ,{ipa_us}",
                f'Speaker 1: "{word}","{word}","{word}"',
                f"Speaker 2: {pos}，{meaning}。常用搭配：{c0_en}（{c0_zh}）；{c1_en}（{c1_zh}）。",
                f"Speaker 2: 主动回忆请用英文表达：{ex0_zh}",
                f"Speaker 1: {ex0_en}",
            ]
        )

        # 2. roots.txt (strict 3-line Speaker 1/1/2 format parsed by parseRoots!)
        parts_desc = "、".join(f"{p['text']}（{p['meaning']}）" for p in w["roots"]["parts"])
        relatives = "、".join(w["roots"]["relatives"][:3])
        inflect_text = "、".join(w["inflections"][:3])
        if any(p["kind"] != "whole" for p in w["roots"]["parts"]):
            morph_sent = f"构词拆解：{parts_desc}。{w['roots']['etymology']}"
        else:
            morph_sent = f"整词与语义组合：{parts_desc}。{w['roots']['etymology']}"
        roots_expl = (
            f"{pos}，{meaning}。{morph_sent}"
            f"相关词有 {relatives}，常见词形 {inflect_text}。"
            f"常用搭配：{c0_en}（{c0_zh}）。可以联想：{w['mnemonic']}"
        )
        roots_lines.extend(
            [
                f"Speaker 1: {ipa_us}",
                f'Speaker 1: "{word}"',
                f"Speaker 2: {roots_expl}",
            ]
        )

        # 3. dialogue.txt (strict 8-line Speaker 1/1/2/2/1/2/1/1 format parsed by parseDialogue!)
        clean_ipa = ipa_us.strip("/")
        short_q_zh = f"你在 IT 工作中怎么用“{word}”？ / {c0_zh}。"
        short_q_en = f"How do we apply {word} here?"
        # Craft crisp <=7-word natural answer containing the exact target word
        short_a_en = f"We {c0_en}." if not c0_en.lower().startswith(("a ", "an ", "the ", "on ", "behind ", "ahead ", "where ", "not ", "to ", "in ", "just ", "high ", "low ", "key ", "core ", "peak ", "p99 ", "daily ", "meeting ", "cloud ", "cross-", "network ", "pod ", "read ", "HTTP ", "BGP ", "TCP ", "TLS ", "DNS ", "CPU ", "automated ", "explicit ", "implicit ", "deprecated ", "temporary ", "formal ", "regulatory ", "smooth ", "proven ", "strong ", "solid ", "technical ", "hands-on ", "end-to-end ", "clear ", "measurable ", "proudest ", "executive ", "incident ", "hourly ", "optional ", "backward ", "long-term ", "plugin ", "sustained ", "round-trip ", "database ", "cost-", "loosely ", "horizontal ", "production ", "containerized ", "fully ", "automatic ", "asynchronous ", "dedicated ", "dynamic ", "private ", "east-west ", "north-south ", "container ", "workflow ", "required ", "preferred ", "disk-", "reconciliation ", "sidecar ", "Kubernetes ", "graceful ", "idempotent ", "immutable ", "reproducible ", "reusable ", "minimal ", "data ", "severity ", "observed ", "intermittent ", "anomaly ", "alert ", "distributed ", "stack ", "correlation ", "remediation ", "escalation ", "blameless ", "engineering ", "cutover ", "backlog ", "pipeline ", "security ", "cloud ")) else f"Focus on {c0_en}."
        # Keep answer strictly <= 7 words and guaranteed containing the word
        if word.lower() not in short_a_en.lower():
            short_a_en = f"Focus on {word} today."
        ans_tokens = re.findall(r"[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*", short_a_en)
        if len(ans_tokens) > 7:
            short_a_en = f"Focus on {word} today."
        dialogue_lines.extend(
            [
                f"Speaker 1: [{clean_ipa}]",
                f'Speaker 1: "{word}"',
                f"Speaker 2: {meaning}",
                f"Speaker 2: {c0_zh}；{c1_zh}；{c2_zh}",
                f"Speaker 1: {c0_en}; {c1_en}; {c2_en}",
                f"Speaker 2: {short_q_zh}",
                f"Speaker 1: {short_q_en}",
                f"Speaker 1: {short_a_en}",
            ]
        )

        # 4. scenarios.txt (IT multi-scenario format: 2 intro lines + 3 distinct authentic IT scenes × 4 lines = 14 lines per word!)
        scenarios_lines.extend(
            [
                f'Speaker 1: "{word}"',
                f"Speaker 2: {pos} {meaning}。",
            ]
        )
        scene_nums = ["一", "二", "三"]
        for s_i, (ex_en, ex_zh, ctx) in enumerate(w["examples"][:3]):
            scenarios_lines.extend(
                [
                    f"Speaker 2: 场景{scene_nums[s_i]}：{ctx}，IT 职场实战语境。",
                    f"Speaker 1: {ex_en}",
                    f"Speaker 2: {ex_zh}",
                    f"Speaker 1: {ex_en}",
                ]
            )

    return {
        "listening.txt": "\n".join(listening_lines),
        "roots.txt": "\n".join(roots_lines),
        "dialogue.txt": "\n".join(dialogue_lines),
        "scenarios.txt": "\n".join(scenarios_lines),
    }


def write_excel_master(words: list[dict[str, Any]], path: Path) -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = "IT_Vocabulary_135"
    headers = [
        "ID", "List", "Category", "Word", "POS", "IPA_UK", "IPA_US",
        "Meaning_ZH", "Definition_EN", "Priority",
        "Collocation_1_EN", "Collocation_1_ZH",
        "Collocation_2_EN", "Collocation_2_ZH",
        "Collocation_3_EN", "Collocation_3_ZH",
        "Example_1_EN", "Example_1_ZH",
        "Example_2_EN", "Example_2_ZH",
        "Example_3_EN", "Example_3_ZH",
        "Mnemonic", "Tech_Background", "Image_Prompt",
    ]
    ws.append(headers)
    header_fill = PatternFill(start_color="0F2B46", end_color="0F2B46", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    for w in words:
        ws.append(
            [
                w["id"], w["listId"], CAT_MAP[w["category"]][2], w["word"], w["pos"],
                w["ipa_uk"], w["ipa_us"], w["meaning"], w["en_def"], w["priority"],
                w["collocations"][0][0], w["collocations"][0][1],
                w["collocations"][1][0], w["collocations"][1][1],
                w["collocations"][2][0], w["collocations"][2][1],
                w["examples"][0][0], w["examples"][0][1],
                w["examples"][1][0], w["examples"][1][1],
                w["examples"][2][0], w["examples"][2][1],
                w["mnemonic"], w["tech_bg"], w["image_prompt"],
            ]
        )
    path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(path)


def main() -> None:
    raw_words = WORDS_PART1 + WORDS_PART2A + WORDS_PART2B + WORDS_PART3
    assert len(raw_words) == 135, f"Expected 135 core words, got {len(raw_words)}"

    # Assign canonical IDs (v000001..v000135), listId (50/50/35), and deterministic sourceKey
    words: list[dict[str, Any]] = []
    for i, item in enumerate(raw_words):
        w = dict(item)
        w["id"] = f"v{i + 1:06d}"
        w["listId"] = "list01" if i < 50 else "list02" if i < 100 else "list03"
        w["sourceKey"] = stable_source_key(w["word"], w["category"])
        words.append(w)

    from image_checks import preserved_images
    pictures = preserved_images(ROOT, words)
    word_by_name = {w["word"]: w for w in words}
    word_patterns = {w["id"]: build_word_patterns(w) for w in words}

    # 1. Study Plan (28 days)
    study_plan, word_day_map = assign_study_plan(words)
    write_json(ROOT / "public/data/it/study-plan.json", study_plan)

    # 2. Categories
    categories_out = []
    for cid, code, name_en, name_zh, week, desc in CATEGORIES:
        wids = [w["id"] for w in words if w["category"] == cid]
        categories_out.append(
            {
                "id": cid,
                "code": code,
                "nameEn": name_en,
                "nameZh": name_zh,
                "week": week,
                "description": desc,
                "count": len(wids),
                "wordIds": wids,
            }
        )
    write_json(ROOT / "public/data/it/categories.json", {"schemaVersion": 1, "total": 135, "categories": categories_out})

    # 3. Dialogues (10 episodes, 420 lines, genuine wordId matching on every English line!)
    raw_eps = DIALOGUES_EP1_5 + DIALOGUES_EP6_10
    dialogues_full = []
    word_to_dialogues: dict[str, set[str]] = {w["id"]: set() for w in words}

    for ep in raw_eps:
        ep_lines = []
        for idx, (spk, en, zh) in enumerate(ep["lines"]):
            matched = [w["id"] for w in words if match_word_in_text(word_patterns[w["id"]], en)]
            for wid in matched:
                word_to_dialogues[wid].add(ep["id"])
            ep_lines.append(
                {
                    "id": f"{ep['id']}-l{idx + 1:02d}",
                    "speaker": spk,
                    "en": en,
                    "zh": zh,
                    "wordIds": matched,
                }
            )
        dialogues_full.append(
            {
                "id": ep["id"],
                "episode": ep["episode"],
                "listId": ep["listId"],
                "title": ep["title"],
                "setting": ep["setting"],
                "characters": ep["characters"],
                "lines": ep_lines,
            }
        )
    write_json(
        ROOT / "public/data/it/dialogues.json",
        {
            "schemaVersion": 1,
            "episodeCount": len(dialogues_full),
            "totalLines": sum(len(d["lines"]) for d in dialogues_full),
            "episodes": dialogues_full,
        },
    )

    # 4. Interviews (54 questions)
    interviews_out = []
    word_to_interviews: dict[str, set[str]] = {w["id"]: set() for w in words}
    for idx, row in enumerate(INTERVIEW_QUESTIONS_RAW):
        (
            role, topic, q_en, q_zh, short_en, det_en, ans_zh,
            t_words, colls, followups, tips, mistakes, note,
        ) = row
        iid = f"int-{idx + 1:03d}"
        # Combine explicit target words + any matched in detailed answer
        wids = []
        for tw in t_words:
            if tw in word_by_name and word_by_name[tw]["id"] not in wids:
                wids.append(word_by_name[tw]["id"])
        for wid in wids:
            word_to_interviews[wid].add(iid)
        tips_list = list(tips)
        if len(tips_list) < 2:
            tips_list.append(
                f"在 {role} 面试回答中，先给出一句话架构/行动结论，再补充具体约束、权衡与验证结果。"
            )
        followups_list = [{"en": e, "zh": z} for e, z in followups]
        if len(followups_list) < 2:
            followups_list.append(
                {
                    "en": f"How would you validate the trade-offs and monitor production health for this {topic} scenario?",
                    "zh": f"在这个“{topic}”场景中，你如何验证方案权衡并监控生产健康度？",
                }
            )
        interviews_out.append(
            {
                "id": iid,
                "role": role,
                "topic": topic,
                "questionEn": q_en,
                "questionZh": q_zh,
                "shortAnswerEn": short_en,
                "detailedAnswerEn": det_en,
                "answerZh": ans_zh,
                "targetWordIds": wids,
                "coreCollocations": [{"en": e, "zh": z} for e, z in colls],
                "followUps": followups_list,
                "tips": tips_list,
                "commonMistakes": mistakes,
                "customizableNote": note,
            }
        )
    write_json(
        ROOT / "public/data/it/interviews.json",
        {"schemaVersion": 1, "total": len(interviews_out), "items": interviews_out},
    )

    # 5. Meetings (50 tasks)
    meetings_out = []
    word_to_meetings: dict[str, set[str]] = {w["id"]: set() for w in words}
    for idx, row in enumerate(MEETING_TASKS_RAW):
        (
            t_type, t_zh, title_en, title_zh, ctx, your_role, partner_role,
            p_en, p_zh, r_en, r_zh, t_words, exprs, checklist,
        ) = row
        mid = f"mtg-{idx + 1:03d}"
        wids = []
        for tw in t_words:
            if tw in word_by_name and word_by_name[tw]["id"] not in wids:
                wids.append(word_by_name[tw]["id"])
        for wid in wids:
            word_to_meetings[wid].add(mid)
        meetings_out.append(
            {
                "id": mid,
                "taskType": t_type,
                "taskTypeZh": t_zh,
                "titleEn": title_en,
                "titleZh": title_zh,
                "context": ctx,
                "yourRole": your_role,
                "partnerRole": partner_role,
                "partnerPromptEn": p_en,
                "partnerPromptZh": p_zh,
                "referenceResponseEn": r_en,
                "referenceResponseZh": r_zh,
                "targetWordIds": wids,
                "keyExpressions": [{"en": e, "zh": z} for e, z in exprs],
                "checklist": checklist,
            }
        )
    write_json(
        ROOT / "public/data/it/meetings.json",
        {"schemaVersion": 1, "total": len(meetings_out), "items": meetings_out},
    )

    # 6. Quizzes (320+ questions covering 100% of 135 words)
    quizzes_out = generate_quizzes(words, word_by_name)
    write_json(
        ROOT / "public/data/it/quizzes.json",
        {"schemaVersion": 1, "total": len(quizzes_out), "items": quizzes_out},
    )

    # 7. Manifest + Lists 01..03 (50, 50, 35)
    list_defs = [
        ("list01", "List 01 · 面试、会议与协作核心 (50词)", "IT Interview, Daily Meeting, Team Collaboration & Requirements Core", words[:50]),
        ("list02", "List 02 · 架构、云基建、网络与 K8s (50词)", "Requirements, System Architecture, Cloud Infrastructure, Networking & Kubernetes", words[50:100]),
        ("list03", "List 03 · K8s、DevOps、测试排障与项目管理 (35词)", "Kubernetes, DevOps, Software Testing, Troubleshooting & Project Management", words[100:]),
    ]
    manifest = {
        "total": len(words),
        "lists": [
            {"id": lid, "title": title, "count": len(items), "file": f"data/{lid}.json"}
            for lid, title, _, items in list_defs
        ],
    }
    write_json(ROOT / "public/data/manifest.json", manifest)

    word_to_scenarios: dict[str, set[str]] = {w["id"]: set() for w in words}
    all_roots_source = []
    all_stories_source = []

    for lid, title, desc, l_words in list_defs:
        list_json = {
            "id": lid,
            "title": title,
            "description": desc,
            "items": [
                {
                    "id": w["id"],
                    "sourceKey": w["sourceKey"],
                    "word": w["word"],
                    "partOfSpeech": w["pos"],
                    "ipa": {"uk": w["ipa_uk"], "us": w["ipa_us"]},
                    "meaning": w["meaning"],
                    "collocation": {"en": w["collocations"][0][0], "zh": w["collocations"][0][1]},
                    "example": {"en": w["examples"][0][0], "zh": w["examples"][0][1]},
                    "images": pictures.get(w["id"], []),
                    "notes": w["tech_bg"],
                    "tags": [w["category"], CAT_MAP[w["category"]][2], w["priority"]],
                }
                for w in l_words
            ],
        }
        write_json(ROOT / f"public/data/{lid}.json", list_json)

        # Build memory texts for this list
        mem_texts = build_memory_texts(l_words)
        for fname, content in mem_texts.items():
            write_text(ROOT / f"public/data/memory/{lid}/{fname}", content)

        # Build structured learning/<listId>.json compatible with schemas/learning.schema.json
        l_roots = []
        for w in l_words:
            r = w["roots"]
            entry = {
                "wordId": w["id"],
                "reviewed": bool(r["reviewed"]),
                "parts": r["parts"],
                "etymology": r["etymology"],
                "mnemonic": w["mnemonic"],
                "relatives": r["relatives"],
                "synonyms": r["synonyms"],
                "antonyms": r["antonyms"],
                "sources": [],
            }
            l_roots.append(entry)
            all_roots_source.append({"listId": lid, "word": w["word"], **entry})

        l_dialogues = [
            {
                "id": d["id"],
                "title": d["title"],
                "setting": d["setting"],
                "characters": d["characters"],
                "lines": d["lines"],
            }
            for d in dialogues_full
            if d["listId"] == lid
        ]

        l_scenarios = build_structured_scenarios_for_list(lid, l_words, dialogues_full, word_patterns)
        for sc in l_scenarios:
            for line in sc["lines"]:
                for wid in line["wordIds"]:
                    word_to_scenarios[wid].add(sc["id"])
            all_stories_source.append({"listId": lid, **sc})

        # Map list's choice quiz questions into learning.toeic for full compatibility with existing exam/coverage views
        l_choice_quizzes = [q for q in quizzes_out if q["listId"] == lid and q["mode"] == "choice"]
        l_toeic = []
        part_map = {
            "listening_comprehension": 3,
            "meeting_comprehension": 4,
            "context_fill": 5,
            "collocation_fill": 5,
            "en_to_zh": 5,
            "zh_to_en": 5,
            "term_distinction": 6,
            "sentence_translation": 7,
        }
        for q in l_choice_quizzes:
            l_toeic.append(
                {
                    "id": q["id"],
                    "part": part_map.get(q["type"], 5),
                    "prompt": q["promptEn"],
                    "transcript": [
                        {
                            "id": f"{q['id']}-t{ti + 1}",
                            "speaker": tr["speaker"],
                            "en": tr["en"],
                            "zh": tr["zh"],
                            "wordIds": q["testedWordIds"],
                        }
                        for ti, tr in enumerate(q["transcript"])
                    ],
                    "passage": q["passage"],
                    "options": q["options"],
                    "answer": q["answer"],
                    "translation": q["translation"],
                    "explanation": q["explanation"],
                    "wordIds": q["testedWordIds"],
                    "testedWordIds": q["testedWordIds"],
                    "difficulty": "B2" if q["difficulty"] == "C1" else q["difficulty"],
                    "application": f"IT 职场英语 · {q['typeZh']}",
                    "reviewed": True,
                }
            )

        learning_json = {
            "schemaVersion": 1,
            "listId": lid,
            "reviewed": True,
            "pendingParts": [1],
            "roots": l_roots,
            "dialogues": l_dialogues,
            "scenarios": l_scenarios,
            "toeic": l_toeic,
            "notes": [
                "全部 135 个 IT 职场核心词汇均已配置完整英美音标、固定搭配、场景例句、连续剧情、面试/会议训练与专项测试题。",
                "核心词汇配图见对应词表的 images 数组。场景专属配图的状态由 imagePending 单独标记。",
            ],
        }
        write_json(ROOT / f"public/data/learning/{lid}.json", learning_json)

        # Build visual authoring file for this list
        visual_authoring = {w["id"]: build_visual_authoring(w) for w in l_words}
        write_json(ROOT / f"data-source/visual/{lid}.visual.json", visual_authoring)

    write_json(ROOT / "data-source/learning-roots.json", all_roots_source)
    write_json(ROOT / "data-source/learning-stories.json", all_stories_source)

    # 8. ITWordExtensions (all 135 words, back-linked to dialogues, scenarios, interviews, meetings, related words, study plan)
    extensions_out = []
    for w in words:
        same_cat_ids = [o["id"] for o in words if o["category"] == w["category"] and o["id"] != w["id"]]
        related_ids = same_cat_ids[:4]
        week_num, day_num = word_day_map[w["id"]]
        extensions_out.append(
            {
                "wordId": w["id"],
                "word": w["word"],
                "categoryId": w["category"],
                "categoryName": f"{CAT_MAP[w['category']][2]} · {CAT_MAP[w['category']][3]}",
                "listId": w["listId"],
                "englishDefinition": w["en_def"],
                "priority": w["priority"],
                "scenarios": w["scenarios"],
                "inflections": w["inflections"],
                "collocations": [{"en": e, "zh": z} for e, z in w["collocations"]],
                "examples": [{"en": e, "zh": z, "context": c} for e, z, c in w["examples"]],
                "similarWords": [{"word": sw, "difference": diff} for sw, diff in w["similar"]],
                "commonMistakes": [{"wrong": wr, "correct": cr, "explanation": ex} for wr, cr, ex in w["mistakes"]],
                "mnemonic": w["mnemonic"],
                "techBackground": w["tech_bg"],
                "relatedWordIds": related_ids,
                "imagePrompt": w["image_prompt"],
                "dialogueIds": sorted(word_to_dialogues[w["id"]]),
                "scenarioIds": sorted(word_to_scenarios[w["id"]]),
                "interviewIds": sorted(word_to_interviews[w["id"]]),
                "meetingIds": sorted(word_to_meetings[w["id"]]),
                "studyPlanDay": day_num,
                "studyPlanWeek": week_num,
            }
        )
    ext_payload = {"schemaVersion": 1, "total": len(extensions_out), "items": extensions_out}
    write_json(ROOT / "public/data/it/extensions.json", ext_payload)
    write_json(ROOT / "data-source/it-extensions.json", ext_payload)

    # 9. Image Generation Queue
    neg_prompt = "text, watermark, logo, blurry, distorted hands, cartoon clipart, low resolution, cluttered messy background, irrelevant stock photo"
    image_tasks = [
        {
            "wordId": w["id"],
            "word": w["word"],
            "category": CAT_MAP[w["category"]][2],
            "imagePrompt": w["image_prompt"],
            "negativePrompt": neg_prompt,
            "expectedFilename": f"images/{w['listId']}/{w['id']}.webp",
            "expectedAspectRatio": "21:9",
            "expectedDimensions": "2100x900",
            "expectedFormat": "webp",
            "visualConcept": w["visual_concept"],
            "status": "completed" if w["id"] in pictures else "pending",
        }
        for w in words
    ]
    write_json(
        ROOT / "public/data/it/image-generation-queue.json",
        {
            "schemaVersion": 1,
            "total": len(image_tasks),
            "generatedCount": len(pictures),
            "spec": {"aspectRatio": "21:9", "dimensions": "2100x900", "format": "webp"},
            "tasks": image_tasks,
        },
    )

    # 10. Excel master workbook
    write_excel_master(words, ROOT / "data-source/it-vocabulary-135.xlsx")

    # Summary output
    print(f"Generated 135 core words across 3 lists (50/50/35) and 12 categories.")
    print(f"  Collocations: {sum(len(w['collocations']) for w in words)}")
    print(f"  Examples / Multi-scenario entries: {sum(len(w['examples']) for w in words)}")
    print(f"  Dialogues: {len(dialogues_full)} episodes, {sum(len(d['lines']) for d in dialogues_full)} bilingual lines")
    print(f"  Interviews: {len(interviews_out)} questions")
    print(f"  Meetings: {len(meetings_out)} tasks")
    print(f"  Quizzes: {len(quizzes_out)} questions")
    print(f"  Image queue: {len(image_tasks)} tasks ({len(pictures)} generated)")


if __name__ == "__main__":
    main()
