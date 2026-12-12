// eslint-disable-next-line @typescript-eslint/no-var-requires
import * as ArabicReshaper from 'arabic-reshaper';

/**
 * Arabic shaping + bidi for server-side PDF rendering (pdfkit has no shaping
 * engine). Pipeline per line:
 *   1. reshape logical Arabic into presentation forms (joined glyphs)
 *   2. simplified bidi pass with RTL base direction: reverse Arabic runs,
 *      keep LTR runs (numbers/latin) in logical order, reorder the runs
 *      right-to-left, and mirror paired brackets inside RTL runs.
 */

const ARABIC_RANGE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

const LTR_RUN = /[0-9A-Za-z.,%()+\-/$€£:']+/;
const NEUTRAL = /[\s،؛؟!·—–\-«»"'|:]/;

interface Run {
  rtl: boolean;
  text: string;
}

export function shapeArabic(text: string): string {
  return text
    .split('\n')
    .map((line) => shapeLine(line))
    .join('\n');
}

function shapeLine(line: string): string {
  if (!ARABIC_RANGE.test(line)) return line;

  const reshaped = (ArabicReshaper as unknown as { convertArabic: (s: string) => string }).convertArabic(
    line,
  );
  const runs = splitRuns(reshaped);
  if (runs.length === 1 && !runs[0].rtl) return reshaped;

  // RTL base: visual left→right order is the reverse of the logical run order.
  let visual = '';
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const run = runs[i];
    visual += run.rtl ? reverseWithMirroring(run.text) : run.text;
  }
  return visual;
}

/** Groups the reshaped string into RTL (Arabic + neutrals) and LTR (digits/latin) runs. */
function splitRuns(s: string): Run[] {
  const runs: Run[] = [];
  let buffer = '';
  let bufferRtl = false;

  const flush = (): void => {
    if (buffer.length > 0) {
      runs.push({ rtl: bufferRtl, text: buffer });
      buffer = '';
    }
  };

  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ARABIC_RANGE.test(ch)) {
      if (buffer && !bufferRtl) flush();
      bufferRtl = true;
      buffer += ch;
      i += 1;
    } else if (NEUTRAL.test(ch)) {
      // Neutral characters stick to the current run so spaces stay attached.
      buffer += ch;
      i += 1;
    } else {
      const match = LTR_RUN.exec(s.slice(i));
      const ltrToken = match ? match[0] : ch;
      if (buffer && bufferRtl) flush();
      bufferRtl = false;
      buffer += ltrToken;
      i += ltrToken.length;
    }
  }
  flush();
  return runs;
}

const MIRROR: Record<string, string> = {
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
  '<': '>',
  '>': '<',
  '«': '»',
  '»': '«',
};

function reverseWithMirroring(s: string): string {
  let out = '';
  for (let i = s.length - 1; i >= 0; i -= 1) {
    const ch = s[i];
    out += MIRROR[ch] ?? ch;
  }
  return out;
}
