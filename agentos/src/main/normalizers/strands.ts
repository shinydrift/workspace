import { parseStrandsOutput } from '../../shared/strandsOutput';
import type { NormalizedMessageInput, NormalizedMessageResult, TokenUsage } from './types';
import { buildPlainTextResult, buildStreamResult } from './types';

function parseUsage(usage: string | undefined): TokenUsage | undefined {
  const count = (pattern: RegExp) => Number(usage?.match(pattern)?.[1] ?? 0);
  const inputTokens = count(/(\d+) in\b/);
  const outputTokens = count(/(\d+) out\b/);
  if (inputTokens === 0 && outputTokens === 0) return undefined;
  return { inputTokens, outputTokens, cacheReadTokens: count(/(\d+)r\b/), cacheCreationTokens: count(/(\d+)w\b/) };
}

export function normalizeStrands(input: NormalizedMessageInput): NormalizedMessageResult {
  if (input.role !== 'assistant') return buildPlainTextResult(input);
  const raw = input.raw ?? input.text;
  const { blocks, usage } = parseStrandsOutput(raw);
  if (blocks.length === 0) return buildPlainTextResult(input);
  return { ...buildStreamResult(input, 'strands', blocks, raw), tokenUsage: parseUsage(usage) };
}
