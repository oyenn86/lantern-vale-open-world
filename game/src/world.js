// Lantern Vale — world data: landmarks, roads, river, quests, people, scatter.
export const WORLD = { w: 4800, h: 3600 };

export const LANDMARKS = [
  { id: 'village', name: 'Emberlight Village', x: 1200, y: 2100, icon: '⌂', color: '#ffb454' },
  { id: 'tower', name: 'The Lantern Tower', x: 2350, y: 900, icon: '♜', color: '#ffe28a' },
  { id: 'bridge', name: 'Mistfall Bridge', x: 3050, y: 1750, icon: '⌒', color: '#9fd8ff' },
  { id: 'market', name: 'Willow Market', x: 1750, y: 2750, icon: '⚖', color: '#b7e39a' },
  { id: 'ruins', name: 'Sunspire Ruins', x: 3900, y: 800, icon: '☀', color: '#ffd166' },
  { id: 'cave', name: 'Crystal Cave', x: 800, y: 700, icon: '◆', color: '#c3a6ff' },
  { id: 'harbor', name: 'Harbor of Reeds', x: 3350, y: 2950, icon: '⚓', color: '#7fe0d4' },
  { id: 'windmill', name: 'Windmill Hill', x: 4200, y: 2300, icon: '✿', color: '#ffb3c7' },
];
export const landmark = id => LANDMARKS.find(l => l.id === id);

// The river Sera winds from the northern falls to the southern lake.
export const RIVER = [
  [2980, -80], [2920, 420], [3120, 900], [2980, 1350], [3050, 1750],
  [3220, 2150], [3120, 2550], [3350, 2950], [3300, 3400], [3380, 3680],
];
export const LAKE = { x: 3350, y: 3120, rx: 620, ry: 330 };

// Roads: polylines joining the landmarks, the route a traveller follows.
export const ROADS = [
  [[1200, 2100], [1750, 2750], [2600, 2900], [3350, 2950]],           // village-market-harbor
  [[1200, 2100], [1700, 1600], [2350, 900], [3150, 850], [3900, 800]], // village-tower-ruins
  [[1200, 2100], [900, 1400], [800, 700]],                              // village-cave
  [[2350, 900], [2700, 1350], [3050, 1750], [3600, 2050], [4200, 2300]],// tower-bridge-windmill
  [[3350, 2950], [3900, 2650], [4200, 2300]],                           // harbor-windmill
  [[1750, 2750], [2100, 2200], [2350, 900]],                            // market-tower shortcut
];

export const HOUSES = [];
{
  const spots = [
    [1050, 1950], [1350, 1980], [1080, 2280], [1400, 2300], [1220, 1850],
    [1620, 2620], [1900, 2650], [1650, 2900], [1920, 2880],
    [3200, 2780], [3520, 2820], [4050, 2150], [4350, 2450],
  ];
  const roofs = ['#b5523c', '#8a5a44', '#c46a3d', '#7d6a9e', '#a8483f'];
  spots.forEach(([x, y], i) => HOUSES.push({ x, y, w: 130 + (i % 3) * 26, h: 96, roof: roofs[i % roofs.length], seed: i * 7 + 3 }));
}

export const QUESTS = [
  { title: 'A Lantern Gone Dark', giver: 'Mira the Lamplighter',
    text: 'Find Mira in Emberlight Village', target: { x: 1260, y: 2030 },
    dialog: ['Mira: "You came! The great Lantern Tower went dark last night."',
             'Mira: "Its heart was five glowshards. The wind scattered them across the vale."',
             'Mira: "Gather them, traveller — follow the golden marker, and mind the wisps."'] },
  { title: 'Five Glowshards', giver: 'Mira the Lamplighter',
    text: 'Collect glowshards', collect: 'shard', need: 5,
    dialog: ['The last shard hums warm in your pack. The tower is waiting.'] },
  { title: 'Relight the Tower', giver: 'Old Fenwick',
    text: 'Carry the shards to the Lantern Tower', target: { x: 2350, y: 980 },
    dialog: ['Old Fenwick: "Five shards, bright as sunrise. Set them in the crown, quick!"',
             'The Lantern Tower flares awake. Light spills over the whole vale.'] },
  { title: 'Buoys on the Sera', giver: 'Pell the Ferryman',
    text: 'Take the rowboat at Mistfall Bridge and touch 3 river buoys', collect: 'buoy', need: 3,
    dialog: ['Pell: "Fine rowing! The channel is marked again, thanks to you."'] },
  { title: 'Three Braziers', giver: 'Sister Wren',
    text: 'Light the braziers at the Ruins, the Cave and the Harbor', collect: 'brazier', need: 3,
    dialog: ['Sister Wren: "Three flames, three corners of the vale. One last thing…"'] },
  { title: 'The Festival of First Light', giver: 'Everyone',
    text: 'Climb Windmill Hill for the festival', target: { x: 4200, y: 2220 },
    dialog: ['The whole vale gathers under the turning sails.',
             'Lanterns rise like slow stars. Lantern Vale glows again — because of you.'] },
];

