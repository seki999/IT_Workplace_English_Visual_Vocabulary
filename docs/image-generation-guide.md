# IT 职场英语词汇配图

已完成 135 张独立图片。参见[复核报告](image-generation-report.md)和[总览](image-review/overview.jpg)。

## 图片统一规格

- 宽高比：`21:9`
- 推荐尺寸：`2100 × 900`
- 格式：`WebP`
- 目录映射：`public/images/list01/v000001.webp` ～ `public/images/list03/v000135.webp`

## 生成和复核流程

1. **按批次读取待生成清单**：从 `public/data/it/image-generation-queue.json` 中筛选 `status === "pending"` 的任务（建议每次 10～15 个词条），使用每条记录中的 `imagePrompt`、`negativePrompt` 和 `expectedAspectRatio`（`21:9`）生成图片。
2. **转换并保存至约定路径**：将审核通过的图片转换为 `2100×900` WebP 格式，保存为 `public/<expectedFilename>`（例如 `public/images/list01/v000001.webp`）。
3. **登记图片路径与更新状态**：
   - 仅当图片真实存在磁盘上后，才将其登记到对应 `public/data/list0X.json` 词条的 `images` 数组中；
   - 同步将 `public/data/it/image-generation-queue.json` 中对应条目的 `status` 更新为 `"completed"` 并递增 `generatedCount`。
4. **运行校验与浏览器测试**：执行 `pnpm data:validate` 与 `pnpm test:browser` 确认图片加载无 404 且图文覆盖排版正常。


## 验收与维护

安装 Python 依赖后运行 `pnpm data:validate --strict`。严格模式要求 135 个任务全部完成。常规模式允许部分完成。两者均核对词条、路径、实际文件、解码尺寸和像素重复情况。

`pnpm data:generate` 在写入前核对图片、词汇 ID、词形、sourceKey 和所属词表。如有冲突，先核对原记录再重试。运行 `python scripts/image_sheets.py` 可重新制作总览和分批联系表。联系表中的词名仅用于复核。

`scripts/register_images.py` 仅用于已逐张复核通过的新增素材。标准输入为 JSON 数组，每行为 `[wordId, 原图路径, 英文图片描述]`。提交即表示该图的语义、技术和画质均已审核，不对待审核原图运行。此脚本不会调用生成服务。
