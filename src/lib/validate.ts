import { validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import bs58 from 'bs58';

export type SecretKind = 'seed' | 'privateKey' | 'invalid';

export interface ValidatedSecret {
  kind: SecretKind;
  normalized: string;
}

export function validateInput(input: string): ValidatedSecret {
  const normalized = input.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalized) {
    return { kind: 'invalid', normalized: '' };
  }

  const words = normalized.split(' ');
  if (
    (words.length === 12 || words.length === 24) &&
    validateMnemonic(normalized, wordlist)
  ) {
    return { kind: 'seed', normalized };
  }

  const key = input.trim();
  const hexMatch = /^(0x)?([0-9a-fA-F]{64})$/.exec(key);
  if (hexMatch) {
    return { kind: 'privateKey', normalized: `0x${hexMatch[2].toLowerCase()}` };
  }
  try {
    const bytes = bs58.decode(key);
    if (bytes.length === 64 || bytes.length === 32) {
      return { kind: 'privateKey', normalized: key };
    }
  } catch {
    // not base58 — fall through to invalid
  }

  return { kind: 'invalid', normalized: '' };
}
