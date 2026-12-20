import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { Section } from '@/shared/components';
import { CloseSessionList } from './CloseSessionList';
import styles from './close-session.module.scss';

/** Render editable excavator decay and enhancer consumption within the costs section. */
export function CostSection({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  return (
    <Section className={styles.section} aria-labelledby="close-cost-title">
      <h2 id="close-cost-title">Coûts</h2>
      {session.excavators.length > 0 && (
        <CloseSessionList
          ariaLabel="Excavator"
          lines={session.excavators.map((lot) => ({
            id: lot.id,
            name: lot.item.name,
            label: lot.item.name,
            imageId: lot.item.imgId,
            field: `decays.${session.excavatorLineIds?.[lot.id]}`,
            step: 'any',
            // The quantity of an excavator is already its decay in PED.
            unitTt: 1,
          }))}
        />
      )}
      {(
        [
          ['Finder', session.finderEnhancers],
          ['Excavator', session.excavatorEnhancers],
        ] as const
      ).map(
        ([tool, entries]) =>
          entries.length > 0 && (
            <div key={tool} className={styles.group}>
              <h3>{tool}</h3>
              <CloseSessionList
                ariaLabel={`Enhancers ${tool}`}
                lines={entries.map(
                  ({ socket, item, quantity, stock, unitTt }) => ({
                    id: item.id,
                    name: item.name,
                    label: `S${socket} · ${item.name}`,
                    imageId: item.imgId,
                    field: `enhancers.${item.id}`,
                    step: 1,
                    max: Math.max(stock, quantity),
                    unitTt: unitTt == null ? null : Number(unitTt),
                  }),
                )}
              />
            </div>
          ),
      )}
    </Section>
  );
}
