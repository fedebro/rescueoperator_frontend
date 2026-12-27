import { expect, it } from 'vitest';
import { legalUrl } from './legal';

it('links the legal pages on the public site, in the language of the player', () => {
  expect(legalUrl('terms', 'de')).toMatch(/^https?:\/\/.+\/de\/legal\/terms$/);
});
