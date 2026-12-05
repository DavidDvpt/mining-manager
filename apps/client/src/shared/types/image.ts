/** Supported display sizes for an Entropia item image. */
export type EntropiaImageSize = 'small' | 'medium' | 'large';

/** Props accepted by the shared Entropia item image component. */
export type EntropiaImageProps = (
  | {
      /** URL returned by the image service; null renders the fallback. */
      url: string | null;
      imageId?: never;
      imageVariant?: never;
    }
  | {
      /** Catalogue image identifier; null renders the fallback. */
      imageId: number | null;
      url?: never;
      /** Source image variant, independent of display size; defaults to normal. */
      imageVariant?: 'normal' | 'micro' | 'original';
    }
) & {
  /** Alternative text used by screen readers and the fallback label. */
  alt: string;
  /** Display size: 40px, 80px, or 160px square. */
  size?: EntropiaImageSize;
  /** Browser loading strategy; defaults to lazy. */
  loading?: 'lazy' | 'eager';
  /** Optional class names applied to the image container. */
  className?: string;
};
