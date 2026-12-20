import { useCallback, useMemo, useState } from 'react';
import { Button, DataList } from '@em-app/ui';
import {
  getGetApiV1MiningSessionIdClaimsQueryKey,
  useGetApiV1LootMining,
  useGetApiV1MiningSessionIdClaims,
} from '@/api/generated/miningManagerAPI';
import type { ClaimResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { preserveClaimOrder, useClaimMutations } from '../../useClaimMutations';
import { ClaimEditForm } from './ClaimEditModalForm';
import { claimColumns } from './claimColumnDefinition';

import styles from '../mining-session-cockpit.module.scss';
import { cn } from '@/lib/utils/styles';
import { createDataListRows } from '@/shared/utils';

/** Display persisted claims that are still open and allow manual creation or depth editing. */
export function ClaimsTab({ sessionId }: { sessionId: string }) {
  const { t } = useTranslations();
  const claims = useGetApiV1MiningSessionIdClaims(sessionId, {
    query: {
      queryKey: getGetApiV1MiningSessionIdClaimsQueryKey(sessionId),
      structuralSharing: preserveClaimOrder,
    },
  });
  const catalogue = useGetApiV1LootMining({ search_type: 'OE' });
  const { create, update } = useClaimMutations(sessionId);
  const resetCreate = create.reset;
  const resetUpdate = update.reset;

  const [editing, setEditing] = useState<{
    claim: ClaimResponse | 'new';
    depthOnly: boolean;
  } | null>(null);

  const sourceClaims = claims.data?.claims;

  const claimRows = useMemo(
    () => [...(sourceClaims ?? [])].reverse(),
    [sourceClaims],
  );
  const resources = (catalogue.data ?? []).filter((item) =>
    item.type.split('/').some((type) => type === 'O' || type === 'E'),
  );

  /** Perform a manual write without registering the claim with the chat tracker. */
  async function save(values: {
    itemId: string;
    quantity: number;
    depth?: number;
  }) {
    if (!editing) return;
    try {
      if (editing.claim === 'new') {
        await create.mutateAsync({
          sessionId,
          data: {
            item_id: values.itemId,
            qty: values.quantity,
            is_hof: false,
            depth: values.depth,
          },
        });
      } else {
        await update.mutateAsync({
          sessionId,
          claimId: editing.claim.id,
          data: editing.depthOnly
            ? { depth: values.depth }
            : {
                item_id: values.itemId,
                qty: values.quantity,
                depth: values.depth,
              },
        });
      }
      setEditing(null);
    } catch {
      // The form displays the mutation error and keeps its input.
    }
  }

  /** Open a fresh manual form after clearing the previous mutation result. */
  const edit = useCallback(
    (claim: ClaimResponse | 'new', depthOnly = false) => {
      resetCreate();
      resetUpdate();
      setEditing({ claim, depthOnly });
    },
    [resetCreate, resetUpdate],
  );

  const columns = useMemo(() => claimColumns(t, edit), [t, edit]);

  const rows = useMemo(
    () =>
      createDataListRows(
        claimRows,
        columns,
        (claim) => claim.id,
        (claim) => cn(styles.claimRow, claim.depleted && styles.claimMuted),
      ),
    [claimRows, columns],
  );

  return (
    <>
      <Button
        type="button"
        disabled={!resources.length}
        onClick={() => edit('new')}
      >
        {t('MINING.CLAIMS_ADD')}
      </Button>
      {(claims.isError || catalogue.isError) && (
        <p role="alert">{t('MINING.CLAIMS_LOAD_ERROR')}</p>
      )}
      {claims.isPending && <p role="status">{t('MINING.CLAIMS_LOADING')}</p>}
      {claims.isSuccess && (
        <DataList
          listClassName={styles.claimList}
          rows={rows}
          ariaLabel={t('MINING.COCKPIT_CLAIMS')}
          emptyMessage={t('MINING.CLAIMS_EMPTY')}
          loadingMessage={t('MINING.CLAIMS_LOADING')}
          errorMessage={t('MINING.CLAIMS_LOAD_ERROR')}
        />
      )}
      {editing && (
        <ClaimEditForm
          claim={editing.claim === 'new' ? undefined : editing.claim}
          depthOnly={editing.depthOnly}
          resources={resources}
          pending={create.isPending || update.isPending}
          error={create.isError || update.isError}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}
    </>
  );
}
