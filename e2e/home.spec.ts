import { expect, test, type Locator, type Page } from "@playwright/test";

const AUTH_TOKEN_KEY = "glsoop_auth_token_v1";
const PUBLIC_UGC_NOTICE_STORAGE_KEY = "glsoop.public_ugc_notice_ack";
const HOME_INTERACTION_POST = {
  id: 201,
  title: "홈 액션 테스트 글",
  content: "홈 카드에서 공감과 북마크를 눌렀을 때 상세 이동 없이 처리되어야 합니다.",
  author_id: 9,
  author_name: "루나",
  category: "essay",
  created_at: "2026-04-10T00:00:00.000Z",
  like_count: 3,
  bookmark_count: 0,
  user_liked: 0,
  user_bookmarked: 0,
};

async function expectKeyboardFocus(control: Locator) {
  await expect(control).toBeFocused();
  await expect
    .poll(() => control.evaluate((element) => getComputedStyle(element).outlineWidth))
    .toBe("2px");
  await expect
    .poll(() => control.evaluate((element) => getComputedStyle(element).outlineStyle))
    .toBe("solid");
}

async function setAuthToken(page: Page, token: string) {
  const storagePayload = {
    key: AUTH_TOKEN_KEY,
    value: token,
    noticeKey: PUBLIC_UGC_NOTICE_STORAGE_KEY,
  };

  await page.addInitScript(
    ({ key, value, noticeKey }) => {
      localStorage.setItem(key, value);
      localStorage.setItem(
        noticeKey,
        JSON.stringify({
          versionKey: "public-ugc-notice.v1",
          acknowledgedAt: "2026-04-20T00:00:00.000Z",
        })
      );
    },
    storagePayload
  );
  await page.goto("/");
  await page.waitForLoadState("domcontentloaded");
  await page.evaluate(
    ({ key, value, noticeKey }) => {
      localStorage.setItem(key, value);
      localStorage.setItem(
        noticeKey,
        JSON.stringify({
          versionKey: "public-ugc-notice.v1",
          acknowledgedAt: "2026-04-20T00:00:00.000Z",
        })
      );
    },
    storagePayload
  );
}

