import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';

import { Badge, Button } from '@/components/ui';
import { Dialog } from '@/components/ui/Dialog';
import { PREMIUM_FEATURE_COPY, type PremiumFeature } from '@/features/premium/lib/premium-gate-dialog-store';

type Props = {
  open: boolean;
  feature: PremiumFeature;
  onContinue: () => void;
  /** The rider closed the dialog (X, Escape, backdrop) without continuing. */
  onDismiss: () => void;
};

/**
 * Explainer shown to free riders before the paywall: what the tapped button does, a
 * "premium feature" badge, and a Continue that hands over to the paywall. Closing it backs
 * out without a paywall, so the share who continue measures interest, not a forced step.
 */
export function PremiumGateDialog({ open, feature, onContinue, onDismiss }: Props) {
  const { t } = useTranslation();
  const copy = PREMIUM_FEATURE_COPY[feature];

  return (
    <Dialog
      open={open}
      onClose={onDismiss}
      closeLabel={t('close')}
      size="sm"
      title={t(copy.title)}
      footer={
        <Button variant="primary" onClick={onContinue} className="w-full sm:w-auto">
          {t('premiumGateContinue')}
        </Button>
      }
    >
      <Badge tone="accent" className="mb-3">
        <Sparkles size={12} strokeWidth={2.5} />
        {t('premiumGateBadge')}
      </Badge>
      <p className="text-muted">{t(copy.body)}</p>
    </Dialog>
  );
}
