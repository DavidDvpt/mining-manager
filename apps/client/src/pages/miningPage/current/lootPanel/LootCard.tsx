import { getItemImageUrl } from '@/config/images';
import {
  AppIcon,
  AppIconName,
  EntropiaImage,
  IconButton,
  TooltipProvider,
} from '@/shared';

import styles from './mining-loot-panel.module.scss';
import { MiningProducedLineResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import {
  getGetApiV1MiningSessionIdLinesQueryKey,
  getGetApiV1ValuationsMiningSessionIdLotsQueryKey,
  useDeleteApiV1MiningSessionIdLinesSessionLineId,
} from '@/api/generated/miningManagerAPI';
import { useQueryClient } from '@tanstack/react-query';

interface LootCardProps {
  line: MiningProducedLineResponse;
  sessionId: string;
  onEdit: (line: MiningProducedLineResponse) => void;
  onError: () => void;
  onRefine: () => void;
  hasAvailableRecipe: boolean;
}
/** Enable refinement for positive loot in the open session when a recipe can run. */
function LootCard({
  line,
  sessionId,
  onEdit,
  onError,
  onRefine,
  hasAvailableRecipe,
}: LootCardProps) {
  const { t } = useTranslations();
  const client = useQueryClient();

  const remove = useDeleteApiV1MiningSessionIdLinesSessionLineId();
  const canRefine =
    hasAvailableRecipe &&
    line.sessionId === sessionId &&
    line.session?.endedAt === null &&
    !!line.itemId &&
    (line.qty ?? 0) > 0;

  /** Refresh the loot and valuation queries after a deletion. */
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({
        queryKey: getGetApiV1MiningSessionIdLinesQueryKey(sessionId),
      }),
      client.invalidateQueries({
        queryKey: getGetApiV1ValuationsMiningSessionIdLotsQueryKey(sessionId),
      }),
    ]);

  return (
    <div className={styles.lootCard} key={line.id}>
      <EntropiaImage
        url={getItemImageUrl(line.item?.imgId ?? null)}
        alt={line.item?.name ?? ''}
        size="small"
        className={styles.lootImage}
      />
      <div className={styles.lootDetails}>
        <strong>{line.item?.name}</strong>
        <div className={styles.lootValues}>
          <span aria-label={`${t('MINING.LOOT_QUANTITY')}: ${line.qty ?? 0}`}>
            {line.qty ?? 0}
          </span>
          <span
            aria-label={`TT: ${line.unitTt == null ? '—' : (Number(line.unitTt) * (line.qty ?? 0)).toFixed(2)}`}
          >
            {line.unitTt == null
              ? '—'
              : (Number(line.unitTt) * (line.qty ?? 0)).toFixed(2)}
          </span>
        </div>
      </div>
      <TooltipProvider>
        <div className={styles.lootActions}>
          <IconButton
            tooltip={t('MINING.LOOT_EDIT')}
            size="small"
            icon={<AppIcon name={AppIconName.Pencil} />}
            className={styles.lootEdit}
            aria-label={`${t('MINING.LOOT_EDIT')} ${line.item?.name}`}
            onClick={() => onEdit(line)}
          />
          <IconButton
            tooltip={t(
              canRefine
                ? 'MINING.LOOT_REFINE'
                : 'MINING.LOOT_REFINE_UNAVAILABLE',
            )}
            size="small"
            icon={<AppIcon name={AppIconName.FlaskConical} />}
            aria-label={`${t('MINING.LOOT_REFINE')} ${line.item?.name}`}
            disabled={!canRefine}
            onClick={onRefine}
          />
          <IconButton
            tooltip={t('MINING.LOOT_DELETE')}
            size="small"
            icon={<AppIcon name={AppIconName.Trash2} />}
            className={styles.lootDelete}
            aria-label={`${t('MINING.LOOT_DELETE')} ${line.item?.name}`}
            disabled={remove.isPending}
            onClick={() => {
              if (
                window.confirm(
                  t('MINING.LOOT_DELETE_CONFIRM').replace(
                    '{item}',
                    line.item?.name ?? '',
                  ),
                )
              ) {
                remove.mutate(
                  { sessionId, sessionLineId: line.id },
                  { onSuccess: refresh, onError },
                );
              }
            }}
          />
        </div>
      </TooltipProvider>
    </div>
  );
}

export default LootCard;
