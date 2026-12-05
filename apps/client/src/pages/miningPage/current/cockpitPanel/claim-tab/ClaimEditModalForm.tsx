import { InputRHF, ModalForm, NativeSelectRHF } from '@em-app/form-rhf';
import { z } from 'zod';
import type { ClaimResponse, SessionLootResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';

const claimSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(0).max(2_147_483_647),
  depth: z.number().min(0).max(9999.9).multipleOf(0.1).optional(),
});
const claimDepthSchema = claimSchema.required({ depth: true });

type ClaimFormValues = z.infer<typeof claimSchema>;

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
      }}
      onSubmit={onSave}
      pending={pending}
      onCancel={onCancel}
      cancelLabel={t('MINING.LOOT_CANCEL')}
      submitLabel={t('MINING.LOOT_SAVE')}
    >
      {error && <p role="alert">{t('MINING.CLAIMS_SAVE_ERROR')}</p>}
      {!claim && (
        <>
          <NativeSelectRHF
            name="itemId"
            label={t('MINING.CLAIMS_RESOURCE')}
            options={resources.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
          />
          <InputRHF
            name="quantity"
            label={t('MINING.CLAIMS_QUANTITY')}
            type="number"
            min={0}
            step={1}
          />
        </>
      )}
      {claim && !depthOnly && (
        <>
          <NativeSelectRHF
            name="itemId"
            label={t('MINING.CLAIMS_RESOURCE')}
            options={resources.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
          />
          <InputRHF
            name="quantity"
            label={t('MINING.CLAIMS_QUANTITY')}
            type="number"
            min={0}
            step={1}
          />
        </>
      )}
      <InputRHF
        name="depth"
        label={t('MINING.CLAIMS_DEPTH')}
        type="number"
        min={0}
        max={9999.9}
        step={0.1}
        required={depthOnly}
      />
    </ModalForm>
  );
}
