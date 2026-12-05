import { test, expect } from "@playwright/test";

// 冒煙 + 回歸測試：守住「鐵則」與核心玩法不被改壞。
test("載入無錯誤、鐵則齊全、能走完一場戰鬥", async ({ page }) => {
  const errors: string[] = [];
  // JS 例外 = 硬失敗
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e));
  // console error，但忽略「資源載入失敗」雜訊（由下方 response 檢查負責）
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Failed to load resource")) errors.push("CONSOLE: " + m.text()); });
  // 404：忽略「選用的」角色寫實圖（assets/ 沒放圖時會 404，屬正常 fallback），其餘 404 視為錯誤
  page.on("response", (r) => { if (r.status() === 404 && !r.url().includes("/assets/")) errors.push("404: " + r.url()); });

  await page.goto("/");

  // 新手教學：全新玩家第一次進大廳會自動彈出，先跳過才能繼續操作大廳（鐵則斷言本身不放寬）
  await expect(page.locator("#tutorial")).toBeVisible();
  await page.locator("#tutSkip").click();
  await expect(page.locator("#tutorial")).toBeHidden();

  // 大廳（遊戲介面）— 開始守護鈕 + 角色展示
  await expect(page.locator("#playBtn")).toBeVisible();
  await expect(page.locator("#heroShow")).toBeVisible();
  // 選角改成「更換守護者」按鈕 → 彈窗網格（至少 10 隻守護者卡片，會隨新增角色增加；開場即建好於隱藏的 #heroPickerGrid）
  await expect(page.locator("#heroSwitchBtn")).toBeVisible();
  expect(await page.locator("#heroPickerGrid .hp-card").count()).toBeGreaterThanOrEqual(10);

  // 角色介面：點 #navChar 後 #charScreen 可見、點關閉後隱藏
  await page.locator("#navChar").click();
  await expect(page.locator("#charScreen")).toBeVisible();
  await page.locator("#charClose").click();
  await expect(page.locator("#charScreen")).toBeHidden();

  // 鐵則：6 個 dock 控制鈕都在
  for (const id of ["bLeft", "bRight", "bSwap", "bJump", "bSp", "bAtk"]) {
    await expect(page.locator("#" + id)).toHaveCount(1);
  }
  // 鐵則：手機觸控 touch-action:none
  const ta = await page.evaluate(() => getComputedStyle(document.body).touchAction);
  expect(ta).toBe("none");

  // 圖鑑：大廳 → 圖鑑（守護者 + 入侵種卡，至少 14 張，會隨新增物種增加）→ 回大廳
  await page.locator("#navDex").click();
  await expect(page.locator("#dexCards .card").first()).toBeVisible();
  expect(await page.locator("#dexCards .card").count()).toBeGreaterThanOrEqual(14);
  await page.locator("#dexBack").click();
  await expect(page.locator("#playBtn")).toBeVisible();

  // 復育中心：守護者可升級/解鎖（至少 10 隻，會隨新增角色增加）
  await page.locator("#navUpg").click();
  await expect(page.locator("#upgCards .card").first()).toBeVisible();
  expect(await page.locator("#upgCards .card").count()).toBeGreaterThanOrEqual(10);
  await page.locator("#upgBack").click();
  await expect(page.locator("#playBtn")).toBeVisible();

  // 每日任務：3 項
  await page.locator("#navDaily").click();
  await expect(page.locator("#dailyCards .card")).toHaveCount(3);
  await page.locator("#dailyBack").click();
  await expect(page.locator("#playBtn")).toBeVisible();

  // 戰績 / 設定
  await page.locator("#navStats").click();
  await expect(page.locator("#statsBack")).toBeVisible();
  await page.locator("#statsBack").click();
  await page.locator("#navSet").click();
  await expect(page.locator("#setBack")).toBeVisible();
  await page.locator("#setBack").click();
  await expect(page.locator("#playBtn")).toBeVisible();

  // 對戰：守護台灣神木（俯視角 MOBA）— 選 3v3 / 5v5
  await page.locator("#playBtn").click();
  await expect(page.locator("#mpick")).toBeVisible();
  // 預設模式為「首領挑戰」(單人/三人/五人，隱藏 #teamSizeRow)；先切到「一般模式」才會顯示三人/五人鈕
  await page.locator("#modeNormal").click();
  await expect(page.locator("#pick3")).toBeVisible();
  await page.locator("#pick3").click();
  // 進入 MOBA：覆蓋層、搖桿、技能鈕都在
  await expect(page.locator("#moba")).toBeVisible();
  await expect(page.locator("#mstick")).toBeVisible();
  await expect(page.locator("#mSp")).toBeVisible();
  // 操作一下（技能 / 回神木）並讓引擎跑幾秒，確保 0 runtime error
  await page.locator("#mSp").click();
  await page.locator("#mBack").click();
  await page.waitForTimeout(1500);
  await expect(page.locator("#mhpAlly")).toBeVisible();

  // 一票否決：全程 0 runtime / console error
  expect(errors, "不可有 runtime/console 錯誤").toEqual([]);
});

test("獵人視角可載入且沒有 runtime error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e));
  await page.setViewportSize({ width: 844, height: 390 });
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Failed to load resource")) errors.push("CONSOLE: " + m.text()); });

  await page.goto("/");
  await page.locator("#tutSkip").click();
  await page.locator("#playBtn").click();
  await page.locator("#modeHunt").click();
  await expect(page.locator("#huntStart")).toBeVisible();
  await page.locator("#huntStart").click();
  await expect(page.locator("#moba")).toBeVisible({ timeout: 6_000 });
  await page.waitForTimeout(1_000);

  expect(errors, "獵人視角不可有 runtime/console error").toEqual([]);
});

// 叢林疾行（橫向自動跑酷）：模式頁籤存在、能開跑、能跳/爪擊、結算頁能回選單，全程 0 runtime error
test("叢林疾行：開跑、跳躍、爪擊、結算、回選單", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Failed to load resource")) errors.push("CONSOLE: " + m.text()); });
  await page.goto("/");
  await page.locator("#tutSkip").click();
  await page.locator("#playBtn").click();
  await expect(page.locator("#modeNormal")).toBeVisible();
  await expect(page.locator("#modeRun")).toBeVisible();
  await page.locator("#modeRun").click();
  await expect(page.locator("#runStart")).toBeVisible();
  await expect(page.locator("#huntStart")).toBeHidden();
  await page.locator("#runStart").click();
  await expect(page.locator("#runner")).toBeVisible();
  await page.waitForTimeout(3600);
  await page.keyboard.press(" ");
  await page.keyboard.press("j");
  await page.waitForTimeout(800);
  const d = await page.evaluate(() => (window as any).__runner.debug());
  expect(d.state).toBe("run");
  expect(d.dist).toBeGreaterThan(0);
  expect(d.parts).toBeLessThanOrEqual(160);
  await page.evaluate(() => (window as any).__runner._die());
  await expect(page.locator("#rResult")).toBeVisible();
  // 新紀錄存進新的 localStorage 鍵，不動 shoutu_unlocked
  expect(Number(await page.evaluate(() => localStorage.getItem("shoutu_runner_best")))).toBeGreaterThan(0);
  await page.locator("#rMenu").click();
  await expect(page.locator("#runner")).toBeHidden();
  await expect(page.locator("#mpick")).toBeVisible();
  expect(errors).toEqual([]);
});
