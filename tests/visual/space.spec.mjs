import { test, expect } from "@playwright/test";

test("space page is linked from the homepage and declared in the sitemap", async ({ page, request }) => {
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator('.site-links a[href="space/"]')).toHaveText("공간대관·행사");
  for (const width of [360, 390, 412]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator('.site-links a[href="space/"]')).toBeVisible();
    await expect(page.locator('.site-links a[href="group.html"]')).toBeHidden();
    expect(await page.locator('.site-links a:visible').count()).toBe(3);
    for (const selector of [".site-brand", ".site-links a:visible"]) {
      const lines = await page.locator(selector).evaluateAll((nodes) => nodes.map((node) => {
        const text = document.createRange();
        text.selectNodeContents(node);
        return text.getClientRects().length;
      }));
      expect(lines.every((count) => count === 1)).toBe(true);
    }
  }

  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("https://playworkgrow.club/space/");
});

test("space page exposes its sections, contact details and Kakao share metadata", async ({ page }) => {
  await page.goto("/space/", { waitUntil: "networkidle" });

  await expect(page).toHaveTitle("공간대관·행사 | 일산 해커팜");
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "해커팜");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "공간대관·행사 | 해커팜의 작은 농장");
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", "공간대관·행사 | 해커팜의 작은 농장");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://playworkgrow.club/space/");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://playworkgrow.club/images/space/og-space.jpg");
  for (const id of ["around", "story", "support", "directions", "contact"]) {
    await expect(page.locator(`#${id}`)).toBeVisible();
  }

  await expect(page.locator('a[href="https://hackerfarm.kr"]').first()).toBeVisible();
  await expect(page.locator('a[href="tel:+821022957100"]')).toBeVisible();
  await expect(page.locator("#directions")).toContainText("대화동 1667-4");
  await expect(page.locator("#directions")).toContainText("대화농업체험공원 주차장");
  await expect(page.locator("#directions")).toContainText("밤에 불빛이 없어요");
  await expect(page.locator("#directions")).toContainText("텐트 말뚝 금지");
  expect(await page.locator("body").innerText()).not.toContain("놀일");
  await expect(page.locator("#contact")).toContainText("대관료와 인원, 시설 이용 조건은 문의 시 안내합니다.");
  expect(await page.locator("body").innerText()).not.toMatch(/\d[\d,]*\s*원/);
});

test("space map and gallery photos load from the repository", async ({ page }) => {
  await page.goto("/space/", { waitUntil: "networkidle" });
  await page.evaluate(() => [...document.images].forEach((image) => { image.loading = "eager"; }));
  await expect.poll(async () => page.locator("img").evaluateAll((nodes) => nodes.every((image) => image.complete && image.naturalWidth > 0))).toBe(true);

  const images = await page.locator("img").evaluateAll((nodes) => nodes.map((image) => ({
    src: new URL(image.currentSrc).pathname,
    width: image.naturalWidth,
    alt: image.alt,
  })));
  expect(images.length).toBeGreaterThanOrEqual(8);
  expect(images.every((image) => image.src.startsWith("/images/space/") && image.width > 0 && image.alt.length > 0)).toBe(true);
  await expect(page.locator(".map-pin")).toHaveCount(4);
});

test("space page fits the requested viewport widths", async ({ page }) => {
  await page.goto("/space/", { waitUntil: "networkidle" });
  for (const width of [360, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.locator("#contact a[href='tel:+821022957100']")).toBeVisible();
    await expect(page.locator(".map-figure img")).toBeVisible();
  }
});

test("Kakao share button copies the canonical page URL", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/space/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "카톡 공유용 주소 복사" }).click();
  await expect(page.locator("#share-feedback")).toContainText("카카오톡에 붙여넣어 공유해 주세요");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://playworkgrow.club/space/");
});
