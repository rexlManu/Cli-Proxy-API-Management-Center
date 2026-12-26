import { Spinner } from '@/components/ayane/spinner';
import { IconAlertTriangle, IconCheckCircle2 } from '@/components/ui/icons';
import type { ConnectivityState } from './useConnectivityTest';

export function ConnectivityStatusIcon({ state }: { state: ConnectivityState }) {
  if (state === 'loading') return <Spinner size="sm" aria-hidden />;
  if (state === 'success') {
    return <IconCheckCircle2 size={14} className="shrink-0 text-positive" />;
  }
  if (state === 'error') {
    return <IconAlertTriangle size={14} className="shrink-0 text-negative" />;
  }
  return null;
}
