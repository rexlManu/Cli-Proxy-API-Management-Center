import { useEffect } from 'react';
import { prefersReducedMotion } from '@/hooks/motion';
import {
  getLoginTransitionTimings,
  useLoginTransitionStore,
} from '@/stores/useLoginTransitionStore';

export function LoginRevealVeil() {
  const phase = useLoginTransitionStore((state) => state.phase);
  const revealId = useLoginTransitionStore((state) => state.revealId);
  const finishReveal = useLoginTransitionStore((state) => state.finishReveal);

  useEffect(() => {
    if (phase !== 'revealing') return;
    // 兜底：transitionend 在后台标签页或被禁用动画时可能不触发
    const { reveal } = getLoginTransitionTimings(prefersReducedMotion());
    const timer = window.setTimeout(finishReveal, reveal + 120);
    return () => window.clearTimeout(timer);
  }, [phase, revealId, finishReveal]);

  if (phase !== 'revealing') return null;

  return <LoginRevealVeilLayer key={revealId} onDone={finishReveal} />;
}

/** Lies over the panel in the page ground and fades out, so the panel fades in. */
export function LoginRevealVeilLayer({ onDone }: { onDone: () => void }) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-55 bg-ink-1 opacity-0 transition-opacity duration-(--t-slow) ease-ui starting:opacity-100"
      aria-hidden="true"
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
    />
  );
}
