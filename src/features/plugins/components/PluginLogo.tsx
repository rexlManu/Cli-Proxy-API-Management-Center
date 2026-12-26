import { useState } from 'react';
import { IconPlug } from '@/components/ui/icons';

/** The plugin's own logo, or a plug when it has none or it fails. Key it by `src`. */
export function PluginLogo({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-sm bg-surface-3 text-fg-3"
    >
      {src && !failed ? (
        <img src={src} alt="" className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <IconPlug size={18} />
      )}
    </span>
  );
}
