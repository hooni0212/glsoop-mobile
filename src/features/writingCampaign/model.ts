// Active writing-campaign types and presentation helpers.
// The API owns dates, activity and prompt content; this module owns no catalogue.
import type { PostType } from "@/types/post";

export type WritingEventPrompt = {
  key: string;
  day: number;
  title: string;
  body: string;
  defaultCategory: PostType;
  suggestedHashtags: string[];
};

export type WritingEventPromptSet = {
  key: string;
  startsLocalDate: string;
  prompts: WritingEventPrompt[];
};

export type WritingEventDefinition = {
  key: string;
  title: string;
  subtitle: string;
  totalDays: number;
  startLocalDate: string;
  prompts: WritingEventPrompt[];
  promptSets?: WritingEventPromptSet[];
  promptLabel: string;
};

export type WritingEventStatus = {
  active?: true;
  campaignKey: string;
  title: string;
  subtitle: string;
  totalDays: number;
  currentDay: number;
  completedDays: number;
  prompt: WritingEventPrompt;
  progressPercent: number;
  remainingDays: number;
  localDateKey: string;
  promptLabel: string;
  promptSetKey?: string | null;
  promptSetStartsLocalDate?: string;
  scheduleMode?: "fixed" | "recurring";
  cycleNumber?: number;
  cycleStartsLocalDate?: string;
  cycleEndsLocalDate?: string;
  prompts: WritingEventPrompt[];
  progressSteps?: WritingEventProgressStep[];
  writePath?: string;
};

export type WritingEventProgressStep = WritingEventPrompt & {
  state: "completed" | "current" | "upcoming";
};

export type DailyWritingPrompt = WritingEventPrompt;
export type DailyWritingCampaignStatus = WritingEventStatus;
export type DailyWritingCampaignProgressStep = WritingEventProgressStep;

export const DAILY_WRITING_CAMPAIGN_KEY = "glsoop-monthly-writing-project-prototype";
export const DAILY_WRITING_CAMPAIGN_TITLE = "글숲 한달 글쓰기 프로젝트";
export const DAILY_WRITING_CAMPAIGN_SUBTITLE = "매일 하나의 글감으로 30일 동안 글을 쌓아가요.";
export const DAILY_WRITING_CAMPAIGN_TOTAL_DAYS = 30;

export function getWritingEventProgressSteps(
  status: WritingEventStatus
): WritingEventProgressStep[] {
  if (Array.isArray(status.progressSteps)) return status.progressSteps;
  const prompts = status.prompts;

  return prompts.map((prompt) => {
    let state: WritingEventProgressStep["state"] = "upcoming";
    if (prompt.day < status.currentDay) {
      state = "completed";
    } else if (prompt.day === status.currentDay) {
      state = "current";
    }

    return {
      ...prompt,
      state,
    };
  });
}

export function getWritingEventFocusSteps(
  status: WritingEventStatus,
  steps = getWritingEventProgressSteps(status)
): WritingEventProgressStep[] {
  if (steps.length <= 3) return steps;

  const currentIndex = Math.max(
    0,
    steps.findIndex((step) => step.day === status.currentDay)
  );
  const maxStartIndex = Math.max(0, steps.length - 3);
  const startIndex = Math.min(Math.max(currentIndex - 1, 0), maxStartIndex);

  return steps.slice(startIndex, startIndex + 3);
}

export function buildWritingEventPromptWritePath(status: WritingEventStatus) {
  if (status.writePath) return status.writePath;
  const params = new URLSearchParams({
    campaignKey: status.campaignKey,
    campaignPromptKey: status.prompt.key,
    promptTitle: status.prompt.title,
    promptBody: status.prompt.body,
    promptCategory: status.prompt.defaultCategory,
    promptTags: status.prompt.suggestedHashtags.join(","),
    promptSource: status.title,
    promptDay: String(status.prompt.day),
  });

  return `/write?${params.toString()}`;
}

// Current callers always pass server-derived status. Never create a local
// calendar fallback when the server marks a campaign inactive.
export function getDailyWritingCampaignProgressSteps(status: WritingEventStatus) {
  return getWritingEventProgressSteps(status);
}

export function getDailyWritingCampaignFocusSteps(
  status: WritingEventStatus,
  steps = getWritingEventProgressSteps(status)
) {
  return getWritingEventFocusSteps(status, steps);
}

export function buildDailyWritingPromptWritePath(status: WritingEventStatus) {
  return buildWritingEventPromptWritePath(status);
}
