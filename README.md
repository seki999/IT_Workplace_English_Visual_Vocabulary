# IT Workplace English Visual Vocabulary

面向拥有 20+ 年 IT 实务经验资深软件工程师的外企英文技术面试、职场会议、云架构、Kubernetes、DevOps 与跨云网络联调可视化英语学习系统。

> 本项目为独立仓库，使用独立的 LocalStorage（`it-vocab-*`）和 IndexedDB（`it-vocab-*`）命名空间，与原 `cet4-visual-vocabulary` 项目完全隔离。

## 快速启动

```bash
# 安装依赖
pnpm install
python -m pip install -r requirements.txt

# 启动本地开发服务器（支持本地保存模式）
pnpm dev
# 浏览器打开: http://127.0.0.1:5176/
```

## 核心学习模式（全部 9 种 + 28 天学习计划与专项题库）

1. **图片记忆 / 词库主视图**（`/`）：支持 135 词检索、12 大 IT 业务分类筛选、看词猜义、双语朗读、语速调节、连续播放与 IT 深度解析卡片（无静态配图阶段自动衔接 3D 动态可视化）。
2. **声音记忆**（`/#/learn/list01/listening`）：135 词 Speaker 1 / Speaker 2 英文+中文分轨自动连播与主动回忆环节。
3. **朗读与跟读记忆**（`/#/learn/list01/speaking`）：单词 / 固定搭配 / 完整句子三级跟读、录音回放与文本转写近似匹配（明确标注不作为专业音素发音评分）。
4. **词根词缀与整词联想**（`/#/learn/list01/roots`）：135 词准确构词拆解与短语语义组合，杜绝编造词源。
5. **连续双角色对话**（`/#/learn/list01/dialogue`）：虚构跨国云公司 CloudPulse Global 10 集连续剧（420 行双语对话），100% 覆盖全部 135 个核心词，支持任意角色扮演与隐藏英/中字幕。
6. **多场景记忆**（`/#/learn/list01/scenarios`）：覆盖 7 大真实 IT 职场场景，每词至少 3 个独立自然语境（共 405 条），附技术说明与理解测验。
7. **3D 动态可视化记忆**（`/#/learn/list01/roots-visual`）：复用 Three.js 与 Canvas2D 动态引擎，新增 8 种 IT 3D 基础设施模型与 14 种技术原理动态可视化（scalability、bottleneck、failover、replication、latency、orchestration、reconciliation、ownership 等）。
8. **IT 英语面试专项训练**（`/#/learn/list01/interview`）：54 道真实资深 IT 英文面试题，覆盖 6 大目标岗位，含简短/详细双版本英文答案、追问、技巧、雷区与可替换经历提示。
9. **IT 英语会议专项训练**（`/#/learn/list01/meeting`）：50 项真实 IT 会议实战任务，覆盖 10 类会议场景，支持角色扮演、录音回放与词形变形感知的目标词汇使用检测。
10. **专项测试题库**（`/#/learn/list01/quiz`）：350 道原创题覆盖 10 大题型与全部 135 词，选择题提供唯一答案和解析，开放口语题提供 Rubric 评价标准。
11. **28 天冲刺学习计划与七维进度**（`/#/learn/list01/plan`）：按 43/40/31/21 分四周推进，支持 1/3/7/14/30/60 天间隔复习、个人掌握状态重分类（默认 `unclassified`）及 135 项配图任务清单。

## 常用脚本命令

```bash
pnpm data:generate     # 重新生成全部 135 词数据、文本、题库、学习计划与 Excel
pnpm visual:generate   # 生成 public/data/visual/list01..03.json
pnpm data:validate     # 执行 JSON Schema、135 词覆盖率与图片校验
pnpm data:validate --strict  # 要求全部 135 张 WebP 通过解码和关联检查
pnpm visual:validate   # 校验全部 135 条 3D 动态可视化配置
pnpm typecheck         # TypeScript 类型检查
pnpm lint              # ESLint 静态检查
pnpm test              # Vitest 单元测试
pnpm test:browser      # Playwright 真实浏览器端到端测试
pnpm build             # 生产环境构建
```
