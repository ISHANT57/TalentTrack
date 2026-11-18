// Public surface of the candidates module. Other code imports only this file.
export { createCandidate, getCandidateById, listCandidates, searchCandidates } from "./candidates";
export type { CandidateDetail, CandidateSummary } from "./candidates";
export {
  MAX_TAG_LENGTH,
  addTag,
  candidateBelongsToCompany,
  listTags,
  normalizeTag,
  removeTag,
} from "./tags";
