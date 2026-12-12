/**
 * Segmentation (spec §6.2): split a (masked) document into sentence segments with a
 * speaker each. Offsets are into the given text; `text === source.slice(span)` always.
 * Pure TypeScript: no React, Next or AI SDK imports.
 */
import { fillLines, FILL_SPEAKER } from '../fill';
import { transcriptLines } from '../transcripts';
import { QUOTED_SPEAKER, type DocId, type Segment, type TranscriptSource } from '../types';

export interface SegmentOptions { chat: boolean }

const CLIENT = 'client';
const MAX_GENERIC_NAME_CHARS = 30;

/** `[dd/mm/yy, hh:mm(:ss)( AM)] Name: msg`; U+200E is the mark some exports prepend. */
const WA_BRACKET =
  /^\u200E?\[\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202F]*[AaPp]\.?[Mm]\.?)?\]\s*([^:\n]+?):[ \t]?/u;
/** `dd/mm/yyyy, hh:mm( am) - Name: msg`. */
const WA_DASH =
  /^\u200E?\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202F]*[AaPp]\.?[Mm]\.?)?\s+-\s+([^:\n]+?):[ \t]?/u;
/** Timestamp prefixes alone: WhatsApp system lines ("Messages are encrypted", "X joined"). */
const WA_SYSTEM =
  /^\u200E?(?:\[\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202F]*[AaPp]\.?[Mm]\.?)?\]|\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202F]*[AaPp]\.?[Mm]\.?)?\s+-)\s*/u;
/** Speaker given to WhatsApp system lines; never a client, so rules cannot read them as client facts. */
export const SYSTEM_SPEAKER = 'system';
/** Generic `Name: msg`: 1–3 words of letters; the colon must be followed by whitespace or end. */
const GENERIC = /^[ \t]*([\p{L}\p{M}]+(?: [\p{L}\p{M}]+){0,2}):(?=\s|$)[ \t]?/u;

// Email quoted history (Round 3, I3.a): whole lines, anchored at line start/end, no \b.
const QUOTE_LINE = /^[ \t]*>/u;
const ON_START = /^[ \t]*On[ \t]/u;
const WROTE_END = /wrote:[ \t]*$/u;
const MAX_HEADER_CHARS = 300;
const FORWARD = /^[ \t]*(?:-{2,}[ \t]*(?:Forwarded message|Original Message)[ \t]*-{2,}|Begin forwarded message:)[ \t]*$/iu;
const SIGNATURE = /^-- ?$/u;
const FOOTER = /^[ \t]*(?:Sent from my [\p{L}\p{N} ]+|Get Outlook for [\p{L}\p{N} ]+)[ \t]*$/iu;
const OUTLOOK_FROM = /^[ \t]*From:[ \t]+\S/u;
const OUTLOOK_SENT = /^[ \t]*(?:Sent|Date):[ \t]+\S/u;
const OUTLOOK_TO = /^[ \t]*(?:To|Subject):[ \t]/u;
const OUTLOOK_WINDOW = [1, 2, 3, 4] as const;

/**
 * Which lines are quoted history, not the sender's current words: ">" lines, and everything from
 * a reply header ("On … wrote:", also wrapped over two lines), a forwarded / original-message
 * marker, an Outlook From/Sent/To block, a "--" signature line or a mobile footer onwards.
 * "Regards, Name" is deliberately not detected: it would eat real content.
 */
function quotedLines(text: string, lines: readonly Line[]): boolean[] {
  const at = (i: number) => (i < lines.length ? text.slice(lines[i].start, lines[i].end) : '');
  const out = lines.map((_, i) => QUOTE_LINE.test(at(i)));
  for (let i = 0; i < lines.length; i++) {
    const l = at(i);
    const header =
      (ON_START.test(l) && l.length <= MAX_HEADER_CHARS && (WROTE_END.test(l) || WROTE_END.test(at(i + 1))))
      || FORWARD.test(l) || SIGNATURE.test(l) || FOOTER.test(l)
      || (OUTLOOK_FROM.test(l) && OUTLOOK_WINDOW.some((k) => OUTLOOK_SENT.test(at(i + k))) && OUTLOOK_WINDOW.some((k) => OUTLOOK_TO.test(at(i + k))));
    if (header) {
      for (let k = i; k < lines.length; k++) out[k] = true;
      break;
    }
  }
  return out;
}

