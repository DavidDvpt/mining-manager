import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { Section } from '@/shared/components';
import { CloseSessionRow } from './CloseSessionRow';
import styles from './close-session.module.scss';

/** Render editable excavator decay and recorded enhancer usage within the costs section. */
export function CostSection({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  return (
    <Section className={styles.section} aria-labelledby="close-cost-title">
      <h2 id="close-cost-title">Coûts</h2>
      {session.excavators.map((lot) => (
        <CloseSessionRow
          key={lot.id}
          name={`decays.${session.excavatorLineIds?.[lot.id]}`}
          itemName={lot.item.name}
          imageId={lot.item.imgId}
          step="any"
        />
      ))}
      {(
        [
          ['Finder', session.finderEnhancers],
          ['Excavator', session.excavatorEnhancers],
        ] as const
      ).map(
        ([label, entries]) =>
          entries.length > 0 && (
            <div key={label} className={styles.group}>
              <h3>{label}</h3>
              {entries.map(({ socket, item, quantity }) => (
                <p key={item.id}>
                  S{socket} · {item.name} × {quantity}
                </p>
              ))}
            </div>
          ),
      )}
    </Section>
  );
}
