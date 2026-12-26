import { useTranslation } from 'react-i18next';
import { PROVIDER_BRAND_ORDER } from '../descriptors';
import type { ProviderBrand } from '../types';
import { BrandLogo } from './BrandLogo';

/** Every provider type that can be added. */
export function ProviderPicker({ onPick }: { onPick: (brand: ProviderBrand) => void }) {
  const { t } = useTranslation();
  return (
    <div className="@container">
      <ul className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-3">
        {PROVIDER_BRAND_ORDER.map((brand) => (
          <li key={brand}>
            <button
              type="button"
              className="ay-wash flex h-full min-h-14 w-full items-center gap-3 ay-row px-3.5 py-2.5 text-left"
              onClick={() => onPick(brand)}
            >
              <BrandLogo brand={brand} />
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold text-fg-1">
                  {t(`providersPage.providerNames.${brand}`)}
                </span>
                {brand === 'openaiCompatibility' ? (
                  <span className="text-xs text-fg-3">
                    {t('providersPage.picker.compatibleHint')}
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
