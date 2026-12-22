import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { Section } from '@/shared/components';
import { CloseSessionList } from './CloseSessionList';
import styles from './close-session.module.scss';

/** Render planned tool decay, then editable excavator decay and enhancer consumption. */
export function CostSection({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  const { t } = useTranslations();

  const plannedLines = session.consumedLines.filter(
    ({ category }) => category === 'FINDER' || category === 'AMPLIFIER',
  );

  return (
    <Section className={styles.section} aria-labelledby="close-cost-title">
      <h2 id="close-cost-title">Coûts</h2>
      {plannedLines.length > 0 && (
        <div className={styles.group}>
          <h3>{t('MINING.CLOSE_PLANNED_DECAY')}</h3>
          <CloseSessionList
            ariaLabel={t('MINING.CLOSE_PLANNED_DECAY')}
            lines={plannedLines.map(({ id, item, decayTt }) => ({
              id,
              name: item.name,
              label: item.name,
              imageId: item.imgId,
              plannedTt: Number(decayTt),
            }))}
          />
        </div>
      )}
      {session.excavators.length > 0 && (
        <CloseSessionList
          ariaLabel="Excavator"
          editsValue
          lines={session.excavators.map((lot) => ({
            id: lot.id,
            name: lot.item.name,
            label: lot.item.name,
            imageId: lot.item.imgId,
            field: `decays.${session.excavatorLineIds?.[lot.id]}`,
            step: 'any',
            unitTt: null,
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
