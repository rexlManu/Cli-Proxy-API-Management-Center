import type { TFunction } from 'i18next';
import type { Config, ProviderKeyConfig } from '@/types';
import { buildKimiRaw, KIMI_PROTOCOLS } from './kimi';
import type { KimiProtocol, KimiRaw } from './types';

// The Kimi form owns at most one credential per protocol. A native group is indivisible:
// never claim one member while the native editor owns its siblings (including opaque keys).
function singletonGroup(config: Pick<ProviderKeyConfig, 'source'>) {
  const keys = config.source?.group.keys;
  return !config.source || (Array.isArray(keys) && keys.length === 1);
}

/** Config entries the Kimi form edits together. All others stay with their own provider type. */
export function resolveKimiBundle(config?: Config | null) {
  const raw = buildKimiRaw(config);
  const eligible = ({ config }: { config: ProviderKeyConfig }) =>
    !!config.apiKey.trim() && singletonGroup(config);
  const ambiguousProtocols: KimiProtocol[] = [];
  function claim<T>(protocol: KimiProtocol, rows: T[]) {
    if (rows.length > 1) ambiguousProtocols.push(protocol);
    return rows.length === 1 ? rows : [];
  }
  const bundle: KimiRaw = {
    openai: claim(
      'openai',
      raw.openai.filter(
        ({ config }) =>
          singletonGroup(config) &&
          config.apiKeyEntries?.length === 1 &&
          config.apiKeyEntries[0].apiKey.trim()
      )
    ),
    codex: claim('codex', raw.codex.filter(eligible)),
    claude: claim('claude', raw.claude.filter(eligible)),
  };
  return { bundle, ambiguousProtocols };
}

export const allKimiProtocolsBlocked = (ambiguous?: KimiProtocol[]) =>
  KIMI_PROTOCOLS.every((protocol) => ambiguous?.includes(protocol));

export const kimiConflictMessage = (t: TFunction, protocols: KimiProtocol[]) =>
  t('providersPage.kimi.ambiguousProtocols', {
    protocols: protocols
      .map((protocol) => t(`providersPage.kimi.protocols.${protocol}`))
      .join(', '),
  });

// Preflight the whole submission before the first protocol write, not just the create branch.
export function prepareKimiWrite(
  config: Config | null,
  entries: readonly { protocol: KimiProtocol }[],
  t: TFunction
) {
  const { bundle, ambiguousProtocols } = resolveKimiBundle(config);
  const conflicts = ambiguousProtocols.filter((protocol) =>
    entries.some((entry) => entry.protocol === protocol)
  );
  if (conflicts.length) throw new Error(kimiConflictMessage(t, conflicts));
  return bundle;
}
