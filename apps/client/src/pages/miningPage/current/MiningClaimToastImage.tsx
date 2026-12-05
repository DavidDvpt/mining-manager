import { useGetApiV1LootMining } from '@/api/generated/miningManagerAPI';
import { EntropiaImage } from '@/shared/components/entropiaImage';

/** Find a claim resource in the mining catalogue and display its image when available. */
export function MiningClaimToastImage({ resource }: { resource: string }) {
  const catalogue = useGetApiV1LootMining({ search_type: 'OE' });
  const imageId = catalogue.data?.find((item) => item.name === resource)?.imgId;

  if (imageId == null) return null;
  return (
    <EntropiaImage
      imageId={imageId}
      alt={resource}
      size="small"
      loading="eager"
    />
  );
}
