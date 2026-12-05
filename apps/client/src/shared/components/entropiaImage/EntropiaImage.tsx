import { useState } from 'react';

import { getItemImageUrl } from '@/config/images';
import { cn } from '@/lib/utils/styles';
import { useTranslations } from '@/i18n/useTranslations';
import type { EntropiaImageProps } from '@/shared/types/image';
import styles from './entropia-image.module.scss';

/** Render an item image with a configurable loading strategy and fallback on failure. */
export function EntropiaImage({
  url,
  imageId,
  imageVariant = 'normal',
  alt,
  size = 'medium',
  loading = 'lazy',
  className,
}: EntropiaImageProps): import('react').JSX.Element {
  const { t } = useTranslations();
  const imageUrl =
    imageId === undefined ? url : getItemImageUrl(imageId, imageVariant);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const hasError = failedUrl === imageUrl;

  return (
    <div className={cn(styles.imageContainer, styles[size], className)}>
      {imageUrl && !hasError ? (
        <img
          src={imageUrl}
          alt={alt}
          className={styles.image}
          loading={loading}
          onError={(): void => setFailedUrl(imageUrl)}
        />
      ) : (
        <span
          className={styles.fallback}
          aria-label={t('APP.IMAGE_UNAVAILABLE').replace('{alt}', alt)}
        >
          -
        </span>
      )}
    </div>
  );
}

export default EntropiaImage;
