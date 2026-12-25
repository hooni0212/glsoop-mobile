import { expect, test, type Page } from "@playwright/test";

const eventKey = "glsoop-monthly-writing-project-prototype";
const promptKey = "everyday-v1-remaining-scene";
const writePath = `/write?campaignKey=${eventKey}&campaignPromptKey=${promptKey}&promptTitle=${encodeURIComponent("오늘 남겨 두고 싶은 장면")}`;

function expectSelectedPromptRedirect(page: Page) {
  const redirect = new URL(page.url()).searchParams.get("redirect");
  expect(redirect).toBeTruthy();
  // Expo can normalize escaped Unicode between routes; compare URL semantics.
  const actual = new URL(redirect!, "http://local.test");
  const expected = new URL(writePath, "http://local.test");
  expect(actual.pathname).toBe(expected.pathname);
  expect([...actual.searchParams.entries()]).toEqual([...expected.searchParams.entries()]);
}

async function mockToday(page: Page, authenticated: boolean) {
  if (authenticated) {
    await page.addInitScript(() => {
      localStorage.setItem("glsoop_auth_token_v1", "mock-recurring-session");
      localStorage.setItem("glsoop.public_ugc_notice_ack", JSON.stringify({
        versionKey: "public-ugc-notice.v1", acknowledgedAt: "2026-12-19T00:00:00Z",
      }));
    });
  }
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    let data: unknown = { ok: true, posts: [], hasMore: false };
    if (url.pathname === "/api/runtime-config") data = { ok: true, legal: { versions: {} } };
    if (url.pathname === "/api/me") data = { ok: true, id: 1, name: "순환테스트", nickname: "순환테스트" };
    if (url.pathname === `/api/writing-events/${eventKey}`) data = {
      ok: true,
      event: { key: eventKey, active: true, title: "오늘의 글감", schedule_mode: "recurring",
        cycle_number: 2, cycle_starts_local_date: "2027-01-18", cycle_ends_local_date: "2027-02-16",
        local_date_key: "2027-01-18", current_day: 1, total_days: 30 },
      today_prompt: { key: promptKey, day: 1, title: "오늘 남겨 두고 싶은 장면",
        body: "어디에서 무엇을 보고 있었는지 한 문장부터 적어봐요.", defaultCategory: "short",
        suggestedHashtags: ["오늘", "장면"], write_path: writePath },
    };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) });
  });
}

test("새 순환의 날짜와 글감을 보여주고 서버의 글쓰기 경로로 이동한다", async ({ page }, testInfo) => {
  await mockToday(page, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const card = page.getByTestId("today-writing-prompt");
  await expect(card).toContainText("2027-01-18");
  await expect(card).toContainText("오늘 남겨 두고 싶은 장면");
  await expect(card).not.toContainText("일차");
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("recurring-today.png") });

  // Localization must retain the server's recurring date rather than regress
  // to the fixed campaign day label when the preview is integrated with dev.
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(card).toContainText("2027-01-18");
  await expect(card).toContainText("오늘 남겨 두고 싶은 장면");
  await expect(card).not.toContainText("Day 1");
  await page.screenshot({ path: testInfo.outputPath("recurring-today-en.png") });
  await page.getByTestId("today-start-writing").click();
  await expect(page).toHaveURL(/campaignPromptKey=everyday-v1-remaining-scene/);
});

test("비회원도 선택한 순환 글감을 로그인과 회원가입까지 가져간다", async ({ page }) => {
  await mockToday(page, false);
  await page.goto("/");
  // Exercise the existing public-content notice before testing guest writing.
  await page.getByTestId("public-ugc-notice-check-legal").click();
  await page.getByTestId("public-ugc-notice-check-safety").click();
  await page.getByTestId("public-ugc-notice-continue").click();
  await expect(page.getByTestId("public-ugc-notice-gate")).toHaveCount(0);
  await expect(page.getByText("오늘 남겨 두고 싶은 장면")).toBeVisible();
  await page.getByTestId("today-start-writing").click();
  await expect(page.getByTestId("auth-login-screen")).toBeVisible();
  expectSelectedPromptRedirect(page);
  await page.getByText("회원가입", { exact: true }).click();
  await expect(page).toHaveURL(/\/signup/);
  expectSelectedPromptRedirect(page);
});