/** A run of sentence terminators followed by whitespace or end of the range. */
const TERMINATOR = /[.?!\u0964]+(?=\s|$)/gu;
/** Abbreviations after which a single `.` does not end a sentence (compared lowercase). */
const ABBREVIATIONS = new Set(['rs.', 'e.g.', 'i.e.', 'mr.', 'mrs.', 'dr.', 'no.', 'approx.', 'vs.']);
const LEADING_NON_LETTERS = /^[^\p{L}]+/u;

interface Line { start: number; end: number }
interface ChatLine { speaker: string; msgStart: number }
type LineKind = { kind: 'wa' | 'generic'; chat: ChatLine } | { kind: 'plain' };

function splitLines(text: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === '\n') {
      const end = i > start && text[i - 1] === '\r' ? i - 1 : i;
      lines.push({ start, end });
      start = i + 1;
    }
  }
  return lines;
}

function classify(text: string, line: Line): LineKind {
  const s = text.slice(line.start, line.end);
  for (const re of [WA_BRACKET, WA_DASH]) {
    const m = re.exec(s);
    if (m) return { kind: 'wa', chat: { speaker: m[1].trim(), msgStart: line.start + m[0].length } };
  }
  const sys = WA_SYSTEM.exec(s);
  if (sys) return { kind: 'wa', chat: { speaker: SYSTEM_SPEAKER, msgStart: line.start + sys[0].length } };
  const g = GENERIC.exec(s);
  if (g && g[1].length <= MAX_GENERIC_NAME_CHARS) {
    return { kind: 'generic', chat: { speaker: g[1], msgStart: line.start + g[0].length } };
  }
  return { kind: 'plain' };
}

/**
 * Chat line per input line, or null for continuation/plain lines.
 * WhatsApp lines always count; generic lines count only when ≥ 2 exist and no
 * WhatsApp line was found (inside a WhatsApp export, `Note: x` is message text).
 */
function parseChat(text: string, lines: Line[]): Array<ChatLine | null> {
  const kinds = lines.map((l) => classify(text, l));
  const hasWa = kinds.some((k) => k.kind === 'wa');
  const genericCount = kinds.filter((k) => k.kind === 'generic').length;
  const useGeneric = !hasWa && genericCount >= 2;
  return kinds.map((k) => {
    if (k.kind === 'wa') return k.chat;
    if (k.kind === 'generic' && useGeneric) return k.chat;
    return null;
  });
}

/** True when the terminator run at `runStart` is a lone `.` closing a known abbreviation. */
function isAbbreviation(text: string, rangeStart: number, runStart: number, runEnd: number): boolean {
  if (runEnd - runStart !== 1 || text[runStart] !== '.') return false;
  let i = runStart;
  while (i > rangeStart && !/\s/u.test(text[i - 1])) i--;
  const token = text.slice(i, runEnd).replace(LEADING_NON_LETTERS, '').toLowerCase();
  return ABBREVIATIONS.has(token);
}

/** Sentence ranges (untrimmed) inside [start, end). */
function splitSentences(text: string, start: number, end: number): Line[] {
  const part = text.slice(start, end);
  const out: Line[] = [];
  let from = 0;
  TERMINATOR.lastIndex = 0;
  for (let m = TERMINATOR.exec(part); m; m = TERMINATOR.exec(part)) {
    const runEnd = m.index + m[0].length;
    if (isAbbreviation(text, start, start + m.index, start + runEnd)) continue;
    out.push({ start: start + from, end: start + runEnd });
    from = runEnd;
  }
  if (from < part.length) out.push({ start: start + from, end });
  return out;
}

function trimRange(text: string, r: Line): Line {
  let { start, end } = r;
  while (start < end && /\s/u.test(text[start])) start++;
  while (end > start && /\s/u.test(text[end - 1])) end--;
  return { start, end };
}

function idPrefix(doc: DocId): string {
  return doc === 'request' ? 'S' : `R${doc.slice('reply-'.length)}-S`;
}

