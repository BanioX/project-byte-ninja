import { describe, expect, it } from 'vitest';
import { BUFFER_TIME, InputBuffer, emptyIntent } from '../../src/core/intent';

describe('Eingabepuffer', () => {
  it('hält eine Eingabe für BUFFER_TIME', () => {
    const b = new InputBuffer();
    b.push('attack', 1);
    expect(b.has('attack', 1 + BUFFER_TIME * 0.9)).toBe(true);
    expect(b.has('attack', 1 + BUFFER_TIME + 0.01)).toBe(false);
  });
  it('take verbraucht die Eingabe', () => {
    const b = new InputBuffer();
    b.push('dash', 0);
    expect(b.take('dash', 0.05)).toBe(true);
    expect(b.take('dash', 0.06)).toBe(false);
  });
  it('feed übernimmt nur Flanken', () => {
    const b = new InputBuffer();
    b.feed({ ...emptyIntent(), attack: true }, 0);
    expect(b.has('attack', 0)).toBe(false);
    b.feed({ ...emptyIntent(), attackP: true, swap: true }, 0);
    expect(b.has('attack', 0)).toBe(true);
    expect(b.has('swap', 0)).toBe(true);
    b.clear();
    expect(b.has('swap', 0)).toBe(false);
  });
});
