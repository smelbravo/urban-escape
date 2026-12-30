export const GRID = 16;
export const ROAD = 130;
export const BLOCK = 220;
export const CELL = ROAD + BLOCK;
export const WORLD = GRID * CELL + ROAD;

const specialSites = [
  { row: 2, col: 2, kind: 'bank', name: 'BANCO DA CIDADE', reward: 15000, stars: 3, robberyTime: 5.5, height: 175 },
  { row: 9, col: 9, kind: 'museum', name: 'MUSEU NACIONAL', reward: 10000, stars: 2, robberyTime: 4.5, height: 120 },
  { row: 2, col: 9, kind: 'jewelry', name: 'JOALHARIA REAL', reward: 8000, stars: 2, robberyTime: 4, height: 110 }
];

export function createCityPlan() {
  const buildings = [];
  const stations = [];
  const targets = [];
  const occupied = new Set();
  const key = (row, col) => `${row}:${col}`;

  for (const site of specialSites) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) occupied.add(key(site.row + row, site.col + col));
    }
    const width = CELL + BLOCK - 30;
    const building = {
      ...site,
      x: ROAD + site.col * CELL + 15,
      z: ROAD + site.row * CELL + 15,
      width,
      depth: width
    };
    buildings.push(building);
    targets.push({ ...site, x: building.x + width / 2, z: building.z + width + 38, radius: 48, cooldown: 0 });
  }

  const policeLots = [[1, 6], [6, 1], [6, 12], [12, 6], [7, 7], [3, 14], [14, 2]];
  for (const [row, col] of policeLots) {
    if (occupied.has(key(row, col))) continue;
    occupied.add(key(row, col));
    const building = {
      row, col, kind: 'police', name: 'POLÍCIA',
      x: ROAD + col * CELL + 18, z: ROAD + row * CELL + 18,
      width: BLOCK - 36, depth: BLOCK - 36, height: 105
    };
    buildings.push(building);
    stations.push({ x: building.x + building.width / 2, z: building.z + building.depth + 35 });
  }

  const shops = [
    [1, 1, 'SUPERMERCADO'], [1, 12, 'ELECTRÓNICA'], [4, 5, 'FARMÁCIA'],
    [4, 8, 'RELOJOARIA'], [5, 2, 'MODA & LUXO'], [5, 11, 'CAFÉ CENTRAL'],
    [7, 4, 'PERFUMARIA'], [7, 10, 'SUPERMERCADO'], [8, 1, 'ELECTRÓNICA'],
    [8, 12, 'FARMÁCIA'], [10, 4, 'RELOJOARIA'], [11, 1, 'MODA & LUXO'],
    [11, 7, 'CAFÉ CENTRAL'], [12, 11, 'PERFUMARIA'],
    [1, 14, 'LIVRARIA'], [3, 4, 'OFICINA'], [4, 14, 'POSTO DE COMBUSTÍVEL'],
    [13, 2, 'FLORISTA'], [14, 7, 'CAFÉ DA PRAÇA'], [14, 13, 'SUPERMERCADO']
  ];
  for (const [row, col, name] of shops) {
    if (occupied.has(key(row, col))) continue;
    occupied.add(key(row, col));
    const building = {
      row, col, kind: 'shop', name,
      x: ROAD + col * CELL + 18, z: ROAD + row * CELL + 18,
      width: BLOCK - 36, depth: BLOCK - 36, height: 58
    };
    buildings.push(building);
    targets.push({ x: building.x + building.width / 2, z: building.z + building.depth + 32, name, kind: 'shop', reward: 2000, stars: 1, robberyTime: 3, radius: 38, cooldown: 0 });
  }

  const palettes = [
    { wall: 0xb86b52, side: 0x8c4d39, roof: 0x593226 },
    { wall: 0xd6cfc2, side: 0xb5ada0, roof: 0x7d766c },
    { wall: 0x3b5978, side: 0x263b52, roof: 0x1c2b3d },
    { wall: 0x7f8c8d, side: 0x616a6b, roof: 0x424949 }
  ];
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      if (occupied.has(key(row, col))) continue;
      const palette = palettes[(row * 3 + col) % palettes.length];
      buildings.push({
        row, col, kind: 'normal',
        x: ROAD + col * CELL + 18, z: ROAD + row * CELL + 18,
        width: BLOCK - 36, depth: BLOCK - 36,
        height: 130 + ((row * 41 + col * 29) % 200),
        ...palette,
        seed: row * 11 + col
      });
    }
  }
  return { buildings, stations, targets };
}
