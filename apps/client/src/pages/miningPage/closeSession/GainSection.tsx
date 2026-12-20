import { classify, types } from '../current/lootPanel/classifyMaterial';
import type { MiningProducedLineResponse } from '@/api/generated/model';
import { Section } from '@/shared/components';
import { CloseSessionList } from './CloseSessionList';
import styles from './close-session.module.scss';

/** Render each produced quantity with its live TT value. */
export function GainSection({
  lines,
}: {
  lines: MiningProducedLineResponse[];
}) {
  return (
    <Section className={styles.section} aria-labelledby="close-gain-title">
      <h2 id="close-gain-title">Gains</h2>
      {(['unrefined', 'refined'] as const).map((group) => {
        const selected = lines
          .filter((line) => classify(line.materialType).group === group)
          .sort(
            (a, b) =>
              types.indexOf(classify(a.materialType).type) -
                types.indexOf(classify(b.materialType).type) ||
              (a.item?.name ?? '').localeCompare(b.item?.name ?? ''),
          );
        if (!selected.length) return null;
        return (
          <CloseSessionList
            key={group}
            ariaLabel={`Gains ${group}`}
            lines={selected.map((line) => ({
              id: line.id,
              name: line.item?.name ?? 'Ressource',
              label: line.item?.name ?? 'Ressource',
              imageId: line.item?.imgId ?? null,
              field: `produced.${line.id}`,
              step: 1,
              unitTt: line.unitTt == null ? null : Number(line.unitTt),
            }))}
          />
        );
      })}
    </Section>
  );
}
