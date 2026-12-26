import { useState } from 'react';
import { keepLastReadings, type QuotaStates } from '../logic';

/**
 * The quotas to draw. While an account is checked again its last reading stays, so bars, totals
 * and the order do not disappear for a moment on every refresh.
 */
export function useLastReadings(current: QuotaStates): QuotaStates {
  const [state, setState] = useState({ current, readings: current });
  if (state.current === current) return state.readings;
  const readings = keepLastReadings(state.readings, current);
  setState({ current, readings });
  return readings;
}
