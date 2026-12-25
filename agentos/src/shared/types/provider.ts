export type Provider = 'claude' | 'claude-interactive' | 'codex' | 'gemini' | 'pi' | 'opencode' | 'strands';

export const PROVIDER_LABEL: Record<Provider, string> = {
  claude: 'Claude',
  'claude-interactive': 'Claude (interactive)',
  codex: 'Codex',
  gemini: 'Gemini',
  pi: 'Pi',
  opencode: 'opencode',
  strands: 'Strands',
};

// 'claude-interactive' is no longer offered for new selections, but existing threads and saved settings
// (and imported external Claude sessions) still run on it.
export const PROVIDERS: Provider[] = ['claude', 'codex', 'gemini', 'pi', 'opencode', 'strands'];

// Backend = the API server the harness CLI talks to.
// 'anthropic' | 'openai' | 'google' are the native defaults for each harness.
// 'ollama' and 'openrouter' are alternative backends usable with claude and codex harnesses.
export type ProviderBackend = 'anthropic' | 'openai' | 'google' | 'ollama' | 'openrouter';

export const PROVIDER_BACKEND_LABEL: Record<ProviderBackend, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  google: 'Google',
  ollama: 'Ollama',
  openrouter: 'OpenRouter',
};

// Which backends are valid for each harness.
export const HARNESS_BACKENDS: Record<Provider, ProviderBackend[]> = {
  claude: ['anthropic', 'ollama', 'openrouter'],
  'claude-interactive': ['anthropic'],
  codex: ['openai', 'ollama', 'openrouter'],
  gemini: ['google'],
  pi: ['anthropic'],
  // opencode selects its upstream provider from the `provider/model` model string and reads keys
  // from the environment, so it exposes no Backend column (single entry). Keys for whichever
  // provider the model targets are injected at launch (see threadStartConfig).
  opencode: ['anthropic'],
  // Like opencode, Strands picks its upstream provider from the `provider/model` string.
  strands: ['anthropic'],
};

// Native default backend per harness — used when backend is undefined.
export const DEFAULT_BACKEND: Record<Provider, ProviderBackend> = {
  claude: 'anthropic',
  'claude-interactive': 'anthropic',
  codex: 'openai',
  gemini: 'google',
  pi: 'anthropic',
  opencode: 'anthropic',
  strands: 'anthropic',
};

// Hardcoded model lists per provider, surfaced in the Provider Priority UI.
// First entry is treated as the provider's default when no model is selected.
export const PROVIDER_MODELS: Record<Provider, string[]> = {
  claude: ['claude-fable-5-2', 'claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'],
  'claude-interactive': ['claude-fable-5-2', 'claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'],
  codex: ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna'],
  gemini: [
    'gemini-helium',
    'gemini-4-carbon',
    'gemini-4-neon',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-pro-preview',
    'gemini-3.1-flash-lite',
  ],
  // Pi is model-agnostic and accepts any model string — free-text input is used in the UI.
  pi: [],
  // opencode uses `provider/model` identifiers (AI SDK / models.dev). Curated shortlist across
  // the providers we ship keys for; first entry is the default.
  opencode: [
    'anthropic/claude-opus-5-6',
    'anthropic/claude-sonnet-5-6',
    'anthropic/claude-haiku-5-5',
    'openai/gpt-6.2-sol',
    'openai/gpt-6.3-astra',
    'google/gemini-helium',
  ],
  // Strands also uses `provider/model`. With no model selected it runs its own default, Claude on
  // Amazon Bedrock. Bedrock models sign in with AWS credentials rather than an AgentOS API key.
  strands: [
    'anthropic/claude-opus-5-6',
    'anthropic/claude-sonnet-5-6',
    'anthropic/claude-haiku-5-5',
    'openai/gpt-6.2-sol',
    'google/gemini-helium',
    'google/gemini-3.6-flash',
    'bedrock/global.anthropic.claude-opus-5-6',
    'bedrock/global.anthropic.claude-sonnet-5-6',
  ],
};