export const NPCS = [
  { name: 'Mira', role: 'Lamplighter', x: 1260, y: 2030, home: [1200, 2100], color: '#e86a92', quest: 0,
    lines: ['Mira: "Every dusk I walk the village lighting lamps. Tonight, maybe the Tower too."'] },
  { name: 'Old Fenwick', role: 'Tower Keeper', x: 2400, y: 990, home: [2350, 900], color: '#8a6d3b', quest: 2,
    lines: ['Fenwick: "Forty years I kept that light. Forty years, and one dark night."'] },
  { name: 'Pell', role: 'Ferryman', x: 2960, y: 1820, home: [3050, 1750], color: '#3d8b8b', quest: 3,
    lines: ['Pell: "My rowboat is yours, friend. Press E at the dock. She only floats on water, mind."'] },
  { name: 'Sister Wren', role: 'Shrine Keeper', x: 1820, y: 2680, home: [1750, 2750], color: '#7d6a9e', quest: 4,
    lines: ['Wren: "The braziers remember old festivals. Light them and the vale remembers too."'] },
  { name: 'Tomas', role: 'Baker', x: 1130, y: 2180, home: [1200, 2100], color: '#c46a3d',
    lines: ['Tomas: "Honey buns! Two coppers. Well — for the hero of the vale, free."'] },
  { name: 'Ivy', role: 'Herbalist', x: 880, y: 760, home: [800, 700], color: '#5a9e4b',
    lines: ['Ivy: "Glowshards grow near old stones. And wisps hate a swung lantern — click to swing!"'] },
  { name: 'Captain Rook', role: 'Harbor Master', x: 3420, y: 2880, home: [3350, 2950], color: '#3b5a8a',
    lines: ['Rook: "Reeds, mist and quiet water. Best harbor on the Sera, this."'] },
  { name: 'June', role: 'Miller', x: 4140, y: 2380, home: [4200, 2300], color: '#d4a017',
    lines: ['June: "When the festival comes, we hang lanterns from the sails. You will see."'] },
];

export const SHARDS = [
  { x: 830, y: 820 }, { x: 2050, y: 1250 }, { x: 3880, y: 920 },
  { x: 1500, y: 3050 }, { x: 4300, y: 2050 },
];
export const BUOYS = [{ x: 3050, y: 1450 }, { x: 3200, y: 2280 }, { x: 3300, y: 3050 }];
export const BRAZIERS = [
  { x: 3900, y: 700, name: 'Sunspire brazier' },
  { x: 720, y: 620, name: 'Crystal Cave brazier' },
  { x: 3580, y: 2760, name: 'Harbor brazier' },
];
export const COINS = [];
export const BOAT_START = { x: 3100, y: 1950 };

// Deterministic scatter so every visit sees the same vale.
export function hash2(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
export const TREES = [], ROCKS = [], FLOWERS = [], LAMPS = [];
{
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const nearRoadOrRiver = (x, y) => distToRoads(x, y) < 90 || distToRiver(x, y) < 130 ||
    LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < 260);
  for (let i = 0; i < 900; i++) {
    const x = 80 + rnd() * (WORLD.w - 160), y = 80 + rnd() * (WORLD.h - 160);
    if (!nearRoadOrRiver(x, y)) TREES.push({ x, y, s: 0.75 + rnd() * 0.9, hue: rnd() });
  }
  for (let i = 0; i < 260; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    // Boulders belong in the wilds, never scattered across roads, the
    // village square, or a landmark's doorstep where they read as debris.
    if (!nearRoadOrRiver(x, y)) ROCKS.push({ x, y, s: 0.45 + rnd() * 0.75, r: rnd() * 6.28 });
  }
  for (let i = 0; i < 700; i++) FLOWERS.push({ x: rnd() * WORLD.w, y: rnd() * WORLD.h, c: ['#ffd166', '#ff8fab', '#c3a6ff', '#ffffff'][i % 4] });
  for (let i = 0; i < 46; i++) COINS.push({ x: 200 + rnd() * (WORLD.w - 400), y: 200 + rnd() * (WORLD.h - 400), taken: false });
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    for (let d = 160; d < len; d += 330) LAMPS.push({ x: ax + (bx - ax) * d / len + 34, y: ay + (by - ay) * d / len + 20 });
  }
}

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
export function distToRiver(x, y) {
  let d = Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry) < 1 ? 0 : 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) d = Math.min(d, distToSeg(x, y, ...RIVER[i], ...RIVER[i + 1]));
  return d;
}
export function distToRoads(x, y) {
  let d = 1e9;
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++)
    d = Math.min(d, distToSeg(x, y, ...road[i], ...road[i + 1]));
  return d;
}
export const isWater = (x, y) => distToRiver(x, y) < 78;
export const isBridge = (x, y) => Math.abs(y - 1750) < 46 && x > 2880 && x < 3220;
