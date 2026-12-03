import { describe, expect, it } from 'vitest';
import type { Hotel } from '../src/domain/hotel';
import { OfferSelector } from '../src/domain/offerSelector';

const offer = (
  name: string,
  price: number,
  supplier: string,
  commissionPct = 10,
): Hotel => ({
  name,
  price,
  supplier,
  commissionPct,
});

describe('OfferSelector', () => {
  const selector = new OfferSelector();

  it('chooses the cheaper offer for overlapping hotel names', () => {
    expect(
      selector.select(
        [offer('Holtin', 700, 'Supplier A')],
        [offer('Holtin', 500, 'Supplier B')],
      ),
    ).toEqual([offer('Holtin', 500, 'Supplier B')]);
  });

  it('keeps one-sided offers from both suppliers', () => {
    expect(
      selector.select(
        [offer('A only', 300, 'Supplier A')],
        [offer('B only', 400, 'Supplier B')],
      ),
    ).toEqual([
      offer('A only', 300, 'Supplier A'),
      offer('B only', 400, 'Supplier B'),
    ]);
  });

  it('chooses Supplier A when prices tie', () => {
    expect(
      selector.select(
        [offer('Radison', 500, 'Supplier A', 16)],
        [offer('Radison', 500, 'Supplier B', 8)],
      ),
    ).toEqual([offer('Radison', 500, 'Supplier A', 16)]);
  });

  it('returns an empty list for empty inputs', () => {
    expect(selector.select([], [])).toEqual([]);
  });

  it('deduplicates case-insensitive trimmed names', () => {
    expect(
      selector.select(
        [offer('  Taj Palace ', 700, 'Supplier A')],
        [offer('taj palace', 650, 'Supplier B')],
      ),
    ).toEqual([offer('taj palace', 650, 'Supplier B')]);
  });
});
