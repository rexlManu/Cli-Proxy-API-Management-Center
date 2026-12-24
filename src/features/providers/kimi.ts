import type { Config, OpenAIProviderConfig, ProviderKeyConfig } from '@/types';
import type { KimiProtocol, KimiRaw } from './types';

export const KIMI_PROVIDER_NAME = 'kimi';
export const KIMI_DISPLAY_NAME = 'Kimi';
export const KIMI_LEGACY_OPENAI_BASE_URL = 'https://api.moonshot.ai';
export const KIMI_DOMESTIC_BASE_URL = 'https://api.moonshot.cn';
export const KIMI_OPENAI_BASE_URL = `${KIMI_LEGACY_OPENAI_BASE_URL}/v1`;
export const KIMI_DOMESTIC_OPENAI_BASE_URL = `${KIMI_DOMESTIC_BASE_URL}/v1`;
export const KIMI_ANTHROPIC_BASE_URL = `${KIMI_LEGACY_OPENAI_BASE_URL}/anthropic`;
export const KIMI_DOMESTIC_ANTHROPIC_BASE_URL = `${KIMI_DOMESTIC_BASE_URL}/anthropic`;
// Plain sign-up pages for the OAuth screens. They carry no referral code.
export const KIMI_CHINESE_AFFILIATE_URL = 'https://platform.kimi.com/';
export const KIMI_INTERNATIONAL_AFFILIATE_URL = 'https://platform.kimi.ai/';

/** Every protocol Kimi speaks, in form order. The first one is the default. */
export const KIMI_PROTOCOLS: readonly KimiProtocol[] = ['openai', 'claude', 'codex'];

export const KIMI_ENDPOINTS: readonly {
  id: 'domestic' | 'overseas';
  baseUrl: string;
  urls: Record<KimiProtocol, string>;
}[] = [
  {
    id: 'domestic',
    baseUrl: KIMI_DOMESTIC_OPENAI_BASE_URL,
    urls: {
      openai: KIMI_DOMESTIC_OPENAI_BASE_URL,
      claude: KIMI_DOMESTIC_ANTHROPIC_BASE_URL,
      codex: KIMI_DOMESTIC_OPENAI_BASE_URL,
    },
  },
  {
    id: 'overseas',
    baseUrl: KIMI_OPENAI_BASE_URL,
    urls: {
      openai: KIMI_OPENAI_BASE_URL,
      claude: KIMI_ANTHROPIC_BASE_URL,
      codex: KIMI_OPENAI_BASE_URL,
    },
  },
];

const normalizeBaseUrl = (value: string | undefined | null): string =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\/+$/, '');

const matchesProtocol = (protocol: KimiProtocol, value: string | undefined | null): boolean =>
  KIMI_ENDPOINTS.some((endpoint) => endpoint.urls[protocol] === normalizeBaseUrl(value));

export const resolveKimiBaseUrl = (value: string | undefined | null): string => {
  const normalized = normalizeBaseUrl(value);
  const matched = KIMI_ENDPOINTS.find((endpoint) =>
    Object.values(endpoint.urls).includes(normalized)
  );
  if (matched) return matched.baseUrl;
  return normalized === KIMI_LEGACY_OPENAI_BASE_URL
    ? KIMI_OPENAI_BASE_URL
    : KIMI_DOMESTIC_OPENAI_BASE_URL;
};

export const getKimiProtocolUrls = (
  value: string | undefined | null
): Record<KimiProtocol, string> => {
  const baseUrl = resolveKimiBaseUrl(value);
  return (KIMI_ENDPOINTS.find((endpoint) => endpoint.baseUrl === baseUrl) ?? KIMI_ENDPOINTS[0])
    .urls;
};

export const isKimiOpenAIProvider = (config: OpenAIProviderConfig | undefined | null): boolean =>
  Boolean(config) &&
  (matchesProtocol('openai', config?.baseUrl) ||
    [KIMI_LEGACY_OPENAI_BASE_URL, KIMI_DOMESTIC_BASE_URL].includes(
      normalizeBaseUrl(config?.baseUrl)
    ));

export const isKimiClaudeProvider = (config: ProviderKeyConfig | undefined | null): boolean =>
  matchesProtocol('claude', config?.baseUrl);

export const isKimiCodexProvider = (config: ProviderKeyConfig | undefined | null): boolean =>
  matchesProtocol('codex', config?.baseUrl);

export const buildKimiRaw = (config: Config | null | undefined): KimiRaw => ({
  openai: (config?.openaiCompatibility ?? [])
    .map((item, index) => ({ config: item, index: item.sourceIndex ?? index }))
    .filter((item) => isKimiOpenAIProvider(item.config)),
  claude: (config?.claudeApiKeys ?? [])
    .map((item, index) => ({ config: item, index }))
    .filter((item) => isKimiClaudeProvider(item.config)),
  codex: (config?.codexApiKeys ?? [])
    .map((item, index) => ({ config: item, index }))
    .filter((item) => isKimiCodexProvider(item.config)),
});
