import type { Stage } from "./types";

export const STAGE_LABEL: Record<Stage, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
};

export const STAGE_BLURB: Record<Stage, string> = {
  applied: "New applications waiting for a first look",
  screening: "Being reviewed by a recruiter",
  interview: "Interviews booked or under way",
  offer: "An offer is out",
  hired: "Accepted and on the team",
  rejected: "Closed out",
};

// CSS custom property that holds the dot colour for each stage.
export const STAGE_COLOR: Record<Stage, string> = {
  applied: "var(--st-applied-dot)",
  screening: "var(--st-screening-dot)",
  interview: "var(--st-interview-dot)",
  offer: "var(--st-offer-dot)",
  hired: "var(--st-hired-dot)",
  rejected: "var(--st-rejected-dot)",
};
