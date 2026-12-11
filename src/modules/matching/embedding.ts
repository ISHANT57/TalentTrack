import { createHash } from "node:crypto";
import { extractSkills } from "./skills";

// Local text embeddings by feature hashing: words, word pairs and named skills are hashed into a fixed
// number of dimensions, weighted by log term frequency, and the vector is scaled to length 1. It needs no
// external provider, costs nothing per call and gives the same vector for the same text every time.
// Cosine similarity between two vectors then measures how much vocabulary two texts share.
export const EMBEDDING_DIMENSIONS = 512;

// Bump when the algorithm changes, so every stored vector is rebuilt (the hash covers this prefix).
export const EMBEDDING_VERSION = "v1";

const STOPWORDS = new Set(
  (
    "a an and are as at be been but by can for from has have he her his i in into is it its of on or our " +
    "she so than that the their them they this to was we were will with you your who what which when where " +
    "also about over more most very not no yes all any each other such only own same just than then there " +
    "these those through during before after above below up down out off again further once here why how"
  ).split(" "),
);

function tokens(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/node\.js/g, "nodejs")
    .replace(/next\.js/g, "nextjs")
    .replace(/c\+\+/g, "cplusplus")
    .replace(/c#/g, "csharp")
    .replace(/\.net\b/g, "dotnet");
  return normalized
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token) && !/^\d+$/.test(token));
}

// 32-bit FNV-1a.
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function embedText(text: string): number[] {
  const weights = new Map<string, number>();
  const add = (feature: string, weight: number) => weights.set(feature, (weights.get(feature) ?? 0) + weight);

  const words = tokens(text);
  for (let i = 0; i < words.length; i += 1) {
    add(`w:${words[i]}`, 1);
    if (i + 1 < words.length) {
      add(`b:${words[i]}_${words[i + 1]}`, 0.5);
    }
  }
  // Named skills count extra, so two texts that share "kubernetes" are closer than two that share "team".
  for (const skill of extractSkills(text)) {
    add(`s:${skill}`, 3);
  }

  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  for (const [feature, weight] of weights) {
    // Log term frequency: the tenth mention of a word adds far less than the first.
    const value = weight >= 1 ? 1 + Math.log(weight) : weight;
    const index = hash(feature) % EMBEDDING_DIMENSIONS;
    // A second hash picks the sign, so features that share a dimension tend to cancel out rather than add up.
    const sign = hash(`${feature}#`) & 1 ? 1 : -1;
    vector[index] += sign * value;
  }

  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (norm === 0) {
    // An empty text gets a fixed unit vector, so pgvector never divides by zero. Empty resumes are left out
    // of matching anyway.
    vector[0] = 1;
    return vector;
  }
  return vector.map((value) => value / norm);
}

// pgvector's text form, rounded to keep the payload small.
export function toPgVector(vector: number[]): string {
  return `[${vector.map((value) => (value === 0 ? "0" : value.toFixed(5))).join(",")}]`;
}

// md5 of the versioned text. Postgres computes the same value with md5('v1:' || text), so stale vectors
// can be found in SQL.
export function sourceHash(text: string): string {
  return createHash("md5").update(`${EMBEDDING_VERSION}:${text}`, "utf8").digest("hex");
}
