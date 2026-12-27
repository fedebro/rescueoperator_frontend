import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIntl } from '@/test/render';
import { useAuthStore } from '@/stores/auth';
import type { AdminPaymentReviewRow } from '@/lib/api/admin';
import type * as AdminApiModule from '@/lib/api/admin';
import { PaymentReviews } from './purchases';

const api = vi.hoisted(() => ({ openPaymentReviews: vi.fn(), resolvePaymentReview: vi.fn() }));
vi.mock('@/lib/api/admin', async (original) => {
  const real = await original<typeof AdminApiModule>();
  return { ...real, adminApi: { ...real.adminApi, ...api } };
});

const row: AdminPaymentReviewRow = {
  id: '7',
  reason: 'LINK_MISMATCH',
  receivedAt: '2026-12-27T10:00:00.000Z',
  amountMinor: 199,
  currency: 'EUR',
  providerRef: 'pi_swapped',
  purchaseId: null,
  packageId: 'PACK_XXL',
  expectedMinor: 4999,
  email: 'player@example.com',
  careerId: null,
  resolvedAt: null,
  resolvedBy: null,
  note: null,
};
const signIn = (role: 'SUPPORT' | 'GAME_ADMIN') =>
  useAuthStore.setState({
    user: { ...(useAuthStore.getState().user ?? {}), roles: ['USER', role] } as never,
  });
const show = () =>
  renderWithIntl(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PaymentReviews />
    </QueryClientProvider>,
  );

describe('payments to check', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signIn('GAME_ADMIN');
  });

  it('stays off the page when there is nothing to decide', async () => {
    api.openPaymentReviews.mockResolvedValue([]);
    const { container } = show();
    await waitFor(() => expect(api.openPaymentReviews).toHaveBeenCalled());
    expect(container.querySelector('[data-testid="payment-reviews"]')).toBeNull();
  });

  it('shows what was paid next to what was expected and closes a row with a written reason', async () => {
    api.openPaymentReviews.mockResolvedValue([row]);
    api.resolvePaymentReview.mockResolvedValue({ ...row, resolvedAt: '2026-12-27T11:00:00.000Z' });
    show();
    const section = await screen.findByTestId('payment-reviews');
    expect(section.textContent).toMatch(/1[.,]99/);
    expect(section.textContent).toMatch(/PACK_XXL.*49[.,]99/);
    fireEvent.click(screen.getByTestId('resolve-payment'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(dialog.querySelector('textarea')!, { target: { value: 'Refunded on Stripe' } });
    fireEvent.submit(dialog.querySelector('form')!);
    await waitFor(() => expect(api.resolvePaymentReview).toHaveBeenCalledWith('7', 'Refunded on Stripe'));
  });

  it('lets support read but not close', async () => {
    signIn('SUPPORT');
    api.openPaymentReviews.mockResolvedValue([row]);
    show();
    await screen.findByTestId('payment-reviews');
    expect(screen.queryByTestId('resolve-payment')).toBeNull();
  });
});
