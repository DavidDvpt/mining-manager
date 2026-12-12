import { useCallback, useMemo, useState } from 'react';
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
  RefinageRecipeResponse,
  MiningProducedLineResponse,
} from '@/api/generated/model';
import { getItemImageUrl } from '@/config/images';
import { useTranslations } from '@/i18n/useTranslations';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { SubSection } from '@/shared/components/containers';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  getMiningLootQuantities,
  getRefinageMaximum,
} from '@/modules/refinage/refinageAvailability';
import { Autocomplete } from '@em-app/ui';
import { MiningLootQuantityModal } from './MiningLootQuantityModal';
import type { MiningSearchType } from '@/shared/types/mining';

import styles from './mining-loot-panel.module.scss';
import LootCard from './LootCard';
import { classify } from './classifyMaterial';

type Editing = { itemId: string; name: string; line?: SessionLineResponse };

const groups = ['unrefined', 'refined'] as const;
const types = ['ore', 'enmatter', 'treasure', 'others'] as const;
const emptyLines: MiningProducedLineResponse[] = [];

function combineRecipes(queries: { data?: RefinageRecipeResponse[] }[]) {
  return queries.map((query) => query.data ?? null);
}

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
  const navigate = useNavigate();
  const location = useLocation();

  const [editing, setEditing] = useState<Editing | null>(null);

  const catalogue = useGetApiV1LootMining({ search_type: searchType });
  const lines = useGetApiV1MiningSessionIdLines(sessionId);
  const refresh = useCallback(
    () => Promise.all([
      client.invalidateQueries({
        queryKey: getGetApiV1MiningSessionIdLinesQueryKey(sessionId),
      }),
      client.invalidateQueries({
        queryKey: getGetApiV1ValuationsMiningSessionIdLotsQueryKey(sessionId),
      }),
    ]),
    [client, sessionId],
  );

  const create = usePostApiV1MiningSessionIdLines();
  const update = usePutApiV1MiningSessionIdLinesSessionLineId();
  const createLine = create.mutateAsync;
  const updateLine = update.mutateAsync;
  const [deleteError, setDeleteError] = useState(false);
  const entries = lines.data ?? emptyLines;

  const quantities = useMemo(
    () => getMiningLootQuantities(entries, sessionId),
    [entries, sessionId],
  );

  const lootItemIds = useMemo(() => [...quantities.keys()], [quantities]);

  const recipeQueries = useQueries({
    queries: lootItemIds.map((itemId) =>
      getGetApiV1RefinageRecipeOriginIdQueryOptions(itemId),
    ),
    combine: combineRecipes,
  });
  const refinableItemIds = useMemo(
    () => new Set(
      lootItemIds.filter((_, index) =>
        recipeQueries[index]?.some(
          (recipe) => getRefinageMaximum(recipe, quantities) > 0,
        ),
      ),
    ),
    [lootItemIds, quantities, recipeQueries],
  );
  const candidates = useMemo(() => {
    const existingItemIds = new Set(entries.map((line) => line.itemId));
    return (catalogue.data ?? [])
      .filter((item) => !existingItemIds.has(item.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [catalogue.data, entries]);

  const groupedEntries = useMemo(() => {
    const result = new Map<string, typeof entries>();
    for (const entry of entries) {
      const { group, type } = classify(entry.materialType);
      const key = `${group}:${type}`;
      const items = result.get(key) ?? [];
      items.push(entry);
      result.set(key, items);
    }
    for (const items of result.values()) {
      items.sort((a, b) => (a.item?.name ?? '').localeCompare(b.item?.name ?? ''));
    }
    return result;
  }, [entries]);
  const labels = {
    unrefined: t('MINING.LOOT_UNREFINED'),
    refined: t('MINING.LOOT_REFINED'),
    ore: t('MINING.LOOT_ORE'),
    enmatter: t('MINING.LOOT_ENMATTER'),
    treasure: t('MINING.LOOT_TREASURE'),
    others: t('MINING.LOOT_OTHERS'),
  };

  /** Select a catalogue suggestion and open its quantity form. */
  const selectItem = useCallback((item: SessionLootResponse) => {
    setEditing({ itemId: item.id, name: item.name });
  }, []);

  const editLine = useCallback((line: MiningProducedLineResponse) => {
    if (line.itemId) {
      setEditing({ itemId: line.itemId, name: line.item?.name ?? '', line });
    }
  }, []);

  const refineLine = useCallback((line: MiningProducedLineResponse) => {
    if (line.itemId) {
      navigate(`${location.pathname}/${line.itemId}/refinage`, {
        state: { scope: 'mining', sessionLine: line },
      });
    }
  }, [location.pathname, navigate]);

  const showDeleteError = useCallback(() => setDeleteError(true), []);

  /** Save a new line or replace the selected line's nonnegative quantity. */
  const save = useCallback(async ({ quantity }: { quantity: number }) => {
    if (!editing) return;
    try {
      if (editing.line)
        await updateLine({
          sessionId,
          sessionLineId: editing.line.id,
          data: { quantity },
        });
      else
        await createLine({
          sessionId,
          data: { item_id: editing.itemId, quantity },
        });
      await refresh();
      setEditing(null);
    } catch {
      // The mutation error remains visible in the form.
    }
  }, [editing, updateLine, createLine, sessionId, refresh]);

  const hasError = catalogue.isError || lines.isError || create.isError || update.isError || deleteError;
  const isLoading = catalogue.isPending || lines.isPending;
  const isSaving = create.isPending || update.isPending;
  const hasSaveError = create.isError || update.isError;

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
      {hasError && <p role="alert">{t('MINING.LOOT_ERROR')}</p>}
      {isLoading && (
        <p role="status">{t('MINING.LOOT_LOADING')}</p>
      )}
      {groups.map((group) => (
        <SubSection key={group} className={styles.lootGroup}>
          <h2>{labels[group]}</h2>
          {types.map((type) => {
            const selected = groupedEntries.get(`${group}:${type}`) ?? emptyLines;
            return selected.length ? (
              <SubSection key={type} className={styles.lootType}>
                <h3>{labels[type]}</h3>
                <div className={styles.lootCards}>
                  {selected.map((line) => (
                    <LootCard
                      key={line.id}
                      line={line}
                      sessionId={sessionId}
                      onEdit={editLine}
                      onError={showDeleteError}
                      hasAvailableRecipe={
                        !!line.itemId && refinableItemIds.has(line.itemId)
                      }
                      onRefine={() => refineLine(line)}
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
          pending={isSaving}
          error={hasSaveError}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}
    </>
  );
}
