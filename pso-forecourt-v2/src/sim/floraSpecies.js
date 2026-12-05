// FLORA SPECIES — pure data (no THREE, no DOM). Shared by the geometry
// generator (src/sim/floraGen.js), the placement plan
// (src/world/flora/placement.js), the planting-rule checks
// (src/sim/floraRules.js) and the renderer (src/world/flora/).
//
// Dimensions are metres. H = nominal height, R = nominal crown radius (the
// generator guarantees no foliage or branch reaches past R; placement uses R*scale
// as the crown radius in every §3.4 rule check).

/** Foliage atlas: COLS x ROWS square tiles, drawn procedurally at boot. */
export const ATLAS = { COLS: 4, ROWS: 7 };
export const TILE = {
  neem: 0, gulLeaf: 1, gulFlower: 2, peepal: 3,
  maple: 4, cherry: 5, kachnar: 6, semal: 7,
  whiteFl: 8, smallLeaf: 9, palm: 10, bamboo: 11,
  bougain: 12, marigold: 13, rose: 14, jasmine: 15,
  barkGrey: 16, barkBrown: 17, banyan: 18, wildflower: 19,
  petalRed: 20, petalPink: 21, hedge: 22, croton: 23,
  amaltasLeaf: 24, amaltasFl: 25, petalYellow: 26,
};
/** UV rectangle of a tile (GL convention: v=0 at the bottom of the image). */
export function tileRect(t) {
  const col = t % ATLAS.COLS, row = Math.floor(t / ATLAS.COLS);
  const du = 1 / ATLAS.COLS, dv = 1 / ATLAS.ROWS, pad = 0.02;
  return { u0: col * du + du * pad, v0: 1 - (row + 1) * dv + dv * pad, du: du * (1 - 2 * pad), dv: dv * (1 - 2 * pad) };
}

/**
 * Species table. kind: broadleaf | palm | bamboo | shrub | hedge | drape.
 * shed: drops petals, pods or fleshy fruit (kept off forecourt-upwind ground, §3.4).
 * Broadleaf crowns are grown inside an ellipsoid envelope centred at (0, cy, 0)
 * with radii (R, ry, R); limbs grow toward the envelope, so each species gets
 * its silhouette from the envelope plus its limb angles and tropisms.
 */
