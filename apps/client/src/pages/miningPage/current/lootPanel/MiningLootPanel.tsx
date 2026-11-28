import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1MiningSessionIdLinesQueryKey,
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
import { Autocomplete } from '@/shared/components/form/Autocomplete';
import { MiningLootQuantityModal } from './MiningLootQuantityModal';
import type { MiningSearchType } from '@/shared/types/mining';

import styles from './mining-loot-panel.module.scss';
import LootCard from './LootCard';

type Editing = { itemId: string; name: string; line?: SessionLineResponse };

/** Classify a material by its catalogue type, keeping unrecognised resources as others. */
function classify(materialType?: string | null): {
  group: 'unrefined' | 'refined';
  type: 'ore' | 'enmatter' | 'treasure' | 'others';
} {
  const type = materialType?.toLowerCase() ?? '';
  return {
    group: type.startsWith('refined') ? 'refined' : 'unrefined',
    type: type.includes('ore')
      ? 'ore'
      : type.includes('enmatter')
        ? 'enmatter'
        : type.includes('treasure')
          ? 'treasure'
          : 'others',
  };
}

/** Display current produced loot, catalogue search and quantity editing for an owned session. */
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
          popoverClassName={styles.lootSuggestions}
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
          onSelect={(id) => {
            const item = candidates.find((candidate) => candidate.id === id);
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
                        if (selected.itemId) setEditing({ itemId: selected.itemId, name: selected.item?.name ?? '', line: selected });
                      }}
                      onError={() => setDeleteError(true)}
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
    </>
  );
}
