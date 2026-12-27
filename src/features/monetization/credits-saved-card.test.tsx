import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import { renderWithIntl } from '@/test/render';
import { snapshot } from '@/test/fixtures';
import { CreditsScreen } from './credits-screen';

const state = vi.hoisted(() => ({ snapshot: null as unknown, savedPaymentMethod: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/game/hooks', () => ({
  useSnapshot: () => state.snapshot,
  useCareerId: () => 'car_TEST',
}));
vi.mock('./gate', () => ({ useMonetizationPageGuard: () => true }));
vi.mock('./ads/rewarded-card', () => ({ RewardedAdCard: () => null }));
vi.mock('@/lib/api/endpoints', () => ({
  gameApi: { balance: () => Promise.resolve({ balance: '0', purchasedCredits: '0' }) },
}));
vi.mock('@/lib/api/depth', () => ({
  monetizationApi: {
    packages: () => Promise.resolve([]),
    purchases: () => Promise.resolve([]),
    savedPaymentMethod: state.savedPaymentMethod,
  },
}));

const EMPTY = { present: false, brand: null, last4: null, expMonth: null, expYear: null };
const show = () =>
  renderWithIntl(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CreditsScreen />
    </QueryClientProvider>,
  );

describe('saved card in the credit shop', () => {
  beforeEach(() => {
    state.snapshot = snapshot();
  });

  it('is not offered when the shop sells through payment links', async () => {
    state.savedPaymentMethod.mockResolvedValue({ ...EMPTY, supported: false });
    show();
    await waitFor(() => expect(screen.queryByTestId('save-card')).toBeNull());
    expect(await screen.findByTestId('no-refund-notice')).toHaveTextContent('non sono rimborsabili');
    expect(screen.queryByRole('checkbox')).toBeNull();
    await waitFor(() => expect(document.querySelector('.lucide-credit-card')).toBeNull());
  });

  it('is offered by a server that supports it or does not say (older version)', async () => {
    state.savedPaymentMethod.mockResolvedValue(EMPTY);
    show();
    expect(await screen.findByTestId('save-card')).toBeInTheDocument();
  });
});
