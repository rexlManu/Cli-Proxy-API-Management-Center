import { PROVIDER_LOGOS } from '../brandLogos';
import type { ProviderBrand } from '../types';
import styles from './BrandLogo.module.scss';

/** Provider mark. CSS swaps the light and dark artwork, so a theme change never flashes. */
export function BrandLogo({ brand }: { brand: ProviderBrand }) {
  const { src, darkSrc } = PROVIDER_LOGOS[brand];
  return (
    <span className={styles.logo} aria-hidden="true">
      <img src={src} alt="" className={darkSrc ? styles.light : undefined} />
      {darkSrc ? <img src={darkSrc} alt="" className={styles.dark} /> : null}
    </span>
  );
}
