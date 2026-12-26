import { useState } from 'react';
import { IconSidebarPlugins } from '@/components/ui/icons';

/** A plugin's own logo in the sidebar, or the generic plug. */
export function PluginIcon({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <IconSidebarPlugins />;
  return (
    <img
      src={src}
      alt=""
      className="size-4 shrink-0 rounded-xs object-cover"
      onError={() => setFailed(true)}
    />
  );
}
