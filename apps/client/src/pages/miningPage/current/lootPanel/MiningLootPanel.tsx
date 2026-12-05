import { useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1MiningSessionIdLinesQueryKey,
  getGetApiV1RefinageRecipeOriginIdQueryOptions,
  getGetApiV1ValuationsMiningSessionIdLotsQueryKey,
  useGetApiV1LootMining,
  useGetApiV1MiningSessionIdLines,
  usePostApiV1MiningSessionIdLines,
  usePutApiV1MiningSessionIdLinesSessionLineId,
} from '@/api/generated/miningManagerAPI';
import type {
  SessionLootResponse,
  SessionLineResponse,
} from '@/api/generated/model';
import { getItemImageUrl } from '@/config/images';
import { useTranslations } from '@/i18n/useTranslations';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { SubSection } from '@/shared/components/containers';
import { RefinageModal } from '@/shared/components/modal/refinage';
import {
  getMiningLootQuantities,
  getRefinageMaximum,
} from '@/shared/components/modal/refinage/refinageAvailability';
import { Autocomplete } from '@em-app/ui';
import { MiningLootQuantityModal } from './MiningLootQuantityModal';
import type { MiningSearchType } from '@/shared/types/mining';

import styles from './mining-loot-panel.module.scss';
import LootCard from './LootCard';
import { classify } from './classifyMaterial';

type Editing = { itemId: string; name: string; line?: SessionLineResponse };

/** Display produced loot and open the quantity or refinement form for a selected line. */
export function MiningLootPanel({
  sessionId,
  searchType,
}: {
  sessionId: string;
  searchType: MiningSearchType;
}) {
  const { t } = useTranslations();
  const client = useQueryClient();

  const [editing, setEditing] = useState<Editing | null>(null);

  const [refiningLineId, setRefiningLineId] = useState<string | null>(null);

  const catalogue = useGetApiV1LootMining({ search_type: searchType });
  const lines = useGetApiV1MiningSessionIdLines(sessionId);
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({
        queryKey: getGetApiV1MiningSessionIdLinesQueryKey(sessionId),
      }),
      client.invalidateQueries({
        queryKey: getGetApiV1ValuationsMiningSessionIdLotsQueryKey(sessionId),
      }),
    ]);
  const create = usePostApiV1MiningSessionIdLines();
  const update = usePutApiV1MiningSessionIdLinesSessionLineId();
  const [deleteError, setDeleteError] = useState(false);
  const entries = lines.data ?? [];
  const quantities = getMiningLootQuantities(entries, sessionId);
  const lootItemIds = [...quantities.keys()];
  const recipeQueries = useQueries({
    queries: lootItemIds.map((itemId) =>
      getGetApiV1RefinageRecipeOriginIdQueryOptions(itemId),
    ),
  });
  const refinableItemIds = new Set(
    lootItemIds.filter((_, index) =>
      recipeQueries[index].data?.some(
        (recipe) => getRefinageMaximum(recipe, quantities) > 0,
      ),
    ),
  );
  const refiningLine = entries.find(
    (line) => line.id === refiningLineId && line.session?.endedAt === null,
  );
  const candidates = (catalogue.data ?? [])
    .filter((item) => !entries.some((line) => line.itemId === item.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const groups = ['unrefined', 'refined'] as const;
  const types = ['ore', 'enmatter', 'treasure', 'others'] as const;
  const labels = {
    unrefined: t('MINING.LOOT_UNREFINED'),
    refined: t('MINING.LOOT_REFINED'),
    ore: t('MINING.LOOT_ORE'),
    enmatter: t('MINING.LOOT_ENMATTER'),
    treasure: t('MINING.LOOT_TREASURE'),
    others: t('MINING.LOOT_OTHERS'),
  };

  /** Select a catalogue suggestion and open its quantity form. */
  function selectItem(item: SessionLootResponse) {
    setEditing({ itemId: item.id, name: item.name });
  }

  /** Save a new line or replace the selected line's nonnegative quantity. */
  async function save({ quantity }: { quantity: number }) {
    if (!editing) return;
    try {
      if (editing.line)
        await update.mutateAsync({
          sessionId,
          sessionLineId: editing.line.id,
          data: { quantity },
        });
      else
        await create.mutateAsync({
          sessionId,
          data: { item_id: editing.itemId, quantity },
        });
      await refresh();
      setEditing(null);
    } catch {
      // The mutation error remains visible in the form.
    }
  }

  return (
    <>
      <div className={styles.lootSearch}>
        <Autocomplete
          label={t('MINING.LOOT_SEARCH')}
          placeholder={t('MINING.LOOT_SEARCH_PLACEHOLDER')}
          optionClassName={styles.lootSuggestion}
          contentClassName={styles.lootSuggestions}
          clearInputOnSelect
          options={candidates.map((item) => ({
            id: item.id,
            label: (
              <span className={styles.lootOption}>
                <EntropiaImage
                  url={getItemImageUrl(item.imgId)}
                  alt=""
                  size="small"
                  className={styles.lootOptionImage}
                />
                <span>{item.name}</span>
              </span>
            ),
            searchText: item.name,
          }))}
          onSelect={(option) => {
            const item = candidates.find(
              (candidate) => candidate.id === option.id,
            );
            if (item) selectItem(item);
          }}
        />
      </div>
      {(catalogue.isError ||
        lines.isError ||
        create.isError ||
        update.isError ||
        deleteError) && <p role="alert">{t('MINING.LOOT_ERROR')}</p>}
      {(catalogue.isPending || lines.isPending) && (
        <p role="status">{t('MINING.LOOT_LOADING')}</p>
      )}
      {groups.map((group) => (
        <SubSection key={group} className={styles.lootGroup}>
          <h2>{labels[group]}</h2>
          {types.map((type) => {
            const selected = entries
              .filter((entry) => {
                const category = classify(entry.materialType);
                return category.group === group && category.type === type;
              })
              .sort((a, b) =>
                (a.item?.name ?? '').localeCompare(b.item?.name ?? ''),
              );
            return selected.length ? (
              <SubSection key={type} className={styles.lootType}>
                <h3>{labels[type]}</h3>
                <div className={styles.lootCards}>
                  {selected.map((line) => (
                    <LootCard
                      key={line.id}
                      line={line}
                      sessionId={sessionId}
                      onEdit={(selected) => {
                        if (selected.itemId)
                          setEditing({
                            itemId: selected.itemId,
                            name: selected.item?.name ?? '',
                            line: selected,
                          });
                      }}
                      onError={() => setDeleteError(true)}
                      hasAvailableRecipe={
                        !!line.itemId && refinableItemIds.has(line.itemId)
                      }
                      onRefine={() => setRefiningLineId(line.id)}
                    />
                  ))}
                </div>
              </SubSection>
            ) : null;
          })}
        </SubSection>
      ))}
      {editing && (
        <MiningLootQuantityModal
          name={editing.name}
          quantity={editing.line?.qty ?? 0}
          pending={create.isPending || update.isPending}
          error={create.isError || update.isError}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}
      {refiningLine?.itemId && (
        <RefinageModal
          originId={refiningLine.itemId}
          scope={{
            kind: 'mining',
            sessionId,
            sourceLineId: refiningLine.id,
            lines: entries,
          }}
          onCancel={() => setRefiningLineId(null)}
        />
      )}
    </>
  );
}
