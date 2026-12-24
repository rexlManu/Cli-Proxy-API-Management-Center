import { useTranslation } from 'react-i18next';
import { PROVIDER_BRAND_ORDER } from '../descriptors';
import type { ProviderBrand } from '../types';
import { BrandLogo } from './BrandLogo';
import styles from './ProviderPicker.module.scss';

/** Every provider type that can be added. */
export function ProviderPicker({ onPick }: { onPick: (brand: ProviderBrand) => void }) {
  const { t } = useTranslation();
  return (
    <ul className={styles.list}>
      {PROVIDER_BRAND_ORDER.map((brand) => (
        <li key={brand}>
          <button type="button" className={styles.option} onClick={() => onPick(brand)}>
            <BrandLogo brand={brand} />
            <span>
              {t(`providersPage.providerNames.${brand}`)}
              {brand === 'openaiCompatibility' && (
                <small>{t('providersPage.picker.compatibleHint')}</small>
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