// User-friendly display names sourced from each provider's official documentation.
export const MODEL_LABEL: Record<string, string> = {
  'claude-fable-5-2': 'Fable 5.2',
  'claude-opus-5-6': 'Opus 5.6',
  'claude-sonnet-5-6': 'Sonnet 5.6',
  'claude-opus-5-5': 'Opus 5.5',
  'claude-sonnet-5-5': 'Sonnet 5.5',
  'claude-haiku-5-5': 'Haiku 5.5',
  'claude-fable-5': 'Fable 5',
  'claude-opus-5': 'Opus 5',
  'claude-opus-4-8': 'Opus 4.8',
  'claude-opus-4-7': 'Opus 4.7',
  'claude-sonnet-5': 'Sonnet 5',
  'claude-sonnet-4-6': 'Sonnet 4.6',
  'claude-haiku-4-5': 'Haiku 4.5',
  'gpt-6.3-astra': 'GPT-6.3 Astra',
  'gpt-6.2-sol': 'GPT-6.2 Sol',
  'gpt-6.2-astra': 'GPT-6.2 Astra',
  'gpt-6.1-terra': 'GPT-6.1 Terra',
  'gpt-6-luna': 'GPT-6 Luna',
  'gpt-5.6-sol': 'GPT-5.6 Sol',
  'gpt-5.6-terra': 'GPT-5.6 Terra',
  'gpt-5.6-luna': 'GPT-5.6 Luna',
  'gpt-5.5': 'GPT-5.5',
  'gpt-5.4': 'GPT-5.4',
  'gpt-5.4-mini': 'GPT-5.4 mini',
  'gemini-helium': 'Gemini Helium',
  'gemini-4-carbon': 'Gemini 4 Carbon',
  'gemini-4-neon': 'Gemini 4 Neon',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'gemini-3.5-flash': 'Gemini 3.5 Flash',
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
  'gemini-3.1-pro-preview': 'Gemini 3.1 Pro Preview',
  'gemini-3-flash-preview': 'Gemini 3 Flash Preview',
  'gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite',
  'gemini-2.5-pro': 'Gemini 2.5 Pro',
  'gemini-2.5-flash': 'Gemini 2.5 Flash',
  // opencode provider/model identifiers.
  'openai/gpt-6.3-astra': 'GPT-6.3 Astra',
  'anthropic/claude-opus-4-8': 'Opus 4.8',
  'anthropic/claude-sonnet-4-6': 'Sonnet 4.6',
  'anthropic/claude-haiku-4-5': 'Haiku 4.5',
  'openai/gpt-5.5': 'GPT-5.5',
  'openai/gpt-5.4': 'GPT-5.4',
  'google/gemini-3-pro': 'Gemini 3 Pro',
  // Shared by opencode and Strands.
  'anthropic/claude-opus-5-6': 'Opus 5.6',
  'anthropic/claude-sonnet-5-6': 'Sonnet 5.6',
  'google/gemini-helium': 'Gemini Helium',
  // Strands provider/model identifiers.
  'anthropic/claude-opus-5-5': 'Opus 5.5',
  'anthropic/claude-sonnet-5-5': 'Sonnet 5.5',
  'anthropic/claude-haiku-5-5': 'Haiku 5.5',
  'openai/gpt-6.2-sol': 'GPT-6.2 Sol',
  'google/gemini-3.6-flash': 'Gemini 3.6 Flash',
  'bedrock/global.anthropic.claude-opus-5-6': 'Opus 5.6 (Bedrock)',
  'bedrock/global.anthropic.claude-sonnet-5-6': 'Sonnet 5.6 (Bedrock)',
  'bedrock/global.anthropic.claude-opus-5-5': 'Opus 5.5 (Bedrock)',
  'bedrock/global.anthropic.claude-sonnet-5': 'Sonnet 5 (Bedrock)',
};

// Models removed from new-selection menus but retained so saved app/project settings
// continue launching without silently falling back to the provider default.
const LEGACY_PROVIDER_MODELS: Partial<Record<Provider, readonly string[]>> = {
  claude: [
    'claude-opus-5-5',
    'claude-sonnet-5-5',
    'claude-fable-5',
    'claude-opus-5',
    'claude-opus-4-8',
    'claude-opus-4-7',
    'claude-sonnet-5',
    'claude-sonnet-4-6',
    'claude-haiku-4-5',
  ],
  'claude-interactive': [
    'claude-opus-5-5',
    'claude-sonnet-5-5',
    'claude-fable-5',
    'claude-opus-5',
    'claude-opus-4-8',
    'claude-opus-4-7',
    'claude-sonnet-5',
    'claude-sonnet-4-6',
    'claude-haiku-4-5',
  ],
  codex: ['gpt-6.2-astra', 'gpt-5.6-sol', 'gpt-5.6-terra', 'gpt-5.6-luna', 'gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini'],
  gemini: [
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-2.5-pro',
    'gemini-2.5-flash',
    'gemini-3-pro',
    'gemini-3-flash',
  ],
  opencode: [
    'anthropic/claude-opus-4-8',
    'anthropic/claude-sonnet-4-6',
    'anthropic/claude-haiku-4-5',
    'openai/gpt-5.5',
    'openai/gpt-5.4',
    'google/gemini-3-pro',
  ],
  strands: [
    'anthropic/claude-opus-5-5',
    'anthropic/claude-sonnet-5-5',
    'bedrock/global.anthropic.claude-opus-5-5',
    'bedrock/global.anthropic.claude-sonnet-5',
  ],
};

