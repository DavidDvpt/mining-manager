import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button, DataList } from '@em-app/ui';
import {
  getGetApiV1MiningSessionIdLinesQueryKey,
  getGetApiV1ValuationsMiningSessionIdLotsQueryKey,
  useGetApiV1LootMining,
  useGetApiV1MiningSessionIdClaims,
} from '@/api/generated/miningManagerAPI';
import type { ClaimResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { useClaimMutations } from '@/modules/miningClaims';
import { ClaimEditForm } from './ClaimEditModalForm';
import type { ClaimFormValues } from './claimFormSchema';
import { claimColumns } from './claimColumnDefinition';

import styles from '../mining-session-cockpit.module.scss';
import { cn } from '@/lib/utils/styles';
import { createDataListRows } from '@/shared/utils';

/**
 * Display the session's claims, newest first, and allow editing them.
 *
 * `openOnly` hides the depleted claims and the manual creation, and shows a
 * title over a borderless list, with nothing below it when no claim is open.
 */
export function ClaimList({
  sessionId,
  openOnly = false,
}: {
  sessionId: string;
  openOnly?: boolean;
}) {
  const { t } = useTranslations();
  const client = useQueryClient();
  const claims = useGetApiV1MiningSessionIdClaims(sessionId);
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
    () =>
      (sourceClaims ?? [])
        .filter((claim) => !openOnly || !claim.depleted)
        .reverse(),
    [sourceClaims, openOnly],
  );
  const resources = (catalogue.data ?? []).filter((item) =>
    item.type.split('/').some((type) => type === 'O' || type === 'E'),
  );

  /** Perform a manual write without registering the claim with the chat tracker. */
  async function save(values: ClaimFormValues) {
    if (!editing) return;
    // The API adds a claim to the loot when it becomes depleted, so send only that change.
    const depletes =
      values.isDepleted && (editing.claim === 'new' || !editing.claim.depleted);
    try {
      if (editing.claim === 'new') {
        await create.mutateAsync({
          sessionId,
          data: {
            item_id: values.itemId,
            qty: values.quantity,
            is_hof: false,
            depth: values.depth,
            latitude: values.latitude,
            longitude: values.longitude,
            isDepleted: values.isDepleted,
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
                depth: values.depth ?? null,
                latitude: values.latitude ?? null,
                longitude: values.longitude ?? null,
                ...(depletes && { isDepleted: true }),
              },
        });
      }
      if (depletes) {
        for (const queryKey of [
          getGetApiV1MiningSessionIdLinesQueryKey(sessionId),
          getGetApiV1ValuationsMiningSessionIdLotsQueryKey(sessionId),
        ])
          void client.invalidateQueries({ queryKey });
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
      {openOnly ? (
        <h3 className={styles.openClaimsTitle}>{t('MINING.CLAIMS_OPEN')}</h3>
      ) : (
        <Button
          type="button"
          className={styles.addClaim}
          disabled={!resources.length}
          onClick={() => edit('new')}
        >
          {t('MINING.CLAIMS_ADD')}
        </Button>
      )}
      {(claims.isError || catalogue.isError) && (
        <p role="alert">{t('MINING.CLAIMS_LOAD_ERROR')}</p>
      )}
      {claims.isPending && <p role="status">{t('MINING.CLAIMS_LOADING')}</p>}
      {claims.isSuccess && (!openOnly || rows.length > 0) && (
        <DataList
          listClassName={cn(styles.claimList, openOnly && styles.openClaims)}
          rows={rows}
          ariaLabel={t(
            openOnly ? 'MINING.CLAIMS_OPEN' : 'MINING.COCKPIT_CLAIMS',
          )}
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