/** Splits `text` into trimmed sentence segments with ids and speakers. */
export function segmentText(text: string, doc: DocId, opts: SegmentOptions): Segment[] {
  const lines = splitLines(text);
  // A filled client-link reply (core/fill.ts): our header and questions are never the client's words.
  const fill = fillLines(text);
  const chat = fill
    ? fill.map((f) => (f.kind === 'header' || f.kind === 'question' ? { speaker: FILL_SPEAKER, msgStart: f.msgStart } : { speaker: CLIENT, msgStart: f.msgStart }))
    : opts.chat ? parseChat(text, lines) : lines.map(() => null);
  // In a chat, ">" and "On … wrote:" are message text; quoted history is an email thing.
  const quoted = opts.chat || fill ? lines.map(() => false) : quotedLines(text, lines);
  const transcribed = transcriptLines(lines.map((l) => text.slice(l.start, l.end)));
  const prefix = idPrefix(doc);
  const segments: Segment[] = [];
  let speaker = CLIENT;
  lines.forEach((line, i) => {
    if (transcribed[i] === 'marker') return; // our own marker line, never anyone's words
    const c = chat[i];
    let msgStart = line.start;
    if (c) {
      speaker = c.speaker;
      msgStart = c.msgStart;
    }
    for (const raw of splitSentences(text, msgStart, line.end)) {
      const r = trimRange(text, raw);
      if (r.end <= r.start) continue;
      segments.push({
        id: `${prefix}${segments.length + 1}`,
        doc,
        speaker: quoted[i] ? QUOTED_SPEAKER : speaker,
        span: { doc, start: r.start, end: r.end },
        text: text.slice(r.start, r.end),
        ...(transcribed[i] ? { transcribed: transcribed[i] as TranscriptSource } : {}),
      });
    }
  });
  return segments;
}

/** Distinct chat speaker names in order of first appearance; [] when the text is not chat-like. */
/**
 * True when the text contains a WhatsApp export line from a person (`[date, time] Name: …` or
 * `date, time - Name: …`). Used to switch chat mode on automatically: read as plain text, a
 * freelancer's price would count as the client's and a timestamp as a deadline. Generic
 * `Name: message` lines do not count — "Budget: 20k" looks the same.
 */
export function isWhatsAppChat(text: string): boolean {
  return splitLines(text).some((line) => {
    const k = classify(text, line);
    return k.kind === 'wa' && k.chat.speaker !== SYSTEM_SPEAKER;
  });
}

/**
 * Words that start labelled request lines ("Budget: 20k") or email boilerplate, never a speaker.
 * Compared lowercase against the whole generic name.
 */
const LABEL_NAMES = new Set([
  'budget', 'deadline', 'pages', 'page', 'timeline', 'note', 'notes', 'subject', 'scope', 'features', 'feature',
  'project', 'requirements', 'requirement', 'deliverables', 'deliverable', 'design', 'content', 'platform', 'revisions',
  'payment', 'price', 'cost', 'date', 'time', 'name', 'email', 'phone', 'website', 'app', 'address', 'hi', 'hello',
  'hey', 'dear', 'thanks', 'regards', 're', 'fwd', 'to', 'from', 'cc', 'sent', 'ps', 'style', 'colours', 'colors',
  'logo', 'fonts', 'size', 'goal', 'goals', 'audience', 'reference', 'references', 'example', 'examples', 'q', 'a',
]);
const MIN_GENERIC_LINES = 3;

/**
 * Turns chat mode on by itself (F5): a WhatsApp export, or generic `Name: message` lines that read
 * as a conversation — at least two people, at least three such lines making up half the text, one
 * person speaking more than once, and no "name" that is a field label. A request written as
 * labelled lines ("Budget: 20k / Deadline: 20 Dec") never qualifies: labels don't take turns.
 */
export function isChatLike(text: string): boolean {
  if (isWhatsAppChat(text)) return true;
  const lines = splitLines(text).filter((l) => text.slice(l.start, l.end).trim() !== '');
  const counts = new Map<string, number>();
  let generic = 0;
  for (const line of lines) {
    const k = classify(text, line);
    if (k.kind !== 'generic') continue;
    if (LABEL_NAMES.has(k.chat.speaker.toLowerCase())) return false;
    generic += 1;
    counts.set(k.chat.speaker, (counts.get(k.chat.speaker) ?? 0) + 1);
  }
  return counts.size >= 2
    && generic >= MIN_GENERIC_LINES
    && generic * 2 >= lines.length
    && [...counts.values()].some((n) => n >= 2);
}

export function detectChatSpeakers(text: string): string[] {
  const names: string[] = [];
  for (const c of parseChat(text, splitLines(text))) {
    if (c && c.speaker !== SYSTEM_SPEAKER && !names.includes(c.speaker)) names.push(c.speaker);
  }
  return names;
}

/** Offsets of the lines that start a WhatsApp message (a person's or a system line), in order. */
export function messageStarts(text: string): number[] {
  return splitLines(text).filter((l) => classify(text, l).kind === 'wa').map((l) => l.start);
}
