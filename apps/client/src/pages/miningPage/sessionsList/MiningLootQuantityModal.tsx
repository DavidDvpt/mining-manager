import { z } from 'zod';
import { useTranslations } from '@/i18n/useTranslations';
import { GenericForm } from '@/shared/components/form/GenericForm';
import { InputRHF } from '@/shared/components/form/InputRHF';
import { FormButtonsSection } from '@/shared/components/form/FormButtonsSection';
import { Modal } from '@/shared/components/modal';
import styles from './mining-sessions-list.module.scss';

const quantitySchema = z.object({ quantity: z.number().int().min(0) });

/** Edit a nonnegative loot quantity and report the validated value to the caller. */
export function MiningLootQuantityModal({
  name,
  quantity,
  pending,
  error,
  onCancel,
  onSave,
}: {
  name: string;
  quantity: number;
  pending: boolean;
  error: boolean;
  onCancel: () => void;
  onSave: (values: z.infer<typeof quantitySchema>) => Promise<void>;
}) {
  const { t } = useTranslations();
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      title={name}
    >
      <GenericForm
        schema={quantitySchema}
        defaultValues={{ quantity }}
        onSubmit={onSave}
      >
        {error && <p role="alert">{t('MINING.LOOT_ERROR')}</p>}
        <div className={styles.lootQuantityField}>
          <InputRHF
            type="number"
            min={0}
            step={1}
            name="quantity"
            label={t('MINING.LOOT_QUANTITY')}
          />
        </div>
        <FormButtonsSection
          onCancel={onCancel}
          cancelLabel={t('MINING.LOOT_CANCEL')}
          submitLabel={t('MINING.LOOT_SAVE')}
          submitDisabled={pending}
        />
      </GenericForm>
    </Modal>
  );
}
