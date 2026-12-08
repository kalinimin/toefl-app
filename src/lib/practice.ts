export interface PracticeItem {
  prompt: string;
  responseMode?: 'spoken';
  audio?: string;
  options?: string[];
  pieces?: string[];
  answer?: string;
  explanation?: string;
  model?: string;
  checklist?: string[];
}

export interface PracticeContent {
  format: 'practice-v1';
  instructions: string;
  passage?: string;
  audio?: string | string[];
  items: PracticeItem[];
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.length > 0);
}

function validItem(value: unknown): value is PracticeItem {
  if (!value || typeof value !== 'object') return false;
  const q = value as Record<string, unknown>;
  if (q.responseMode !== undefined && q.responseMode !== 'spoken') return false;
  if (typeof q.prompt !== 'string' || (q.audio !== undefined && typeof q.audio !== 'string')) return false;
  if (q.options !== undefined && (!strings(q.options) || !q.options.includes(String(q.answer)))) return false;
  if (q.pieces !== undefined && !strings(q.pieces)) return false;
  if (q.checklist !== undefined && !strings(q.checklist)) return false;
  if (q.answer !== undefined) return typeof q.answer === 'string' && typeof q.explanation === 'string';
  return q.options === undefined && q.pieces === undefined && typeof q.model === 'string' && strings(q.checklist);
}

export function isPracticeContent(value: unknown): value is PracticeContent {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return c.format === 'practice-v1' && typeof c.instructions === 'string'
    && (c.passage === undefined || typeof c.passage === 'string')
    && (c.audio === undefined || typeof c.audio === 'string' || strings(c.audio))
    && Array.isArray(c.items) && c.items.length > 0 && c.items.every(validItem);
}
