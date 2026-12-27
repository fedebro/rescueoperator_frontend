import { env } from '@/lib/env';

/** Legal documents live on the public site (`/{locale}/legal/{doc}`), not in the game client. */
export const legalUrl = (doc: 'terms' | 'privacy' | 'community', locale: string): string =>
  `${env.landingUrl.replace(/\/+$/, '')}/${locale}/legal/${doc}`;
