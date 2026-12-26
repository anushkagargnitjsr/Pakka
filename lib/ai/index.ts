/**
 * Scoped AI helper module.
 * Strictly limited to:
 *  (a) parsing plain-language goals into structured fields, and
 *  (b) explaining deterministic engine results in simple language.
 * Never calculates money math, picks an allocation, or invents a number.
 */

export * from "./schemas";
export * from "./guardrails";
export * from "./templates";
export { callGeminiJson } from "./gemini";