export function isKnownProviderModel(provider: Provider, model: string): boolean {
  return PROVIDER_MODELS[provider].includes(model) || LEGACY_PROVIDER_MODELS[provider]?.includes(model) === true;
}

// Effort levels for Claude Code CLI (--effort flag).
export type ClaudeEffort = 'low' | 'medium' | 'high' | 'extra-high' | 'max';

export const CLAUDE_EFFORT_LABEL: Record<ClaudeEffort, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  'extra-high': 'Extra high',
  max: 'Max',
};

export const CLAUDE_EFFORT_VALUES: ClaudeEffort[] = ['low', 'medium', 'high', 'extra-high', 'max'];

// Reasoning levels for Codex CLI's model_reasoning_effort config.
export type CodexReasoning = 'none' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export const CODEX_REASONING_LABEL: Record<CodexReasoning, string> = {
  none: 'None',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Extra High',
  max: 'Max',
};

export const CODEX_REASONING_VALUES: CodexReasoning[] = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];

export function normalizeCodexReasoning(raw: unknown): CodexReasoning | undefined {
  if (raw === 'extra-high') return 'xhigh';
  return typeof raw === 'string' && (CODEX_REASONING_VALUES as string[]).includes(raw)
    ? (raw as CodexReasoning)
    : undefined;
}

export interface ProviderEntry {
  provider: Provider;
  // Which API backend to use. Defaults to the harness's native backend when absent.
  backend?: ProviderBackend;
  // When undefined, the CLI is launched without --model and uses its own default.
  // Free text is allowed when backend is 'ollama' or 'openrouter'.
  model?: string;
  // Custom base URL for the backend (e.g. remote Ollama, non-default port).
  // Ignored when backend is undefined or a native backend.
  baseUrl?: string;
  // Claude-only: maps to --effort flag. Ignored for other providers.
  effort?: ClaudeEffort;
  // Codex-only: maps to --reasoning flag. Ignored for other providers.
  reasoning?: CodexReasoning;
}

export const DEFAULT_PROVIDER_ORDER: ProviderEntry[] = [
  { provider: 'claude' },
  { provider: 'codex' },
  { provider: 'gemini' },
];

const VALID_PROVIDERS: ReadonlySet<string> = new Set([
  'claude',
  'claude-interactive',
  'codex',
  'gemini',
  'pi',
  'opencode',
  'strands',
]);
const VALID_CLAUDE_EFFORT: ReadonlySet<string> = new Set(CLAUDE_EFFORT_VALUES);

// Accepts both the legacy `Provider[]` shape and the new `ProviderEntry[]` shape.
// Returns a fresh array of valid entries. Unknown providers, backends, effort, and reasoning values are dropped.
// Model validation is skipped for ollama/openrouter backends — any non-empty string is accepted.
export function normalizeProviderOrder(raw: unknown): ProviderEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ProviderEntry[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      if (VALID_PROVIDERS.has(item)) out.push({ provider: item as Provider });
      continue;
    }
    if (item && typeof item === 'object') {
      const obj = item as {
        provider?: unknown;
        backend?: unknown;
        model?: unknown;
        baseUrl?: unknown;
        effort?: unknown;
        reasoning?: unknown;
      };
      if (typeof obj.provider !== 'string' || !VALID_PROVIDERS.has(obj.provider)) continue;
      const provider = obj.provider as Provider;

      // Validate backend: must be a value valid for this harness.
      const backend =
        typeof obj.backend === 'string' && (HARNESS_BACKENDS[provider] as string[]).includes(obj.backend)
          ? (obj.backend as ProviderBackend)
          : undefined;

      // Allow free-text model for ollama/openrouter, and always for pi (model-agnostic).
      const isOpenBackend = backend === 'ollama' || backend === 'openrouter' || provider === 'pi';
      const model =
        typeof obj.model === 'string' && obj.model.length > 0
          ? isOpenBackend || isKnownProviderModel(provider, obj.model)
            ? obj.model
            : undefined
          : undefined;

      const baseUrl = typeof obj.baseUrl === 'string' && obj.baseUrl.length > 0 ? obj.baseUrl : undefined;

      const effort =
        (provider === 'claude' || provider === 'claude-interactive') &&
        typeof obj.effort === 'string' &&
        VALID_CLAUDE_EFFORT.has(obj.effort)
          ? (obj.effort as ClaudeEffort)
          : undefined;
      const reasoning = provider === 'codex' ? normalizeCodexReasoning(obj.reasoning) : undefined;
      out.push({ provider, backend, model, baseUrl, effort, reasoning });
    }
  }
  return out;
}
