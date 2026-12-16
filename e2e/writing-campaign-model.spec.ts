import { expect, test } from "@playwright/test";
import {
  buildDailyWritingPromptWritePath,
  getDailyWritingCampaignFocusSteps,
  getDailyWritingCampaignProgressSteps,
  type WritingEventStatus,
} from "../src/features/writingCampaign/model";
import { getDailyWritingCampaignStatus as legacyStatus } from "../src/features/writingCampaign/dailyWritingCampaign";

function status(currentDay = 2): WritingEventStatus {
  const prompts = [1, 2, 3, 4, 5].map((day) => ({
    key: `prompt-${day}`, day, title: `글감 ${day}`, body: "서버가 내려준 글감",
    defaultCategory: "short" as const, suggestedHashtags: ["오늘", "기록"],
  }));
  return {
    active: true, campaignKey: "server-campaign", title: "서버 프로젝트", subtitle: "",
    totalDays: 5, currentDay, completedDays: currentDay - 1,
    prompt: prompts[currentDay - 1], prompts, progressPercent: currentDay * 20,
    remainingDays: 5 - currentDay, localDateKey: "2026-12-16", promptLabel: "오늘의 글감",
  };
}

test("서버 진행 단계가 있으면 로컬에서 다시 계산하지 않는다", () => {
  const input = status();
  input.progressSteps = [{ ...input.prompt, state: "upcoming" }];
  expect(getDailyWritingCampaignProgressSteps(input)).toEqual(input.progressSteps);
});

test("서버 글감으로 진행 상태를 만들고 등록되지 않은 로컬 달력에 의존하지 않는다", () => {
  expect(getDailyWritingCampaignProgressSteps(status()).map((step) => step.state))
    .toEqual(["completed", "current", "upcoming", "upcoming", "upcoming"]);
});

test("진행 기록의 앞과 뒤 끝점에서 세 단계만 보여준다", () => {
  expect(getDailyWritingCampaignFocusSteps(status(1)).map((step) => step.day)).toEqual([1, 2, 3]);
  expect(getDailyWritingCampaignFocusSteps(status(5)).map((step) => step.day)).toEqual([3, 4, 5]);
});

test("서버의 글쓰기 경로와 글감 식별자를 그대로 유지한다", () => {
  const input = status();
  input.writePath = "/write?campaignKey=server-campaign&campaignPromptKey=prompt-2";
  expect(buildDailyWritingPromptWritePath(input)).toBe(input.writePath);
});

test("서버 경로가 없으면 받은 글감에서 안전하게 URL을 만든다", () => {
  const input = status();
  input.prompt.title = "문장 & 여백?";
  const url = new URL(buildDailyWritingPromptWritePath(input), "https://example.test");
  expect(url.pathname).toBe("/write");
  expect(url.searchParams.get("campaignKey")).toBe(input.campaignKey);
  expect(url.searchParams.get("campaignPromptKey")).toBe(input.prompt.key);
  expect(url.searchParams.get("promptTitle")).toBe("문장 & 여백?");
  expect(url.searchParams.get("promptTags")).toBe("오늘,기록");
});

test("이전 import 경로는 과거 달력의 공개 export를 유지한다", () => {
  const value = legacyStatus(new Date(2026, 5, 20, 12));
  expect(value.campaignKey).toBe("glsoop-monthly-writing-project-prototype");
  expect(value.prompt.key).toBe("day-07-rain-memory");
  expect(value.totalDays).toBe(30);
});
