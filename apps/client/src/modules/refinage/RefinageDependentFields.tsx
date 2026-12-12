import { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import { Label } from '@em-app/ui';
import { SelectRHF } from '@em-app/form-rhf';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { getItemImageUrl } from '@/config/images';
import { useTranslations } from '@/i18n/useTranslations';
import type {
  RefinageRefinerChoice,
  RefinageValues,
} from '@/shared/types/refinage';
import styles from './refinage-modal.module.scss';
import { RefinageQuantity } from './RefinageQuantity';

/** Render the dependent refiner and quantity fields after a result is selected. */
export function RefinageDependentFields({
  refiners,
  max,
  catalogue,
}: {
  refiners: RefinageRefinerChoice[];
  max: (recipeId: string) => number;
  catalogue: Array<{ id: string; economy: { decay: string | null } }>;
}): import('react').JSX.Element | null {
  const { t } = useTranslations();

  const recipeId = useWatch<RefinageValues>({ name: 'recipeId' });

  const refinerId = useWatch<RefinageValues>({ name: 'refinerId' });

  const quantity = useWatch<RefinageValues>({ name: 'quantity' });

  const selected = useMemo(
    () => refiners.find((refiner) => refiner.id === refinerId),
    [refiners, refinerId],
  );

  const clicks =
    selected && typeof quantity === 'number'
      ? quantity
      : max(String(recipeId ?? ''));
  const options = useMemo(() => refiners.map((refiner) => {
    const decay = catalogue.find((item) => item.id === refiner.item.id)?.economy
      .decay;
    const cost =
      decay == null
        ? '—'
        : (Number(decay) * Math.max(0, clicks)).toLocaleString(undefined, {
            maximumFractionDigits: 8,
          });
    return {
      value: refiner.id,
      label: `${refiner.item.name} · ${cost}`,
      content: (
        <span className={styles.refinerOption}>
          <span className={styles.card}>
            <EntropiaImage
              url={getItemImageUrl(refiner.item.imgId)}
              alt={refiner.item.name}
              size="small"
            />
            {refiner.item.name}
          </span>
          <span className={styles.refinerCost}>{cost}</span>
        </span>
      ),
    };
  }), [refiners, catalogue, clicks]);

  if (!recipeId) return null;

  return (
    <section aria-labelledby="refiner-selection-title">
      <Label id="refiner-selection-title">{t('MINING.REFINAGE_REFINER')}</Label>
      <SelectRHF
        name="refinerId"
        label={t('MINING.REFINAGE_REFINER')}
        labelHidden
        trigger={selected?.item.name ?? t('MINING.REFINAGE_CHOOSE_REFINER')}
        options={options}
      />
      {selected && <RefinageQuantity max={max} />}
    </section>
  );
}
