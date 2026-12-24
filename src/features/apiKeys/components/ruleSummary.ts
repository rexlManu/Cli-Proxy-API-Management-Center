import type { TFunction } from 'i18next';
import { LIMIT_FIELDS, type LimitField } from '../model';

type Rule = Partial<Record<LimitField | 'weight', number | string>>;

/** The rules of one account in words, such as "Weight 2, own limit, weekly 30%". */
export const ruleSummary = (t: TFunction, rule: Rule): string => {
  const isSet = (value: Rule[LimitField]) => value !== undefined && String(value).trim() !== '';
  return [
    isSet(rule.weight) ? `${t('client_keys.weight')} ${rule.weight}` : '',
    ...LIMIT_FIELDS.map((field) =>
      isSet(rule[field]) ? `${t(`client_keys.limit_${field}`)} ${rule[field]}%` : ''
    ),
  ]
    .filter(Boolean)
    .join(' · ');
};
