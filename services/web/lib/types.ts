export const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;
export type Stage = (typeof STAGES)[number];

export interface Me {
  id: string;
  email: string;
  role: "admin" | "recruiter" | "interviewer";
  company_id: string;
  company_name: string;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  status: "open" | "closed";
  headcount: number;
  created_at: string;
}

export interface JobDetail extends Job {
  stage_counts: Record<Stage, number>;
  application_count: number;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  resume_text?: string;
  created_at: string;
}

export interface ApplicationSummary {
  id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  job_id: string;
  job_title: string;
  stage: Stage;
  created_at: string;
  updated_at: string;
}

export interface ApplicationDetail extends ApplicationSummary {
  job_status: "open" | "closed";
}

export interface Note {
  id: string;
  application_id: string;
  author_id: string;
  author_email: string;
  body: string;
  created_at: string;
}

export interface Slot {
  id: string;
  job_id: string;
  interviewer_id: string;
  interviewer_email: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  booked: number;
}

export interface Interview {
  id: string;
  application_id: string;
  slot_id: string;
  created_at: string;
  starts_at: string;
  ends_at: string;
  interviewer_email?: string;
}

export interface Stats {
  open_jobs: number;
  closed_jobs: number;
  candidates: number;
  applications: number;
  stages: Record<Stage, number>;
  slots: number;
  interviews: number;
  upcoming_interviews: {
    id: string;
    application_id: string;
    candidate_name: string;
    job_title: string;
    starts_at: string;
    ends_at: string;
    interviewer_email: string;
  }[];
  recent_applications: {
    id: string;
    candidate_name: string;
    job_title: string;
    stage: Stage;
    created_at: string;
  }[];
}

export interface PublicJob extends Job {
  company_name: string;
}

export interface Match {
  candidate_id: string;
  name: string;
  email: string;
  score: number;
  similarity: number;
  matched_skills: string[];
  missing_skills: string[];
  application_id: string | null;
  stage: Stage | null;
}

export interface JobMatches {
  job_id: string;
  job_title: string;
  job_skills: string[];
  method: string;
  matches: Match[];
}

export interface CandidateProfile {
  candidate_id: string;
  headline: string;
  summary: string;
  skills: string[];
  years_experience: number | null;
  source: "claude" | "heuristic";
  model: string | null;
  analyzed_at: string;
  fallback_reason?: string | null;
}

export interface AiStatus {
  llm_configured: boolean;
  model: string | null;
  resume_analysis: string;
  assistant: boolean;
  matching: string;
}

export interface AskAnswer {
  answer: string;
  model: string;
  job_id: string | null;
  candidate_id: string | null;
}
