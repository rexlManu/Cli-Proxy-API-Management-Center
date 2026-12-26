import { createContext, useContext } from 'react';

type LayerStatus = 'current' | 'stacked';

export type PageTransitionLayerContextValue = {
  status: LayerStatus;
  isCurrentLayer: boolean;
};

export const PageTransitionLayerContext = createContext<PageTransitionLayerContextValue | null>(
  null
);

export const CURRENT_LAYER: PageTransitionLayerContextValue = {
  status: 'current',
  isCurrentLayer: true,
};
export const STACKED_LAYER: PageTransitionLayerContextValue = {
  status: 'stacked',
  isCurrentLayer: false,
};

/** Tells a page whether it is on screen or kept, hidden, under a page opened from it. */
export function usePageTransitionLayer() {
  return useContext(PageTransitionLayerContext);
}
