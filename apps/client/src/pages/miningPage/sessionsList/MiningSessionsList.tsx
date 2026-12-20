import { useMemo } from 'react';
import { DataList } from '@em-app/ui';
import { createDataListHeader, createDataListRows } from '@/shared/utils';
import { useGetApiV1MiningSessions } from '@/api/generated/miningManagerAPI';
import { Panel } from '@/shared/components';
import { useTranslations } from '@/i18n/useTranslations';

import styles from './mining-sessions-list.module.scss';
import { MiningSessionRow } from '@/shared/types/sessions';
import { sessionMiningColumns, sessionMiningFooter } from './sessionColumns';

/** Assign each session's profit colour. */
function rowClassName(row: MiningSessionRow): string {
  return row.gainTtc - row.costTtc >= 0 ? styles.positive : styles.negative;
}

/** Display the owner's mining sessions and their combined financial results. */
export function MiningSessionsList(): import('react').JSX.Element {
  const { t } = useTranslations();
  const query = useGetApiV1MiningSessions();

  const sessions = useMemo<MiningSessionRow[]>(
    () =>
      (query.data ?? []).map((session) => ({
        id: session.id,
        session,
        costTt: Number(session.costTt),
        costTtc: Number(session.costTtc),
        gainTt: Number(session.gainTt),
        gainTtc: Number(session.gainTtc),
      })),
    [query.data],
  );

  const total = useMemo(
    () =>
      sessions.reduce<MiningSessionRow>(
        (sum, row) => ({
          ...sum,
          costTt: sum.costTt + row.costTt,
          costTtc: sum.costTtc + row.costTtc,
          gainTt: sum.gainTt + row.gainTt,
          gainTtc: sum.gainTtc + row.gainTtc,
        }),
        { id: 'total', costTt: 0, costTtc: 0, gainTt: 0, gainTtc: 0 },
      ),
    [sessions],
  );

  const columns = useMemo(() => sessionMiningColumns(t), [t]);

  const rows = useMemo(
    () => [
      createDataListHeader(columns),
      ...createDataListRows(sessions, columns, (row) => row.id, rowClassName),
      ...(!query.isPending && !query.isError && sessions.length
        ? [sessionMiningFooter(columns, total)]
        : []),
    ],
    [columns, sessions, query.isPending, query.isError, total],
  );

  return (
    <Panel>
      <h1>{t('MINING.SESSIONS_LIST')}</h1>
      <div className={styles.tableWrapper}>
        <div className={styles.sessionsList}>
          <DataList
            listClassName={styles.dataList}
            rows={rows}
            isLoading={query.isPending}
            isError={query.isError}
            loadingMessage={t('MINING.SESSION_TABLE.LOADING')}
            errorMessage={t('MINING.SESSION_TABLE.ERROR')}
            emptyMessage={t('MINING.SESSION_TABLE.EMPTY')}
          />
        </div>
      </div>
    </Panel>
  );
}
export default MiningSessionsList;
