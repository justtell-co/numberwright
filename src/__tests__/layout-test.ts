import { layoutFor } from '../layout';

describe('layoutFor', () => {
  it('treats phones as phones in either orientation, with the normal board', () => {
    // Pixel 9: 412 × 924 dp.
    expect(layoutFor(412, 924)).toEqual({ isPhone: true, roomy: false });
    expect(layoutFor(924, 412)).toEqual({ isPhone: true, roomy: false });
  });

  it('lets tablets rotate, with the larger board only when the window is tall', () => {
    // Pixel Tablet: 1280 × 800 dp.
    expect(layoutFor(800, 1280)).toEqual({ isPhone: false, roomy: true });
    expect(layoutFor(1280, 800)).toEqual({ isPhone: false, roomy: false });
  });

  it('uses the 600dp smallest-width line for phones', () => {
    expect(layoutFor(599, 900).isPhone).toBe(true);
    expect(layoutFor(600, 900).isPhone).toBe(false);
  });
});