test.describe("오늘과 읽기 흐름", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/runtime-config", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, legal: { versions: {} } }),
      });
    });
    await page.route("**/api/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, id: 1, nickname: "tester", name: "tester" }),
      });
    });
    await page.route("**/api/posts?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, posts: [], hasMore: false }),
      });
    });
    await page.route("**/api/users/1/posts?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          posts: [
            {
              id: 301,
              title: "여름 저녁의 기록",
              content: "창가에 오래 남아 있던 빛을 적었다.",
              category: "short",
              user_id: 1,
              nickname: "tester",
              created_at: "2026-08-02T00:00:00.000Z",
            },
          ],
          has_more: false,
        }),
      });
    });
    await page.route("**/api/writing-events/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          event: {
            active: true,
            key: "daily-writing",
            title: "글숲 한달 글쓰기 프로젝트",
            total_days: 30,
            current_day: 3,
            completed_days: 2,
            local_date_key: "2026-08-02",
            prompt_label: "오늘의 글감",
          },
          today_prompt: {
            key: "day-03",
            day: 3,
            title: "오늘을 붙잡는 문장",
            body: "오래 남기고 싶은 장면을 적어봐요.",
            default_category: "short",
            suggested_hashtags: ["오늘문장"],
          },
          prompts: [],
          progress_steps: [],
        }),
      });
    });
    await page.route("**/api/notifications?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, notifications: [], unread_count: 0, has_more: false }),
      });
    });

    await setAuthToken(page, "mock-token-for-home");
  });

  test("오늘의 글감과 핵심 탭이 렌더링된다", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("today-writing-prompt")).toBeVisible();
    await expect(page.getByText("오늘을 붙잡는 문장")).toBeVisible();
    await expect(page.getByRole("tab", { name: "오늘" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "읽기" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "문집" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "나" })).toBeVisible();
    await expect(page.getByTestId("fab-write")).toBeVisible();
  });

  test("영어 UI 선택이 유지되고 작성한 글은 원문으로 표시된다", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/");

    await page.getByRole("button", { name: "English" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByText("A line for today")).toBeVisible();
    await expect(page.getByText("오늘을 붙잡는 문장")).toBeVisible();
    await expect(page.getByRole("button", { name: "Write from today's prompt" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    await page.reload();
    await page.getByRole("tab", { name: "Read" }).click();
    await expect(page.getByRole("button", { name: "For You" })).toBeVisible();
    await page.getByRole("tab", { name: "My Book" }).click();
    await expect(page.getByText("Recent writing")).toBeVisible();
    await expect(page.getByText("여름 저녁의 기록")).toBeVisible();

    await page.getByRole("tab", { name: "Today" }).click();
    await page.getByRole("button", { name: "한국어" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "ko");
    await expect(page.getByRole("tab", { name: "문집" })).toBeVisible();
  });

  test("오늘의 글감에서 5분 쓰기를 시작한다", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("today-start-writing").click();
    await expect(page).toHaveURL(/\/write/);
  });

  test("서버가 글감을 종료하면 과거 로컬 글감을 대신 노출하지 않는다", async ({ page }) => {
    await page.route("**/api/writing-events/**", (route) => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ ok: true, event: { active: false }, today_prompt: null }),
    }));
    await page.goto("/");
    await expect(page.getByTestId("today-writing-prompt")).toBeVisible();
    await expect(page.getByText("오늘을 붙잡는 문장")).toHaveCount(0);
    await expect(page.getByTestId("today-start-writing")).toBeVisible();
  });

  test("글감 응답이 늦어도 준비된 화면의 키보드 순서와 언어 전환 포커스를 유지한다", async ({ page }, testInfo) => {
    let releasePrompt!: () => void;
    const promptResponse = new Promise<void>((resolve) => {
      releasePrompt = resolve;
    });
    // The section renders before its async prompt button. Hold the response to
    // exercise that loading state without relying on a fixed timeout.
    await page.route("**/api/writing-events/**", async (route) => {
      await promptResponse;
      await route.fallback();
    });
    const writeButton = page.getByTestId("today-start-writing");
    const languageSwitch = page.getByTestId("app-language-switch");

    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      await expect(page.getByTestId("today-writing-prompt")).toBeVisible();
      await expect(writeButton).toHaveCount(0);
      releasePrompt();
      // Keyboard input doesn't auto-wait for DOM readiness like locator.click().
      await expect(writeButton).toBeVisible();

      await page.keyboard.press("Tab");
      await expectKeyboardFocus(page.getByRole("button", { name: "알림 열기" }));
      await page.keyboard.press("Tab");
      await expectKeyboardFocus(languageSwitch);
      await page.keyboard.press("Tab");
      await expectKeyboardFocus(writeButton);
      await page.screenshot({ path: testInfo.outputPath("keyboard-write-focus-ko.png") });

      await page.keyboard.press("Shift+Tab");
      await expectKeyboardFocus(languageSwitch);
      await page.keyboard.press("Space");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(languageSwitch).toHaveAccessibleName("한국어");
      await expectKeyboardFocus(languageSwitch);
      await page.keyboard.press("Tab");
      await expectKeyboardFocus(writeButton);
      await expect(writeButton).toHaveAccessibleName("Write from today's prompt");
      await page.screenshot({ path: testInfo.outputPath("keyboard-write-focus-en.png") });

      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/write\?/);
      expect(new URL(page.url()).searchParams.get("campaignPromptKey")).toBe("day-03");
    } finally {
      releasePrompt();
    }
  });

  test("320px 화면에서도 오늘 지면이 가로로 넘치지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/");
    await expect(page.getByTestId("today-writing-prompt")).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test("제목 없이 본문부터 쓰고 미리보기로 이동할 수 있다", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("fab-write").click();
    await page.getByTestId("write-body-input").fill("오늘 마음에 남은 한 문장입니다.");
    await page.getByTestId("write-submit-btn").click();

    await expect(page.getByText("제목 미리보기")).toBeVisible();
    await expect(page.getByRole("button", { name: "글 제출" })).toBeEnabled();
  });

  test("문집에서 내가 쓴 글과 이어 쓰기 입구를 확인한다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "문집" }).click();

    await expect(
      page.getByText("쓰다 만 문장부터 완성한 글까지, 시간이 쌓인 모습을 봅니다")
    ).toBeVisible();
    await expect(page.getByText("최근에 쓴 글")).toBeVisible();
    await expect(page.getByText("여름 저녁의 기록")).toBeVisible();
    await expect(page.getByText("임시저장")).toBeVisible();
    await expect(page.getByText("모아둔 문장")).toBeVisible();
  });

  test("읽기에서 검색 버튼을 누르면 검색 화면으로 이동한다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "읽기" }).click();
    await page.getByRole("button", { name: "검색" }).click();
    await expect(page.getByTestId("search-screen")).toBeVisible();
    await expect(page.getByTestId("search-input")).toBeVisible();
  });

  test("읽기의 알림 버튼은 알림함으로 이동한다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "읽기" }).click();
    await page.getByTestId("home-notifications-btn").click();
    await expect(page.getByTestId("notifications-screen")).toBeVisible();
  });

  test("읽지 않은 알림이 있으면 읽기 알림 버튼에 점 배지를 표시한다", async ({ page }) => {
    await page.unroute("**/api/notifications?**");
    await page.route("**/api/notifications?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          notifications: [
            {
              id: "n-1",
              type: "post_comment",
              title: "새 댓글",
              body: "루나님이 댓글을 남겼어요.",
              created_at: "2026-04-23T00:00:00.000Z",
              read_at: null,
              target_path: "/posts/201",
              post_id: 201,
              comment_id: 1,
              user_id: 9,
              actor_count: 1,
            },
          ],
          unread_count: 1,
          has_more: false,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("tab", { name: "읽기" }).click();
    await expect(page.getByTestId("home-notifications-unread-dot")).toBeVisible();
  });

  test("피드 카드의 공감과 책갈피 버튼이 상세 이동 없이 동작한다", async ({ page }) => {
    let likeToggleCalls = 0;
    let bookmarkAddCalls = 0;

    await page.setViewportSize({ width: 390, height: 844 });

    await page.route("**/api/posts?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, posts: [HOME_INTERACTION_POST], hasMore: false }),
      });
    });

    await page.route("**/api/posts/201/toggle-like", async (route) => {
      likeToggleCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, liked: true, like_count: 4 }),
      });
    });

    await page.route("**/api/bookmarks/lists", async (route) => {
      if (route.request().method() !== "GET") {
        await route.fallback();
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          lists: [{ id: 1, name: "기본", item_count: 0, contains: 0 }],
        }),
      });
    });

    await page.route("**/api/bookmarks/lists/1/items", async (route) => {
      if (route.request().method() !== "POST") {
        await route.fallback();
        return;
      }

      bookmarkAddCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, message: "saved" }),
      });
    });

    await page.goto("/");
    await page.getByRole("tab", { name: "읽기" }).click();

    await expect(
      page.getByRole("button", { name: "게시글 열기: 홈 액션 테스트 글" })
    ).toBeVisible();

    await page.getByTestId("feed-like-btn-201").click();
    await expect.poll(() => likeToggleCalls).toBe(1);
    await expect(page).toHaveURL(/\/explore$/);

    await page.getByTestId("feed-bookmark-btn-201").click();
    await expect.poll(() => bookmarkAddCalls).toBe(1);
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByText("'기본' 폴더에 저장했어요.")).toBeVisible();
  });
});
