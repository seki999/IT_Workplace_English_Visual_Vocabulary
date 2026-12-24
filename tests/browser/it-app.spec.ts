import { expect, test } from "@playwright/test";

test.describe("IT Workplace English Visual Vocabulary — Full E2E Verification", () => {
  test("home reader loads cleanly with 0 image/network errors, search & category filter work", async ({ page }) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    await page.goto("/");
    await expect(page.getByText("IT ENGLISH")).toBeVisible();
    await expect(page.getByRole("heading", { name: /List 01/ })).toBeVisible();
    await expect(page.getByText("proficiency").first()).toBeVisible();
    // Ensure zero broken image requests
    expect(failedRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);

    // Category filter works across all 135 words (e.g. Kubernetes -> 11 words)
    await page.getByLabel("按 IT 业务分类筛选").selectOption("cat08");
    await expect(page.getByText(/分类筛选：Kubernetes 容器编排 · 11/)).toBeVisible();
    await expect(page.getByRole("button", { name: /orchestration/ })).toBeVisible();

    // Reset filter & verify search works
    await page.getByLabel("按 IT 业务分类筛选").selectOption("all");
    await page.getByLabel("搜索词汇").fill("failover");
    await expect(page.getByRole("button", { name: /failover/ })).toBeVisible();
  });

  test("all 9 learning modes + quiz bank + 28-day study plan render and function interactively", async ({ page }) => {
    const failedRequests: string[] = [];
    page.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    // Mode 2: Listening Memory
    await page.goto("/#/learn/list01/listening");
    await expect(page.getByText(/已识别 50 组标准学习内容/)).toBeVisible();

    // Mode 3: Speaking & Shadowing
    await page.goto("/#/learn/list01/speaking");
    await expect(page.getByLabel("训练等级")).toHaveValue("word");
    await expect(page.getByRole("button", { name: "播放标准发音" })).toBeVisible();

    // Mode 4: Roots & Associations
    await page.goto("/#/learn/list01/roots");
    await expect(page.getByText(/已识别 50 组标准学习内容/)).toBeVisible();

    // Mode 5: 10-Episode Continuous Drama Dialogue
    await page.goto("/#/learn/list01/dialogue");
    await expect(page.getByText(/共 10 集 · 420 行中英双语真实对话/)).toBeVisible();
    // Hide English subtitles for active recall
    await page.getByLabel("显示英文字幕").uncheck();
    await expect(page.getByText(/英文字幕已隐藏/).first()).toBeVisible();

    // Mode 6: 7 IT Scenarios
    await page.goto("/#/learn/list01/scenarios");
    await expect(page.getByRole("button", { name: /1\. IT 技术面试/ })).toBeVisible();

    // Mode 7: 3D Dynamic Visualization
    await page.goto("/#/learn/list01/roots-visual");
    await expect(page.getByTestId("visual-subtitle")).toBeVisible();
    await expect(page.getByText(/List 01.*1\/50/)).toBeVisible();

    // Mode 8: IT Technical Interview Trainer (54 questions across 6 roles)
    await page.goto("/#/learn/list01/interview");
    await expect(page.getByText(/共 54 道真实高频英文面试题/)).toBeVisible();
    await page.getByRole("button", { name: "显示英文参考答案" }).click();
    await expect(page.getByText(/个人经历替换提示/)).toBeVisible();

    // Mode 9: IT Workplace Meeting Trainer (50 tasks across 10 scenarios)
    await page.goto("/#/learn/list01/meeting");
    await expect(page.getByText(/共 50 项/)).toBeVisible();
    await page.locator(".it-practice-area textarea").fill(
      "Yesterday I accomplished the VPC provisioning and verified idempotent plans.",
    );
    await expect(page.getByText(/已命中 [2-9] \/ /)).toBeVisible();

    // 350+ IT Quiz Bank
    await page.goto("/#/learn/list01/quiz");
    await expect(page.getByText(/共 350 题/).first()).toBeVisible();

    // 28-Day Study Plan, Self-Assessment & 135 Pending Image Queue
    await page.goto("/#/learn/list01/plan");
    await expect(page.getByText(/28 天 IT 英语冲刺计划/)).toBeVisible();
    await page.getByRole("checkbox").first().check();
    await expect(page.getByText(/已打卡 1 \/ 28 天/)).toBeVisible();

    // Verify persistence in isolated it-vocab-learning-v1 namespace (zero cet4 collision)
    await page.reload();
    await expect(page.getByText(/已打卡 1 \/ 28 天/)).toBeVisible();
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.some((k) => k.startsWith("it-vocab-"))).toBe(true);
    expect(keys.some((k) => k.startsWith("cet4-"))).toBe(false);

    // Check 135 image generation queue tab
    await page.getByRole("button", { name: /配图清单（135）/ }).click();
    const queue = await (await page.request.get("/data/it/image-generation-queue.json")).json();
    await expect(page.getByText(`实际已生成 ${queue.generatedCount} 张`, { exact: false })).toBeVisible();

    expect(failedRequests).toEqual([]);
  });

  test("responsive layout check across PC, Tablet, and Mobile viewports", async ({ page }) => {
    const viewports = [
      { name: "PC", width: 1440, height: 900 },
      { name: "Tablet", width: 768, height: 1024 },
      { name: "Mobile", width: 390, height: 844 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/#/learn/list01");
      await expect(page.getByText("IT ENGLISH")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${vp.name} viewport horizontal overflow`).toBeLessThanOrEqual(2);
    }
  });
});

test("registered pictures decode at native resolution", async ({ page }) => {
  await page.goto("/");
  const queue = await (await page.request.get("/data/it/image-generation-queue.json")).json();
  for (const task of queue.tasks) {
    if (task.status !== "completed") continue;
    const size = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, task.expectedFilename);
    expect(size, task.wordId).toEqual([2100, 900]);
  }
});

for (const width of [1440, 768, 390]) {
  test(`picture preview, overlay and recall at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const first = page.locator(".picture").first();
    const img = first.locator("img");
    await expect(img).toHaveAttribute("src", /list01\/v000001.webp/);
    await expect(img).toHaveJSProperty("naturalWidth", 2100);
    const box = await img.boundingBox();
    expect(box!.width / box!.height).toBeCloseTo(7 / 3, 1);
    await first.getByLabel("查看大图").click();
    await expect(page.locator(".lightbox img")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".lightbox")).toHaveCount(0);
    await page.getByRole("button", { name: "纯图片", exact: true }).click();
    await page.getByRole("button", { name: "显示设置" }).click();
    await page.getByLabel(/看图猜词/).check();
    await page.getByLabel("关闭设置").click();
    await expect(first.locator(".overlay")).toHaveCount(0);
    await first.locator(".reveal").click();
    await expect(first.locator(".overlay")).toContainText("proficiency");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 2);
  });
}

