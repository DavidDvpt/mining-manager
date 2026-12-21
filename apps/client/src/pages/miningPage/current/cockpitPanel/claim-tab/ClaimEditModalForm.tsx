import {
  CheckboxRHF,
  InputRHF,
  ModalForm,
  NativeSelectRHF,
} from '@em-app/form-rhf';
import type { ClaimResponse, SessionLootResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import {
  claimDepthSchema,
  claimSchema,
  type ClaimFormValues,
} from './claimFormSchema';
import styles from './claim-edit-form.module.scss';

/** Validate a new or fully edited claim, or require depth when entering depth only. */
export function ClaimEditForm({
  claim,
  depthOnly = false,
  resources,
  pending,
  error,
  onCancel,
  onSave,
}: {
  claim?: ClaimResponse;
  depthOnly?: boolean;
  resources: SessionLootResponse[];
  pending: boolean;
  error: boolean;
  onCancel: () => void;
  onSave: (values: ClaimFormValues) => Promise<void>;
}) {
  const { t } = useTranslations();

  /** Dismiss the controlled modal when the shared form allows it to close. */
  function changeOpen(open: boolean) {
    if (!open) onCancel();
  }

  const depthField = (
    <InputRHF
      name="depth"
      label={t('MINING.CLAIMS_DEPTH')}
      type="number"
      min={0}
      max={9999.9}
      step={0.1}
      required={depthOnly}
    />
  );

  return (
    <ModalForm
      open
      onOpenChange={changeOpen}
      title={
        claim
          ? (depthOnly
              ? t('MINING.CLAIMS_EDIT_DEPTH')
              : t('MINING.CLAIMS_EDIT')
            ).replace('{resource}', claim.item.name)
          : t('MINING.CLAIMS_ADD')
      }
      schema={depthOnly ? claimDepthSchema : claimSchema}
      defaultValues={{
        itemId: claim?.itemId ?? resources[0]?.id ?? '',
        quantity: claim?.qty ?? 0,
        depth: claim?.depth != null ? Number(claim.depth) : undefined,
        latitude: claim?.latitude ?? undefined,
        longitude: claim?.longitude ?? undefined,
        isDepleted: claim?.depleted ?? false,
      }}
      onSubmit={onSave}
      pending={pending}
      onCancel={onCancel}
      cancelLabel={t('MINING.LOOT_CANCEL')}
      submitLabel={t('MINING.LOOT_SAVE')}
      formClassName={styles.form}
      align="right"
    >
      {error && <p role="alert">{t('MINING.CLAIMS_SAVE_ERROR')}</p>}
      {depthOnly ? (
        depthField
      ) : (
        <>
          <NativeSelectRHF
            name="itemId"
            label={t('MINING.CLAIMS_RESOURCE')}
            options={resources.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
          />
          <div className={styles.row}>
            <InputRHF
              name="quantity"
              label={t('MINING.CLAIMS_QUANTITY')}
              type="number"
              min={0}
              step={1}
            />
            {depthField}
          </div>
          <div className={styles.row}>
            <InputRHF
              name="latitude"
              label={t('MINING.CLAIMS_LATITUDE')}
              type="number"
              step={1}
            />
            <InputRHF
              name="longitude"
              label={t('MINING.CLAIMS_LONGITUDE')}
              type="number"
              step={1}
            />
          </div>
          {/* A depleted claim already fed the loot, so it cannot be reopened here. */}
          <CheckboxRHF
            name="isDepleted"
            label={t('MINING.CLAIMS_DEPLETED')}
            disabled={claim?.depleted}
          />
        </>
      )}
    </ModalForm>
  );
}
