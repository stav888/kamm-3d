// KAMM is a concept brand. Every spec here is illustrative.

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const SNOWS = [
  { id: 'powder', label: 'Powder', line: 'A storm is in. Deep, soft, quiet.' },
  { id: 'groomed', label: 'Groomed', line: 'Bluebird. Corduroy on every run.' },
  { id: 'ice', label: 'Ice', line: 'Hard and fast. Cold morning, early lift.' }
];

export const SKIS = {
  ridge: {
    id: 'ridge', no: '01', name: 'Ridge 98', terrain: 'All-mountain',
    waist: 98, tip: 134, tail: 120, lengths: [172, 180, 188],
    profile: 'Rocker, camber, rocker', rocker: { tip: 0.17, tail: 0.1, rise: 0.15 }, camber: 0.03,
    fit: { powder: 2, groomed: 3, ice: 2 },
    color: '#2E6A52', color2: '#173A2C', stripe: '#EDE6D6', tipColor: '#EDE6D6', ink: '#F4EFE4',
    photo: BASE + '/assets/ski-ridge-gpt.webp',
    blurb: 'One ski for the whole mountain. Floats when it snows, holds when it does not.'
  },
  firn: {
    id: 'firn', no: '02', name: 'Firn 84', terrain: 'Groomed piste',
    waist: 84, tip: 124, tail: 110, lengths: [164, 171, 178],
    profile: 'Full camber, titanal', rocker: { tip: 0.1, tail: 0.06, rise: 0.1 }, camber: 0.05,
    fit: { powder: 1, groomed: 3, ice: 2 },
    color: '#2A3036', color2: '#14181C', stripe: '#C9D1D8', tipColor: '#AEB7BF', ink: '#E9EDF0',
    photo: BASE + '/assets/ski-firn-gpt.webp',
    blurb: 'Built for clean edges on corduroy. Quiet at speed, precise in the turn.'
  },
  drift: {
    id: 'drift', no: '03', name: 'Drift 112', terrain: 'Powder, off-piste',
    waist: 112, tip: 142, tail: 128, lengths: [178, 186, 192],
    profile: 'Long tip and tail rocker', rocker: { tip: 0.26, tail: 0.18, rise: 0.24 }, camber: 0.015,
    fit: { powder: 3, groomed: 1, ice: 1 },
    color: '#E8EEF2', color2: '#B9CCDA', stripe: '#7FB8DE', tipColor: '#7FB8DE', ink: '#203242',
    photo: BASE + '/assets/ski-drift-gpt.webp',
    blurb: 'Wide and rockered. Rides up in deep snow instead of diving.'
  },
  spur: {
    id: 'spur', no: '04', name: 'Spur 76', terrain: 'Hardpack, ice',
    waist: 76, tip: 120, tail: 106, lengths: [158, 165, 172],
    profile: 'Camber, two titanal sheets', rocker: { tip: 0.08, tail: 0.04, rise: 0.08 }, camber: 0.06,
    fit: { powder: 1, groomed: 2, ice: 3 },
    color: '#E2541E', color2: '#9C3410', stripe: '#1D2228', tipColor: '#1D2228', ink: '#FFF4EC',
    photo: BASE + '/assets/ski-spur-gpt.webp',
    blurb: 'Narrow, stiff, sharp. Grips where the snow turns to glass.'
  }
};

export const ORDER = ['ridge', 'firn', 'drift', 'spur'];
export const BEST = { powder: 'drift', groomed: 'firn', ice: 'spur' };

// Top to bottom. `for` marks the layers that matter most on each snow.
export const LAYERS = [
  { id: 'top', name: 'Topsheet', text: 'Matte nylon. Shrugs off edge cuts and holds the graphic.', for: ['groomed'] },
  { id: 'ti', name: 'Titanal', text: 'An aluminium alloy sheet. Damps chatter at speed.', for: ['groomed', 'ice'] },
  { id: 'triax', name: 'Triax glass', text: 'Three-way weave. Torsional stiffness, edge to edge.', for: [] },
  { id: 'core', name: 'Wood core', text: 'Poplar and ash strips with tough sidewalls. Light and lively.', for: ['powder'] },
  { id: 'biax', name: 'Biax glass', text: 'Holds the camber shape, turn after turn.', for: [] },
  { id: 'edge', name: 'Steel edges', text: 'Hardened steel, wrapped around the whole ski.', for: ['ice'] },
  { id: 'base', name: 'Sintered base', text: 'Holds wax and glides on cold snow.', for: ['powder'] }
];

export const FOCUS = {
  powder: 'On powder, the wood core gives float and the sintered base keeps it gliding.',
  groomed: 'On groomed snow, the titanal and topsheet hold a clean, quiet carve.',
  ice: 'On ice, titanal damps the chatter and the steel edges do the gripping.'
};

export const LENGTH_SHIFT = { powder: 5, groomed: 0, ice: -5 };

export function nearest(list, v) {
  return list.reduce((a, b) => (Math.abs(b - v) <= Math.abs(a - v) ? b : a));
}

export function sizeFor(height, skill, snow, skiId) {
  const shift = LENGTH_SHIFT[snow] + (skill - 1) * 4;
  const lo = height - 15 + shift;
  const hi = height + shift;
  const ski = SKIS[skiId];
  const pick = nearest(ski.lengths, (lo + hi) / 2);
  const inRange = pick >= lo - 3 && pick <= hi + 3;
  return { lo, hi, pick, inRange };
}
