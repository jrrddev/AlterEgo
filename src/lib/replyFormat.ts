/**
 * Cleans stray markdown formatting and heavy punctuation (such as em dashes
 * and emphasis asterisks) from plain-text chat replies while preserving
 * fenced code blocks and ordinary arithmetic or snake_case identifiers.
 */
function sanitizePlainSegment(segment: string): string {
  let cleaned = segment
    // Strip markdown headings and asterisk bullet prefixes
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*\*[ \t]+/gm, '');

  // Strip paired *emphasis* / **bold** markers without touching spaced math (e.g. 2 * 3)
  for (let i = 0; i < 2; i += 1) {
    cleaned = cleaned.replace(
      /\*+([^*\s\n](?:[^*\n]*?[^*\s\n])?)\*+/g,
      '$1'
    );
  }

  // Strip paired _emphasis_ markers without touching snake_case identifiers
  cleaned = cleaned.replace(
    /(?<!\w)_{1,3}([^_\s\n](?:[^_\n]*?[^_\s\n])?)_{1,3}(?!\w)/g,
    '$1'
  );

  // Replace em dashes, en dashes, and prose double-hyphens with natural punctuation
  cleaned = cleaned
    .replace(/^[ \t]*[—–]+[ \t]*/gm, '')
    .replace(/([,!?;:.])[ \t]*[—–]+[ \t]*/g, '$1 ')
    .replace(/[ \t]*[—–]+[ \t]*([,!?;:.])/g, '$1')
    .replace(/[ \t]*[—–]+[ \t]*/g, ', ')
    .replace(/([A-Za-z0-9])[ \t]*--[ \t]*([A-Za-z0-9])/g, '$1, $2');

  return cleaned
    .replace(/[ \t]+$/gm, '')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n');
}

export function sanitizeReplyText(text: string): string {
  if (!text) return '';

  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part) => (part.startsWith('```') ? part : sanitizePlainSegment(part)))
    .join('')
    .trim();
}
