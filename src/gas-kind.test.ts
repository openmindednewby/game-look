import { GAS_LOOKS, GasKind, gasLook } from './gas-kind';

describe('GasKind', () => {
  it('with every kind, keeps its frozen string value', () => {
    const values = Object.values(GasKind);

    const joined = values.join(',');

    expect(joined).toBe('pollen,mist,cloud,glassDust,static,smoke,shadow');
  });
});

describe('gasLook', () => {
  it('with a known gas name, returns that gas look', () => {
    const name = 'glassDust';

    const look = gasLook(name);

    expect(look).toBe(GAS_LOOKS[GasKind.GlassDust]);
  });

  it('with an unknown name, returns mist', () => {
    const name = 'lava';

    const look = gasLook(name);

    expect(look).toBe(GAS_LOOKS[GasKind.Mist]);
  });

  it('with a number instead of a name, returns mist', () => {
    const name = 3;

    const look = gasLook(name);

    expect(look).toBe(GAS_LOOKS[GasKind.Mist]);
  });
});
