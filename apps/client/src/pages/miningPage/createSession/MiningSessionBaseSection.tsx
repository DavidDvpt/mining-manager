import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import {
  ComboboxRHF,
  InputRHF,
  NativeSelectRHF,
  RadioRHF,
  RadioRHFItem,
} from '@em-app/form-rhf';
import { Section } from '@/shared/components';
import {
  getGetApiV1PlanetPlanetIdZoneQueryKey,
  useGetApiV1Planet,
  useGetApiV1PlanetPlanetIdZone,
} from '@/api/generated/miningManagerAPI';
import { useTranslations } from '@/i18n/useTranslations';

import type { MiningSessionFormValues } from '@/shared/types/mining';
import styles from './mining-session-form.module.scss';

/** Render the base fields and suggest saved zones for the selected planet. */
export function MiningSessionBaseSection(): import('react').JSX.Element {
  const { t } = useTranslations();
  const { setValue } = useFormContext<MiningSessionFormValues>();
  const planet = useWatch<MiningSessionFormValues>({ name: 'planet' });
  const planetsQuery = useGetApiV1Planet();
  const zonesQuery = useGetApiV1PlanetPlanetIdZone(String(planet ?? ''), {
    query: {
      queryKey: getGetApiV1PlanetPlanetIdZoneQueryKey(String(planet ?? '')),
      enabled: Boolean(String(planet ?? '').trim()),
    },
  });
  const zones = zonesQuery.data ?? [];

  useEffect((): void => {
    if (String(planet ?? '').trim() || !planetsQuery.data) {
      return;
    }

    const defaultPlanet = planetsQuery.data.find(
      (availablePlanet): boolean => availablePlanet.name === 'Calypso',
    );
    if (defaultPlanet) {
      setValue('planet', defaultPlanet.id, { shouldValidate: true });
    }
  }, [planet, planetsQuery.data, setValue]);

  useEffect((): void => {
    setValue('zone', '');
  }, [planet, setValue]);

  return (
    <Section aria-labelledby="mining-session-base-title">
      <h1 id="mining-session-base-title">{t('MINING.BASE')}</h1>
      <div className={styles.baseFields}>
        <InputRHF
          name="clicks"
          label={t('MINING.CLICKS')}
          type="number"
          min={1}
          step={1}
          className={styles.clicksInput}
        />
        <fieldset className={`${styles.fieldset} ${styles.searchTypeField}`}>
          <legend id="mining-session-search-type-label">
            {t('MINING.SEARCH_TYPE')}
          </legend>
          <RadioRHF
            name="searchType"
            aria-label={t('MINING.SEARCH_TYPE')}
            className={styles.options}
          >
            <RadioRHFItem value="E" className={styles.option}>
              {t('MINING.ENMATTER')}
            </RadioRHFItem>
            <RadioRHFItem value="O" className={styles.option}>
              {t('MINING.ORE')}
            </RadioRHFItem>
            <RadioRHFItem value="OE" className={styles.option}>
              {t('MINING.ORE_ENMATTER')}
            </RadioRHFItem>
          </RadioRHF>
        </fieldset>
        <NativeSelectRHF
          name="planet"
          label={t('MINING.PLANET')}
          required
          options={[
            { value: '', label: '—' },
            ...(planetsQuery.data ?? []).map(
              (availablePlanet): { value: string; label: string } => ({
                value: availablePlanet.id,
                label: availablePlanet.name,
              }),
            ),
          ]}
        />
        <ComboboxRHF
          name="zone"
          label={t('MINING.ZONE')}
          placeholder={t('MINING.SETUP.ZONE_PLACEHOLDER')}
          options={zones.map((zone): { value: string; label: string } => ({
            value: zone.id,
            label: zone.name,
          }))}
          disabled={!String(planet ?? '').trim()}
        />
      </div>
    </Section>
  );
}

export default MiningSessionBaseSection;
