import type { ComponentType } from 'react';
import { toast } from 'sonner';
import type { ChatEvent } from '@em-app/workers';
import { useTranslations } from '@/i18n/useTranslations';
import type { ClaimTracker } from './claim-tracker';
import type { ClaimTransition } from './miningClaims.types';

/** Return an event handler that updates claims and shows notifications with consumer-provided icons. */
export function useClaimNotifications(
  tracker: ClaimTracker,
  ResourceIcon: ComponentType<{ resource: string }>,
  persist: (transition: ClaimTransition, onDepleted: () => void) => void,
): (event: ChatEvent) => void {
  const { t } = useTranslations();

  /** Apply each event once and notify the user of claim transitions. */
  return (event) => {
    const result = tracker.process(event);
    if (import.meta.env.DEV && result?.kind === 'diagnostic')
      console.debug('Ignored claim event', result.reason);
    if (!result || result.kind === 'diagnostic' || result.kind === 'extracted')
      return;

    const { claim } = result;
    // Without a catalogue type the claim cannot be created: persistence reports the error.
    if (result.kind === 'found' && claim.type) {
      toast(
        t('TRACKER.CLAIM_FOUND')
          .replace('{resource}', claim.resource)
          .replace('{type}', claim.type),
        {
          className: 'app-toast-claim app-toast-resource',
          icon: <ResourceIcon resource={claim.resource} />,
        },
      );
    }

    /** Show the frozen extraction totals once the server confirms the depletion. */
    function notifyDepleted() {
      toast.success(
        t('TRACKER.CLAIM_DEPLETED')
          .replace('{resource}', claim.resource)
          .replace('{quantity}', claim.quantity)
          .replace('{tt}', claim.tt),
        {
          className: 'app-toast-resource',
          icon: <ResourceIcon resource={claim.resource} />,
        },
      );
    }

    persist(result, notifyDepleted);
  };
}
