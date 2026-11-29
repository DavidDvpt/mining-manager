import { classify, types } from '../current/lootPanel/classifyMaterial';
import { useFormContext, useWatch } from 'react-hook-form';
import type { MiningProducedLineResponse } from '@/api/generated/model';
import { Section } from '@/shared/components';
import { CloseSessionRow } from './CloseSessionRow';
import type { CloseSessionValues } from './closeSessionSchema';
import styles from './close-session.module.scss';
import { formatRoundedDecimalValue } from '@/shared';

/** Render each produced quantity with its live TT value. */
export function GainSection({
  lines,
}: {
  lines: MiningProducedLineResponse[];
}) {
  const { control } = useFormContext<CloseSessionValues>();
  const quantities = useWatch({ control, name: 'produced' });
  console.log(lines);
  return (
    <Section className={styles.section} aria-labelledby="close-gain-title">
      <h2 id="close-gain-title">Gains</h2>
      {(['unrefined', 'refined'] as const).map((group) => {
        const groupLines = lines.filter(
          (line) => classify(line.materialType).group === group,
        );
        if (!groupLines.length) return null;
        return (
          <div key={group} className={styles.gainGroup}>
            {types.map((type) => {
              const selected = groupLines
                .filter((line) => classify(line.materialType).type === type)
                .sort((a, b) =>
                  (a.item?.name ?? '').localeCompare(b.item?.name ?? ''),
                );

              if (!selected.length) return null;
              return (
                <div key={type} className={styles.gainGroup}>
                  <div className={styles.gainLines}>
                    {selected.map((line) => (
                      <CloseSessionRow
                        key={line.id}
                        name={`produced.${line.id}`}
                        itemName={line.item?.name ?? 'Ressource'}
                        imageId={line.item?.imgId ?? null}
                        step={1}
                        tt={
                          line.unitTt == null
                            ? '—'
                            : formatRoundedDecimalValue(
                                Number(line.unitTt) *
                                  (quantities?.[line.id] ?? 0),
                                5,
                              )
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </Section>
  );
}
