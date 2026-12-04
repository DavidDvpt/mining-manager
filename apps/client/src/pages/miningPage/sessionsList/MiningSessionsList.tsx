import { DataList } from '@em-app/ui';
import type { DataListColumn } from '@em-app/ui';
import { useGetApiV1MiningSessions } from '@/api/generated/miningManagerAPI';
import { Panel } from '@/shared/components';
import { useTranslations } from '@/i18n/useTranslations';

import styles from './mining-sessions-list.module.scss';
import { MiningSessionRow } from '@/shared/types/sessions';
import { sessionMiningColumns } from './sessionColumns';

/** Display the owner's mining sessions and their combined financial results. */
export function MiningSessionsList(): import('react').JSX.Element {
  const { t } = useTranslations();
  const query = useGetApiV1MiningSessions();
  const sessions: MiningSessionRow[] = (query.data ?? []).map((session) => ({
    id: session.id,
    session,
    costTt: Number(session.costTt),
    costTtc: Number(session.costTtc),
    gainTt: Number(session.gainTt),
    gainTtc: Number(session.gainTtc),
  }));

  const total = sessions.reduce<MiningSessionRow>(
    (sum, row) => ({
      ...sum,
      costTt: sum.costTt + row.costTt,
      costTtc: sum.costTtc + row.costTtc,
      gainTt: sum.gainTt + row.gainTt,
      gainTtc: sum.gainTtc + row.gainTtc,
    }),
    { id: 'total', costTt: 0, costTtc: 0, gainTt: 0, gainTtc: 0 },
  );

  const columns: DataListColumn<MiningSessionRow>[] = sessionMiningColumns(
    t,
    total,
  );

  /** Assign each session's profit colour. */
  function rowClassName(row: MiningSessionRow): string {
    return row.gainTtc - row.costTtc >= 0 ? styles.positive : styles.negative;
  }

  return (
    <Panel>
      <h1>{t('MINING.SESSIONS_LIST')}</h1>
      <div className={styles.tableWrapper}>
        <div className={styles.sessionsList}>
          <DataList
            columns={columns}
            rows={sessions}
            getRowKey={(row): string => row.id}
            isLoading={query.isPending}
            isError={query.isError}
            loadingMessage={t('MINING.SESSION_TABLE.LOADING')}
            errorMessage={t('MINING.SESSION_TABLE.ERROR')}
            emptyMessage={t('MINING.SESSION_TABLE.EMPTY')}
            rowClassName={rowClassName}
          />
        </div>
      </div>
    </Panel>
  );
}
export default MiningSessionsList;
