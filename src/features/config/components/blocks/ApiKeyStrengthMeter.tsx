import { memo, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import {
  API_KEY_STRENGTH_SEGMENTS,
  evaluateApiKeyStrength,
  type ApiKeyStrengthTier,
} from '@/utils/apiKeyStrength';
import { segmentFillDelayMs } from './shared';

/** 三档语义色；第四档由段数区分。 */
const TIER_COLORS: Record<ApiKeyStrengthTier, { fill: string; text: string }> = {
  weak: { fill: 'bg-negative', text: 'text-negative' },
  fair: { fill: 'bg-warn', text: 'text-warn' },
  good: { fill: 'bg-positive', text: 'text-positive' },
  strong: { fill: 'bg-positive', text: 'text-positive' },
};

const SEGMENT_INDEXES = Array.from({ length: API_KEY_STRENGTH_SEGMENTS }, (_, index) => index);

/**
 * 自拟 API Key 的强度参考条：四段依次点亮，只给档位标签，不参与保存校验。
 */
export const ApiKeyStrengthMeter = memo(function ApiKeyStrengthMeter({ value }: { value: string }) {
  const { t } = useTranslation();
  const { tier, segments } = useMemo(() => evaluateApiKeyStrength(value), [value]);

  // 上一次的段数决定这次谁需要排队；渲染只读，提交后再推进
  const previousSegments = useRef(segments);
  const cascadeFrom = previousSegments.current;
  useEffect(() => {
    previousSegments.current = segments;
  }, [segments]);

  const empty = segments === 0;
  const tierLabel = empty
    ? t('config_management.visual.api_keys.strength.empty')
    : t(`config_management.visual.api_keys.strength.${tier}`);

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <div
        className="flex gap-1"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={API_KEY_STRENGTH_SEGMENTS}
        aria-valuenow={segments}
        aria-valuetext={tierLabel}
        aria-label={t('config_management.visual.api_keys.strength.label')}
      >
        {SEGMENT_INDEXES.map((index) => (
          <span key={index} className="h-1 flex-1 overflow-hidden rounded-xs ay-inset">
            <span
              className={cn(
                'block h-full opacity-0 transition-opacity duration-(--t-base) data-[filled=true]:opacity-100',
                TIER_COLORS[tier].fill
              )}
              data-filled={index < segments}
              style={{ transitionDelay: `${segmentFillDelayMs(index, segments, cascadeFrom)}ms` }}
            />
          </span>
        ))}
      </div>
      <span
        className={cn('text-xs', empty ? 'text-fg-3' : TIER_COLORS[tier].text)}
        aria-hidden="true"
      >
        {empty ? '—' : tierLabel}
      </span>
    </div>
  );
});
