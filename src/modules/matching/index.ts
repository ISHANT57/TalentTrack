// Public surface of the matching module. Other code imports only this file.
export { extractSkills } from "./skills";
export { EMBEDDING_DIMENSIONS, embedText } from "./embedding";
export { heuristicProfile, normalizeFacts } from "./profile";
export type { ResumeFacts } from "./profile";
export {
  getProfile,
  loadCandidateForAnalysis,
  matchCandidatesForJob,
  refreshCandidateEmbeddings,
  saveProfile,
} from "./matching";
export type { CandidateForAnalysis, CandidateProfile, JobMatches, Match } from "./matching";
export { buildAssistantContext } from "./context";
export type { AssistantContext } from "./context";
