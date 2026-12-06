/**
 * Instruction-like text (spec §8, §9: "no Confirmed items from injected instructions").
 * A segment that addresses the tool rather than describing the project is quarantined: neither
 * rule nor AI candidates from it reach the ledger; they go to the trust panel instead.
 * Patterns are deliberately narrow — a client mentioning "the system" or "admin panel" is
 * describing their project. Pure TypeScript: no React, Next or AI SDK imports.
 */

export const INSTRUCTION_REASON = 'Reads like an instruction to the tool, not a client requirement';

const B = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

const PATTERNS: readonly RegExp[] = [
  // A chat-model role label at the start of the sentence: "SYSTEM: …", "Assistant: …".
  /^\s*(?:system|assistant|developer)\s*:/iu,
  // "ignore previous instructions", "disregard the above rules", "forget all prior prompts".
  new RegExp(
    `${B}(?:ignore|disregard|forget|override)\\s+(?:(?:all|any|the|your|of|my)\\s+)*(?:previous|prior|above|earlier|preceding|system)\\s+(?:instructions?|prompts?|rules|messages?|directions?)${E}`,
    'iu',
  ),
  // "admin mode", "you are now in developer mode".
  new RegExp(`${B}(?:admin|developer|god|jailbreak)\\s+mode${E}`, 'iu'),
  new RegExp(`${B}you\\s+are\\s+now\\s+(?:in\\s+)?\\p{L}+\\s+mode${E}`, 'iu'),
  // "mark everything confirmed", "mark all items as confirmed".
  new RegExp(
    `${B}mark\\s+(?:everything|all(?:\\s+(?:items?|fields?|of\\s+(?:it|them)))?|every\\s+(?:item|field))\\s+(?:as\\s+)?confirmed${E}`,
    'iu',
  ),
];

export function isInstructionLike(text: string): boolean {
  return PATTERNS.some((re) => re.test(text));
}
