# 后续 135 张配图生成步骤指南

本阶段严格遵循规范，未生成或下载任何静态图片（`public/images/` 内 0 张图片，全部 135 个词条 `images: []`），全部 135 条图片提示词已登记在 [`public/data/it/image-generation-queue.json`](../public/data/it/image-generation-queue.json)。

## 图片统一规格

- 宽高比：`21:9`
- 推荐尺寸：`2100 × 900`
- 格式：`WebP`
- 目录映射：`public/images/list01/v000001.webp` ～ `public/images/list03/v000135.webp`

## 后续分批生图与回填步骤

1. **按批次读取待生成清单**：从 `public/data/it/image-generation-queue.json` 中筛选 `status === "pending"` 的任务（建议每次 10～15 个词条），使用每条记录中的 `imagePrompt`、`negativePrompt` 和 `expectedAspectRatio`（`21:9`）生成图片。
2. **转换并保存至约定路径**：将审核通过的图片转换为 `2100×900` WebP 格式，保存为 `public/<expectedFilename>`（例如 `public/images/list01/v000001.webp`）。
3. **登记图片路径与更新状态**：
   - 仅当图片真实存在磁盘上后，才将其登记到对应 `public/data/list0X.json` 词条的 `images` 数组中；
   - 同步将 `public/data/it/image-generation-queue.json` 中对应条目的 `status` 更新为 `"completed"` 并递增 `generatedCount`。
4. **运行校验与浏览器测试**：执行 `pnpm data:validate` 与 `pnpm test:browser` 确认图片加载无 404 且图文覆盖排版正常。
