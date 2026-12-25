import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CODEX_REASONING_VALUES,
  MODEL_LABEL,
  PROVIDER_MODELS,
  PROVIDERS,
  isKnownProviderModel,
  normalizeCodexReasoning,
  normalizeProviderOrder,
} from '../../src/shared/types/provider';
import { calcCostUsdMicro } from '../../src/shared/pricing';

test('provider model menus expose the current official agent models', () => {
  assert.deepEqual(PROVIDER_MODELS.claude, [
    'claude-fable-5-2',
    'claude-opus-5-6',
    'claude-sonnet-5-6',
    'claude-haiku-5-5',
  ]);
  assert.deepEqual(PROVIDER_MODELS.codex, ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna']);
  assert.deepEqual(PROVIDER_MODELS.gemini, [
    'gemini-helium',
    'gemini-4-carbon',
    'gemini-4-neon',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-pro-preview',
    'gemini-3.1-flash-lite',
  ]);
});

test('legacy models remain valid without appearing in new-selection menus', () => {
  assert.equal(PROVIDER_MODELS.claude.includes('claude-opus-4-7'), false);
  assert.equal(PROVIDER_MODELS.gemini.includes('gemini-3-flash'), false);
  assert.equal(isKnownProviderModel('claude', 'claude-opus-4-7'), true);
  assert.equal(isKnownProviderModel('gemini', 'gemini-3-flash'), true);
  assert.equal(PROVIDER_MODELS.claude.includes('claude-fable-5'), false);
  assert.equal(isKnownProviderModel('claude', 'claude-fable-5'), true);
  assert.equal(isKnownProviderModel('claude', 'claude-opus-5'), true);
  assert.equal(PROVIDER_MODELS.codex.includes('gpt-5.6-sol'), false);
  assert.equal(isKnownProviderModel('codex', 'gpt-5.6-sol'), true);
  assert.deepEqual(normalizeProviderOrder([{ provider: 'claude', model: 'claude-opus-4-7' }]), [
    {
      provider: 'claude',
      backend: undefined,
      model: 'claude-opus-4-7',
      baseUrl: undefined,
      effort: undefined,
      reasoning: undefined,
    },
  ]);
});

test('every offered model has a display label', () => {
  for (const model of Object.values(PROVIDER_MODELS).flat()) assert.ok(MODEL_LABEL[model], model);
});

test('models dropped from the menus stay valid for saved settings', () => {
  const dropped = {
    claude: ['claude-opus-5-5', 'claude-sonnet-5-5'],
    'claude-interactive': ['claude-opus-5-5', 'claude-sonnet-5-5'],
    codex: ['gpt-6.2-astra'],
    gemini: ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-2.5-pro', 'gemini-2.5-flash'],
    opencode: ['anthropic/claude-opus-4-8', 'openai/gpt-5.5', 'google/gemini-3-pro'],
    strands: ['anthropic/claude-opus-5-5', 'bedrock/global.anthropic.claude-sonnet-5'],
  } as const;
  for (const [provider, models] of Object.entries(dropped)) {
    for (const model of models) {
      assert.equal(PROVIDER_MODELS[provider as keyof typeof dropped].includes(model), false, model);
      assert.equal(isKnownProviderModel(provider as keyof typeof dropped, model), true, model);
    }
  }
});

test('claude-interactive is not offered but saved entries still load', () => {
  assert.equal(PROVIDERS.includes('claude-interactive'), false);
  const [entry] = normalizeProviderOrder([{ provider: 'claude-interactive', model: 'claude-opus-5-5' }]);
  assert.equal(entry.provider, 'claude-interactive');
  assert.equal(entry.model, 'claude-opus-5-5');
});

test('Codex reasoning levels match current config values and migrate extra-high', () => {
  assert.deepEqual(CODEX_REASONING_VALUES, ['none', 'low', 'medium', 'high', 'xhigh', 'max']);
  assert.equal(normalizeCodexReasoning('extra-high'), 'xhigh');
  assert.equal(normalizeCodexReasoning('ultra'), undefined);
});

test('new model pricing uses current standard token rates', () => {
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'claude-fable-5-2'), 48_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'claude-opus-5-6'), 24_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'claude-sonnet-5-6'), 12_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-6.3-astra'), 48_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-6.1-terra'), 6_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gemini-4-carbon'), 24_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gemini-helium'), 9_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'claude-opus-5-5'), 24_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'claude-sonnet-5-5'), 12_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'claude-haiku-5-5'), 600_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-6.2-astra'), 48_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-6.2-sol'), 12_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-6-luna'), 600_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'claude-opus-5'), 30_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-5.6-sol'), 35_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-5.6-terra'), 17_500_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gpt-5.6-luna'), 7_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gemini-3.6-flash'), 9_000_000);
  assert.equal(calcCostUsdMicro(1_000_000, 1_000_000, 'gemini-3.5-flash-lite'), 2_800_000);
});
