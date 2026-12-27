import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIntl } from '@/test/render';
import { legalUrl } from './legal';
import { PurchaseHistory } from './credits-screen';

const requestRefund = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/game/hooks', () => ({ useSnapshot: () => null, useCareerId: () => 'car_TEST' }));
vi.mock('@/lib/api/depth', () => ({ monetizationApi: { requestRefund } }));

const PURCHASE = {
  id: 'pur_ONE',
  packageId: 'PACK_M',
  credits: '2800',
  priceMinor: 499,
  currency: 'EUR',
  status: 'CREDITED' as const,
  createdAt: '2026-12-27T17:27:42.000Z',
  completedAt: '2026-12-27T17:28:26.000Z',
  refundableUntil: '2027-01-10T23:59:59.999Z' as string | null,
  refundRequestedAt: null as string | null,
};
const show = (purchase = PURCHASE) =>
  renderWithIntl(
    <QueryClientProvider client={new QueryClient()}>
      <PurchaseHistory purchases={[purchase]} packages={[]} />
    </QueryClientProvider>,
  );

describe('withdrawing from a purchase', () => {
  beforeEach(() => requestRefund.mockReset());

  it('asks for a confirmation that names the amount, then sends the request', async () => {
    requestRefund.mockResolvedValue({ ...PURCHASE, refundableUntil: null });
    show();
    fireEvent.click(screen.getByTestId('request-refund'));
    expect(requestRefund).not.toHaveBeenCalled();
    expect(await screen.findByRole('dialog')).toHaveTextContent('4,99');
    fireEvent.click(screen.getByTestId('confirm-refund'));
    await waitFor(() => expect(requestRefund).toHaveBeenCalledWith('car_TEST', 'pur_ONE'));
  });

  it('is not offered when the server says no, and shows a request in progress', () => {
    show({ ...PURCHASE, refundableUntil: null, refundRequestedAt: '2026-12-28T09:00:00.000Z' });
    expect(screen.queryByTestId('request-refund')).toBeNull();
    expect(document.querySelector('[data-status="REFUND_REQUESTED"]')).not.toBeNull();
  });

  it('links the legal pages on the public site, in the language of the player', () => {
    expect(legalUrl('terms', 'de')).toMatch(/^https?:\/\/.+\/de\/legal\/terms$/);
  });
});