test("cross-list playback remembers selection, skips unchecked lists and loops", async ({ page }) => {
  await page.addInitScript(() => {
    window.speechSynthesis.speak = (utterance) => {
      document.body.dataset.spoken = utterance.text;
      if (["amendment", "lessons learned"].includes(utterance.text)) {
        setTimeout(() => utterance.dispatchEvent(new Event("end")), 20);
      }
    };
  });
  await page.goto("/");
  const settings = page.getByRole("button", { name: "朗读设置" });
  // Keep all word cards accessible while jumping between list boundaries.
  await page.getByRole("button", { name: "图文", exact: true }).click();
  await settings.click();
  await page.getByLabel("跨 List 连续播放").check();
  const lists = page.getByRole("group", { name: /播放词表/ });
  await expect(lists.getByRole("checkbox")).toHaveCount(3);
  await lists.getByLabel(/List 02/).uncheck();
  await page.getByRole("button", { name: "只读单词", exact: true }).click();
  await page.getByLabel("循环播放").check();
  await page.reload();
  await settings.click();
  await expect(lists.getByLabel(/List 02/)).not.toBeChecked();
  await page.getByLabel("关闭设置").click();
  await page.getByRole("button", { name: "朗读 amendment", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "sidecar");
  await page.getByRole("button", { name: "朗读 lessons learned", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "proficiency");
  await settings.click();
  await lists.getByLabel(/List 01/).uncheck();
  await expect(lists.getByLabel(/List 03/)).toBeDisabled();
  await page.getByLabel("关闭设置").click();
  await page.getByRole("button", { name: "播放", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "sidecar");
});

for (const width of [1280, 844, 1440]) {
  test(`fullscreen playback respects the selected image font size at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 720 });
    await page.addInitScript(() => {
      window.speechSynthesis.speak = () => {};
    });
    await page.goto("/");
    await page.getByRole("button", { name: "纯图片", exact: true }).click();
    await page.getByRole("button", { name: "显示设置" }).click();
    const size = page.getByLabel("覆盖文字大小");
    await size.fill("31");
    await size.press("Enter");
    await page.getByLabel(/图片文字大小/).press("ArrowRight");
    await expect(size).toHaveValue("32");
    await page.getByLabel("关闭设置").click();
    const word = page.locator(".current .overlay [data-field=word]");
    await expect(word).toHaveCSS("font-size", "32px");
    await page.getByLabel("进入全屏").click();
    await page.getByRole("button", { name: "播放", exact: true }).click();
    await expect(page.locator(":fullscreen .app.image-focus")).toHaveCount(1);
    await expect(word).toBeVisible();
    await expect(word).toHaveCSS("font-size", "32px");
  });
}

test("default image display and all-list reading can be restored", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".current .overlay.bottom")).toHaveCSS("font-size", "30px");
  await page.getByRole("button", { name: "显示设置" }).click();
  await expect(page.getByLabel(/文字区域/)).toHaveValue("65");
  await expect(page.getByLabel("滚动位置")).toHaveValue("center");
  await page.getByLabel("覆盖文字大小").fill("18");
  await page.getByRole("button", { name: "恢复默认图片显示" }).click();
  await expect(page.getByLabel("覆盖文字大小")).toHaveValue("30");
  await page.getByRole("button", { name: "朗读设置" }).click();
  const checkDefaults = async () => {
    await expect(page.locator(".field-order label:has(input:checked)")).toHaveText([
      "英语单词", "中文释义", "英语例句",
    ]);
    await expect(page.getByLabel("跨 List 连续播放")).toBeChecked();
    await expect(page.getByLabel("循环播放")).toBeChecked();
    await expect(page.getByLabel("只播放当前词汇")).not.toBeChecked();
    await expect(page.getByLabel("播放时屏幕常亮")).toBeChecked();
    await expect(page.locator(".playback-lists input:checked")).toHaveCount(3);
  };
  await checkDefaults();
  await page.getByRole("button", { name: "只读单词", exact: true }).click();
  await page.getByLabel("循环播放").uncheck();
  await page.locator(".playback-lists input").first().uncheck();
  await page.getByRole("button", { name: "恢复默认朗读顺序和循环" }).click();
  await checkDefaults();
});

test("returning readers receive new defaults once without losing progress", async ({ page }) => {
  const positions = { list01: 12, list02: 8, list03: 21 };
  const learning = JSON.stringify({
    version: 1,
    state: { data: {
      schemaVersion: 1, completedPlanDays: [1, 2], positions,
      words: { v000059: { favorite: true, mastery: {}, repetitions: 3, interval: 2, last: 1, due: 3 } },
      exams: [], practice: [],
    } },
  });
  await page.goto("/data/manifest.json");
  await page.evaluate(({ positions, learning }) => {
    localStorage.setItem("it-vocab-learning-v1", learning);
    localStorage.setItem("it-vocab-settings-v1", JSON.stringify({
      version: 1,
      state: { listId: "list02", positions, settings: {
        mode: "both", ratio: 55, overlaySize: 22, overlayPosition: "top",
        scrollPosition: "start", order: ["word"], loop: false, allLists: false,
        playbackListIds: ["list02"], wake: false, currentOnly: true, enRate: 1.4,
      } },
    }));
  }, { positions, learning });
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("it-vocab-settings-v1")!));
  await page.goto("/");
  await expect(page.locator(".current .overlay [data-field=word]")).toHaveText("scalability");
  const migrated = await read();
  expect(migrated).toMatchObject({
    version: 2, state: { listId: "list02", positions, settings: {
      mode: "image", ratio: 65, overlaySize: 30, overlayPosition: "bottom",
      scrollPosition: "center", order: ["word", "meaning", "example.en"],
      loop: true, allLists: true, currentOnly: false, wake: true, enRate: 1.4,
    } },
  });
  expect(migrated.state.settings.playbackListIds).toBeUndefined();
  await page.getByRole("button", { name: "朗读设置" }).click();
  await page.getByLabel("循环播放").uncheck();
  await page.locator(".playback-lists input").first().uncheck();
  await page.getByRole("button", { name: "只读单词", exact: true }).click();
  await page.getByRole("button", { name: "显示设置" }).click();
  await page.getByLabel("覆盖文字大小").fill("26");
  await page.getByLabel("覆盖文字大小").press("Enter");
  for (let i = 0; i < 2; i++) {
    await page.reload();
    await expect(page.locator(".current .overlay")).toHaveCSS("font-size", "26px");
    expect((await read()).state).toMatchObject({
      listId: "list02", positions,
      settings: { loop: false, order: ["word"], playbackListIds: ["list02", "list03"] },
    });
    expect(await page.evaluate(() => localStorage.getItem("it-vocab-learning-v1"))).toBe(learning);
  }
});

test("word position is display-only and counts within each list", async ({ page }) => {
  await page.goto("/#/list/list02");
  const card = page.locator("article.card").nth(8);
  const position = card.locator(".word-position");
  await expect(position).toHaveText("List 02 · 第 9 个单词");
  await expect(card.locator('[data-field="collocation.zh"]')).toBeVisible();
  await page.getByRole("button", { name: "图文", exact: true }).click();
  await expect(card.locator(".field-collocation-zh .word-position")).toBeVisible();
  await page.getByRole("button", { name: "显示设置" }).click();
  const toggle = page.getByLabel("词表与单词序号");
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await page.reload();
  await expect(card).toBeVisible();
  await expect(position).toHaveCount(0);
  await page.getByRole("button", { name: "显示设置" }).click();
  await toggle.check();
  await page.getByRole("button", { name: "朗读设置" }).click();
  await expect(page.locator(".field-order input")).toHaveCount(6);
  await page.goto("/#/list/list03");
  await expect(page.locator(".card").first().locator(".word-position")).toHaveText("List 03 · 第 1 个单词");
});
