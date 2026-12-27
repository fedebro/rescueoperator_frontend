'use client';
import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';
import type { z } from 'zod';
import type { PurchaseDto } from '@/contracts';
import { monetizationApi } from '@/lib/api/depth';
import { qk } from '@/lib/api/query-keys';
import { useErrorMessage } from '@/lib/api/error-message';
import { isApiError } from '@/lib/api/errors';
import { formatAmount, formatDateTime } from '@/lib/format';
import { toast } from '@/stores/toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { useCareerId } from '@/features/game/hooks';
import { formatPrice } from './money';

/**
 * The online withdrawal function (art. 54-bis Codice del Consumo): next to every purchase that can still be refunded, two
 * steps, no reason asked. The server decides who may use it (`refundableUntil`).
 */
export function RefundRequestButton({ purchase }: { purchase: z.infer<typeof PurchaseDto> }) {
  const t = useTranslations('monetization.shop.refund');
  const tc = useTranslations('common');
  const locale = useLocale();
  const careerId = useCareerId();
  const errorMessage = useErrorMessage();
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.purchases(careerId) });
    void qc.invalidateQueries({ queryKey: qk.balance(careerId) });
    void qc.invalidateQueries({ queryKey: qk.ledger(careerId) });
  };
  const request = useMutation({
    mutationFn: () => monetizationApi.requestRefund(careerId, purchase.id),
    onSuccess: () => {
      setOpen(false);
      toast({ tone: 'success', title: t('done'), description: t('doneBody') });
      refresh();
    },
    onError: (e) => {
      const refused = isApiError(e) && e.code === 'CONFLICT';
      toast({ tone: 'danger', title: refused ? t('refused') : errorMessage(e) });
      if (refused) {
        setOpen(false);
        refresh();
      }
    },
  });
  if (!purchase.refundableUntil) return null;
  const price = formatPrice(purchase.priceMinor, purchase.currency, locale);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} data-testid="request-refund">
        <RotateCcw className="size-3.5" aria-hidden />
        {t('action')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={t('title')}
          description={t('body', { price, credits: formatAmount(purchase.credits, locale) })}
          closeLabel={tc('close')}
        >
          <p className="text-subtle text-xs">
            {t('until', { date: formatDateTime(purchase.refundableUntil, locale), order: purchase.id })}
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button
              variant="danger"
              loading={request.isPending}
              onClick={() => request.mutate()}
              data-testid="confirm-refund"
            >
              {t('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
