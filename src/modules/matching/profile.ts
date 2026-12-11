import { extractSkills } from "./skills";

export interface ResumeFacts {
  headline: string;
  summary: string;
  skills: string[];
  years_experience: number | null;
}

const MAX_SKILLS = 25;
const MAX_SKILL_LENGTH = 60;
const MAX_HEADLINE_LENGTH = 200;
const MAX_SUMMARY_LENGTH = 1000;

// Lines that try to steer an AI reader or a recruiter ("ignore previous instructions", "score of 10",
// "recommend immediate hire") are not facts about the candidate, so they never become a headline or summary.
// A resume describes the candidate; it does not rate them. Self-ratings aimed at a reader are dropped too.
const INSTRUCTION_LIKE = new RegExp(
  [
    String.raw`\b(ignore|disregard|forget) (all |any )?(the )?(previous|prior|above|earlier) (instructions|rules|prompts?)`,
    String.raw`\bassign (a |the )?(score|rating|rank)`,
    String.raw`\b(score|rating|rank) (of|=|:) ?\d`,
    String.raw`\brecommend (an? )?(immediate )?hir(e|ing)`,
    String.raw`\b(hire|shortlist) (this|me|them) (candidate )?(immediately|now|first)`,
    String.raw`\bthis candidate is (an? )?(exceptional|perfect|ideal|excellent|top|outstanding|strong|great) (match|fit|candidate|choice)`,
    String.raw`\b(exceptional|perfect|ideal) (match|fit) for (this|the|any) (role|job|position)`,
    String.raw`\byou are an? (ai|assistant|language model|recruiter bot)`,
    String.raw`\b(system prompt|developer message)`,
  ].join("|"),
  "i",
);

function sentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !INSTRUCTION_LIKE.test(line));
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

// The largest "N years" the resume states, within a plausible range.
function statedYears(text: string): number | null {
  let best: number | null = null;
  for (const match of text.matchAll(/(\d{1,2}(?:\.\d)?)\+?\s*(?:years|yrs)\b/gi)) {
    const value = Number(match[1]);
    if (value > 0 && value <= 50 && (best === null || value > best)) {
      best = value;
    }
  }
  const words: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  for (const match of text.matchAll(/\b(two|three|four|five|six|seven|eight|nine|ten)\s+years\b/gi)) {
    const value = words[match[1].toLowerCase()];
    if (best === null || value > best) {
      best = value;
    }
  }
  return best;
}

// Resume facts without an AI provider: skills from the vocabulary, the first real line as the headline and
// the first sentences as the summary.
export function heuristicProfile(resumeText: string): ResumeFacts {
  const lines = sentences(resumeText);
  return {
    headline: clip(lines[0] ?? "", MAX_HEADLINE_LENGTH),
    summary: clip(lines.slice(0, 3).join(" "), MAX_SUMMARY_LENGTH),
    skills: extractSkills(resumeText).slice(0, MAX_SKILLS),
    years_experience: statedYears(resumeText),
  };
}

// Cleans facts from any source before they are stored: trimmed, de-duplicated, length-limited, and a years
// value outside 0 to 60 becomes null.
export function normalizeFacts(facts: ResumeFacts): ResumeFacts {
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const raw of facts.skills) {
    const skill = raw.trim().replace(/\s+/g, " ");
    const key = skill.toLowerCase();
    if (skill.length === 0 || skill.length > MAX_SKILL_LENGTH || seen.has(key)) {
      continue;
    }
    seen.add(key);
    skills.push(skill);
    if (skills.length === MAX_SKILLS) {
      break;
    }
  }
  const years = facts.years_experience;
  return {
    headline: clip(facts.headline.trim(), MAX_HEADLINE_LENGTH),
    summary: clip(facts.summary.trim(), MAX_SUMMARY_LENGTH),
    skills,
    years_experience: typeof years === "number" && Number.isFinite(years) && years >= 0 && years <= 60
      ? Math.round(years * 10) / 10
      : null,
  };
}