export const SPECIES = {
  gulmohar: {
    name: 'Gulmohar', latin: 'Delonix regia', kind: 'broadleaf', variants: 3, shed: true, flowering: true,
    H: 10.5, R: 6.0, cy: 7.3, ry: 3.4, trunkH: 3.1, trunkR: 0.32, leader: false, lean: 0.06,
    limbs: 5, limbAngle: [50, 70], n2: 6, n3: 5, len: [0.9, 0.62, 0.5], trop: [0.25, 0.08, -0.06], gnarl: 0.22,
    bark: 'gulmohar', buttress: 0.55, flare: 0.5,
    leaf: TILE.gulLeaf, flower: TILE.gulFlower, flowerRatio: 0.55, card: 1.35, cards: 3, spacing: 0.6,
    tint: [1.0, 1.0, 0.95], petals: TILE.petalRed,
    note: 'Flame-red umbrella crown, buttressed trunk, feathery bipinnate leaves. Frontage avenue signature.',
  },
  neem: {
    name: 'Neem', latin: 'Azadirachta indica', kind: 'broadleaf', variants: 3, shed: false, flowering: false,
    H: 13, R: 5.6, cy: 8.6, ry: 4.6, trunkH: 2.9, trunkR: 0.36, leader: true, leaderK: 0.72, lean: 0.05,
    limbs: 7, limbAngle: [32, 58], n2: 6, n3: 5, len: [0.82, 0.6, 0.5], trop: [0.3, 0.15, 0.05], gnarl: 0.25,
    bark: 'neem', buttress: 0.25, flare: 0.45,
    leaf: TILE.neem, flower: TILE.whiteFl, flowerRatio: 0.05, card: 1.25, cards: 3, spacing: 0.45,
    tint: [0.92, 1.0, 0.9],
    note: 'Dense rounded evergreen crown, fissured grey bark; dappled shade over parking and the café terrace. Low litter (no petals or pods).',
  },
  cherry: {
    name: 'Cherry blossom', latin: 'Prunus serrulata', kind: 'broadleaf', variants: 2, shed: true, flowering: true,
    H: 8, R: 4.3, cy: 5.5, ry: 2.6, trunkH: 1.7, trunkR: 0.21, leader: false, lean: 0.08,
    limbs: 5, limbAngle: [26, 46], n2: 6, n3: 5, len: [0.88, 0.62, 0.5], trop: [0.35, 0.05, -0.05], gnarl: 0.28,
    bark: 'cherry', buttress: 0.15, flare: 0.35,
    leaf: TILE.smallLeaf, flower: TILE.cherry, flowerRatio: 0.82, card: 1.0, cards: 3, spacing: 0.42,
    tint: [1.0, 0.98, 0.98], petals: TILE.petalPink, lanterns: true,
    note: 'Featured ornamental in the park only (not a Hyderabad street tree). Vase crown, pink-white five-petal clusters.',
  },
  maple: {
    name: 'Crimson Japanese maple', latin: 'Acer palmatum', kind: 'broadleaf', variants: 2, shed: false, flowering: false,
    H: 7, R: 3.8, cy: 4.5, ry: 2.5, trunkH: 1.4, trunkR: 0.17, leader: false, lean: 0.1,
    limbs: 5, limbAngle: [36, 62], n2: 6, n3: 4, len: [0.85, 0.62, 0.52], trop: [0.2, 0.0, -0.05], gnarl: 0.3,
    bark: 'maple', buttress: 0.1, flare: 0.3,
    leaf: TILE.maple, flower: TILE.maple, flowerRatio: 0, card: 0.95, cards: 3, spacing: 0.42,
    tint: [1.0, 1.0, 1.0],
    note: 'Layered crown of palmate crimson leaves that glow when back-lit. Park only.',
  },
  semal: {
    name: 'Red silk-cotton (semal)', latin: 'Bombax ceiba', kind: 'broadleaf', variants: 1, shed: true, flowering: true,
    H: 16, R: 5.4, cy: 11.4, ry: 4.8, trunkH: 5.5, trunkR: 0.42, leader: true, leaderK: 0.95, lean: 0.02, whorls: true,
    limbs: 12, limbAngle: [68, 84], n2: 3, n3: 3, len: [0.9, 0.55, 0.45], trop: [0.12, 0.2, 0.25], gnarl: 0.12,
    bark: 'semal', buttress: 0.9, flare: 0.6,
    leaf: TILE.smallLeaf, flower: TILE.semal, flowerRatio: 0.85, card: 0.85, cards: 1, spacing: 0.75,
    tint: [1.0, 1.0, 1.0],
    note: 'Native. Tiered whorls of near-horizontal branches, bare in bloom with large red cup flowers.',
  },
  kachnar: {
    name: 'Kachnar', latin: 'Bauhinia variegata', kind: 'broadleaf', variants: 2, shed: true, flowering: true,
    H: 7, R: 3.6, cy: 4.7, ry: 2.3, trunkH: 1.7, trunkR: 0.17, leader: false, lean: 0.1,
    limbs: 4, limbAngle: [30, 55], n2: 6, n3: 4, len: [0.86, 0.62, 0.5], trop: [0.3, 0.1, 0.0], gnarl: 0.3,
    bark: 'generic', buttress: 0.1, flare: 0.3,
    leaf: TILE.kachnar, flower: TILE.kachnar, flowerRatio: 0.6, card: 1.0, cards: 3, spacing: 0.45,
    tint: [1.0, 1.0, 1.0],
    note: 'Pink-purple orchid-like flowers over bilobed leaves.',
  },
  amaltas: {
    name: 'Amaltas (golden shower)', latin: 'Cassia fistula', kind: 'broadleaf', variants: 2, shed: true, flowering: true,
    H: 9, R: 4.4, cy: 6.0, ry: 2.8, trunkH: 2.2, trunkR: 0.22, leader: false, lean: 0.08,
    limbs: 5, limbAngle: [34, 58], n2: 6, n3: 4, len: [0.86, 0.62, 0.5], trop: [0.25, 0.02, -0.22], gnarl: 0.26,
    bark: 'generic', buttress: 0.15, flare: 0.35,
    leaf: TILE.amaltasLeaf, flower: TILE.amaltasFl, flowerRatio: 0.5, card: 1.15, cards: 3, spacing: 0.48,
    tint: [1.0, 1.0, 0.95], petals: TILE.petalYellow,
    note: 'Native to the subcontinent; May-June curtains of hanging yellow flower chains over large pinnate leaves. Garden and parking shade.',
  },
  millingtonia: {
    name: 'Indian cork tree', latin: 'Millingtonia hortensis', kind: 'broadleaf', variants: 1, shed: true, flowering: true,
    H: 14, R: 3.6, cy: 9.6, ry: 4.4, trunkH: 4, trunkR: 0.28, leader: true, leaderK: 0.92, lean: 0.03,
    limbs: 9, limbAngle: [18, 38], n2: 4, n3: 4, len: [0.8, 0.6, 0.5], trop: [0.35, 0.1, -0.15], gnarl: 0.2,
    bark: 'generic', buttress: 0.2, flare: 0.35,
    leaf: TILE.neem, flower: TILE.whiteFl, flowerRatio: 0.38, card: 1.05, cards: 2, spacing: 0.5,
    tint: [1.05, 1.08, 0.98],
    note: 'The white flowering tree: slender column with fragrant white tubular flowers.',
  },
  peepal: {
    name: 'Peepal', latin: 'Ficus religiosa', kind: 'broadleaf', variants: 2, shed: true, flowering: false,
    H: 14, R: 6.4, cy: 8.8, ry: 5.0, trunkH: 2.7, trunkR: 0.5, leader: true, leaderK: 0.7, lean: 0.06,
    limbs: 7, limbAngle: [34, 62], n2: 6, n3: 5, len: [0.85, 0.6, 0.5], trop: [0.22, 0.05, -0.08], gnarl: 0.3,
    bark: 'peepal', buttress: 0.6, flare: 0.55,
    leaf: TILE.peepal, flower: TILE.peepal, flowerRatio: 0, card: 1.3, cards: 3, spacing: 0.5,
    tint: [0.95, 1.0, 0.92],
    note: 'Broad crown of trembling heart-shaped leaves with drip tips.',
  },
  banyan: {
    name: 'Banyan', latin: 'Ficus benghalensis', kind: 'broadleaf', variants: 1, shed: true, flowering: false,
    H: 13, R: 11.5, cy: 8.4, ry: 4.6, trunkH: 3.2, trunkR: 0.95, leader: false, lean: 0.0,
    limbs: 9, limbAngle: [62, 80], n2: 7, n3: 5, len: [0.92, 0.58, 0.48], trop: [0.05, 0.08, -0.05], gnarl: 0.2,
    bark: 'peepal', buttress: 1.0, flare: 0.8, aerialRoots: 64, propRoots: 12,
    leaf: TILE.banyan, flower: TILE.banyan, flowerRatio: 0, card: 1.5, cards: 3, spacing: 0.52,
    tint: [0.92, 0.98, 0.9],
    note: 'The park landmark: one great spreading tree with curtains of aerial roots and pillar roots.',
  },
  ber: {
    name: 'Ber', latin: 'Ziziphus mauritiana', kind: 'broadleaf', variants: 1, shed: true, flowering: false,
    H: 6, R: 3.2, cy: 3.9, ry: 2.2, trunkH: 1.3, trunkR: 0.16, leader: false, lean: 0.12,
    limbs: 5, limbAngle: [40, 66], n2: 5, n3: 4, len: [0.86, 0.6, 0.5], trop: [0.15, -0.1, -0.25], gnarl: 0.35,
    bark: 'generic', buttress: 0.1, flare: 0.3,
    leaf: TILE.smallLeaf, flower: TILE.smallLeaf, flowerRatio: 0, card: 0.9, cards: 3, spacing: 0.4,
    tint: [0.85, 0.95, 0.75],
    note: 'Small drooping native fruit tree with small oval leaves.',
  },
  conocarpus: {
    name: 'Conocarpus', latin: 'Conocarpus erectus', kind: 'broadleaf', variants: 2, shed: false, flowering: false,
    H: 7.5, R: 1.6, cy: 4.3, ry: 3.6, trunkH: 0.8, trunkR: 0.12, leader: true, leaderK: 0.95, lean: 0.02,
    limbs: 14, limbAngle: [12, 30], n2: 3, n3: 2, len: [0.8, 0.6, 0.5], trop: [0.5, 0.3, 0.2], gnarl: 0.15,
    bark: 'generic', buttress: 0, flare: 0.2,
    leaf: TILE.smallLeaf, flower: TILE.smallLeaf, flowerRatio: 0, card: 0.8, cards: 3, spacing: 0.32,
    tint: [0.78, 0.92, 0.72],
    note: 'Columnar boundary screen planted in a dense line (a living hedge).',
  },
  datePalm: {
    name: 'Date palm', latin: 'Phoenix dactylifera', kind: 'palm', variants: 2, shed: false, flowering: false,
    H: 9, R: 3.7, trunkR: 0.27, fronds: 26, frondLen: [2.7, 3.6], lean: 0.08,
    bark: 'palm', leaf: TILE.palm, tint: [0.9, 0.97, 0.88],
    note: 'Flanks the gates and building entrances; pruned, no fruit clusters left on (no litter).',
  },
  bamboo: {
    name: 'Bamboo', latin: 'Bambusa vulgaris', kind: 'bamboo', variants: 1, shed: false, flowering: false,
    H: 7.5, R: 1.7, culms: 16, culmR: 0.04, card: 0.6, cards: 2,
    bark: 'bamboo', leaf: TILE.bamboo, tint: [0.95, 1.0, 0.9],
    note: 'Planter clumps behind the building end walls, echoing the LED bamboo motif of the façade.',
  },
  // ---- low planting (static instancing, faded out beyond ~70 m)
  marigold: { name: 'Marigold', latin: 'Tagetes erecta', kind: 'shrub', H: 0.55, R: 0.28, leaf: TILE.smallLeaf, flower: TILE.marigold, flowerRatio: 0.55, card: 0.26, n: 22, bark: 'generic', tint: [0.8, 0.95, 0.7] },
  rose: { name: 'Rose', latin: 'Rosa', kind: 'shrub', H: 0.9, R: 0.42, leaf: TILE.rose, flower: TILE.rose, flowerRatio: 0.4, card: 0.36, n: 26, bark: 'generic', tint: [1, 1, 1] },
  jasmine: { name: 'Jasmine (motia)', latin: 'Jasminum sambac', kind: 'shrub', H: 1.0, R: 0.5, leaf: TILE.jasmine, flower: TILE.jasmine, flowerRatio: 0.35, card: 0.4, n: 30, bark: 'generic', tint: [1, 1, 1] },
  croton: { name: 'Croton', latin: 'Codiaeum variegatum', kind: 'shrub', H: 0.85, R: 0.42, leaf: TILE.croton, flower: TILE.croton, flowerRatio: 0, card: 0.4, n: 24, bark: 'generic', tint: [1, 1, 1] },
  hedge: { name: 'Clipped duranta hedge', latin: 'Duranta erecta', kind: 'hedge', H: 0.7, R: 0.35, len: 3, leaf: TILE.smallLeaf, core: TILE.hedge, bark: 'generic', tint: [0.95, 1.05, 0.75] },
  bougainvillea: { name: 'Bougainvillea', latin: 'Bougainvillea glabra', kind: 'drape', H: 2.9, R: 0.45, len: 3.2, leaf: TILE.smallLeaf, flower: TILE.bougain, flowerRatio: 0.72, card: 0.55, bark: 'generic', tint: [1, 1, 1] },
};

export const TREE_SPECIES = Object.keys(SPECIES).filter((k) => ['broadleaf', 'palm', 'bamboo'].includes(SPECIES[k].kind));

/** Trunk radius at breast height (for colliders), scaled. */
export function trunkRadius(species, scale = 1) {
  const s = SPECIES[species];
  if (s.kind === 'bamboo') return 0.75 * scale;
  return (s.trunkR || 0.15) * scale * 1.1;
}
