import { useState, type ComponentType } from 'react';
import { toast } from 'sonner';
import type { ChatEvent } from '@em-app/workers';
import { useTranslations } from '@/i18n/useTranslations';
import { ClaimTracker } from './claim-tracker';

/** Return an event handler that updates claims and shows notifications with consumer-provided icons. */
export function useClaimNotifications(
  tracker: ClaimTracker | undefined,
  ResourceIcon: ComponentType<{ resource: string }>,
): (event: ChatEvent) => void {
  const { t } = useTranslations();
  const [localTracker] = useState(() => new ClaimTracker());
  const claimTracker = tracker ?? localTracker;

  /** Apply each event once and notify the user of claim transitions. */
  return (event) => {
    const result = claimTracker.process(event);
    if (result?.kind === 'found') {
      toast(
        t('TRACKER.CLAIM_FOUND')
          .replace('{resource}', result.claim.resource)
          .replace('{type}', result.claim.type),
        {
          className: 'app-toast-claim app-toast-resource',
          icon: <ResourceIcon resource={result.claim.resource} />,
        },
      );
    } else if (result?.kind === 'depleted') {
      toast.success(
        t('TRACKER.CLAIM_DEPLETED')
          .replace('{resource}', result.claim.resource)
          .replace('{quantity}', result.claim.quantity)
          .replace('{tt}', result.claim.tt),
        {
          className: 'app-toast-resource',
          icon: <ResourceIcon resource={result.claim.resource} />,
        },
      );
    }
  };
}
