import { memo, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useLocation, type Location } from 'react-router-dom';
import { CURRENT_LAYER, PageTransitionLayerContext, STACKED_LAYER } from './PageTransitionLayer';

interface PageTransitionProps {
  render: (location: Location) => ReactNode;
  /** Whether the page that is left stays mounted, so going back finds it as it was. */
  keepsPrevious: (from: string, to: string) => boolean;
  scrollContainerRef: RefObject<HTMLElement | null>;
}

interface Layer {
  key: string;
  location: Location;
}

// React Router gives every entry without history state the key "default": the first
// load, a typed URL, and a hash change the app did not make. Add the pathname so
// those entries still get a layer of their own.
const layerKeyOf = (location: Location) => `${location.key}:${location.pathname}`;

/** Fades each page in, restores its scroll position and keeps the pages under it mounted. */
export const PageTransition = memo(function PageTransition({
  render,
  keepsPrevious,
  scrollContainerRef,
}: PageTransitionProps) {
  const location = useLocation();
  // The page on screen is the last one.
  const [layers, setLayers] = useState<Layer[]>(() => [{ key: layerKeyOf(location), location }]);
  const scrollPositions = useRef(new Map<string, number>());
  const current = layers[layers.length - 1];

  useLayoutEffect(() => {
    if (current.location === location) return;
    if (current.location.pathname === location.pathname) {
      // A new query is still the same page.
      setLayers((previous) => [...previous.slice(0, -1), { ...current, location }]);
      return;
    }
    scrollPositions.current.set(current.key, scrollContainerRef.current?.scrollTop ?? 0);
    const key = layerKeyOf(location);
    setLayers((previous) => {
      const kept = previous.findIndex((layer) => layerKeyOf(layer.location) === key);
      if (kept !== -1) return previous.slice(0, kept + 1);
      const next = { key, location };
      return keepsPrevious(current.location.pathname, location.pathname)
        ? [...previous, next]
        : [next];
    });
  }, [current, keepsPrevious, location, scrollContainerRef]);

  useLayoutEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: scrollPositions.current.get(current.key) ?? 0 });
  }, [current.key, scrollContainerRef]);

  return layers.map((layer) => {
    const isCurrent = layer === current;
    const isSamePage = isCurrent && layer.location.pathname === location.pathname;
    return (
      <div
        key={layer.key}
        hidden={!isCurrent}
        className="ay-page-in flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <PageTransitionLayerContext.Provider value={isCurrent ? CURRENT_LAYER : STACKED_LAYER}>
          {render(isSamePage ? location : layer.location)}
        </PageTransitionLayerContext.Provider>
      </div>
    );
  });
});
