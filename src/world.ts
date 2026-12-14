export const SIDE = 8
export const TILE_COUNT = SIDE * SIDE
export const BLOCK_BYTES = 16
export const WORLD_BYTES = TILE_COUNT * BLOCK_BYTES
export const DEFAULT_CAPACITY = 160

export enum Ground { Water, Meadow, Sand, Autumn, Spring }
export enum Item { Empty, Tree, Cottage, Fence, Flowers, Path, Pine, Garden, Tent, Bridge, Rock, Dock, Ruin, Beacon }
export type Tile = Readonly<{ id: number; ground: Ground; item: Item; variant: number }>
export type Tool = 'select' | 'tree' | 'cottage' | 'fence' | 'flowers' | 'path' | 'erase'

const plan = [
  '~~ptt~~~',
  '~ttp.~pr',
  'tch..~bt',
  't..f.=.n',
  '.gg::~.f',
  '.gg..~.b',
  '~.fb.~.d',
  '~~.p~~~~',
]
const symbols: Record<string, Item> = {
  t: Item.Tree, p: Item.Pine, h: Item.Cottage, c: Item.Tree, f: Item.Flowers,
  g: Item.Garden, ':': Item.Path, n: Item.Tent, '=': Item.Bridge, b: Item.Rock,
  d: Item.Dock, r: Item.Ruin,
}
export function peacefulIsland(): Tile[] {
  return plan.flatMap((row, y) => Array.from(row, (symbol, x) => ({
    id: y * SIDE + x,
    ground: symbol === '~' || symbol === '=' ? Ground.Water : Ground.Meadow,
    item: symbols[symbol] ?? Item.Empty,
    variant: symbol === 'c' ? 1 : 0,
  })))
}

const tools: Record<Exclude<Tool, 'select' | 'erase'>, Item> = {
  tree: Item.Tree, cottage: Item.Cottage, fence: Item.Fence, flowers: Item.Flowers, path: Item.Path,
}
export function editTile(tile: Tile, tool: Tool): Tile {
  if (tool === 'select' || tile.ground === Ground.Water) return tile
  if (tool === 'erase') return { ...tile, item: Item.Empty, variant: 0 }
  const item = tools[tool]
  return { ...tile, item, variant: tile.item === item ? (tile.variant + 1) % 3 : 0 }
}

// Fixed hand-picked plots. Each guided round applies a distinct, visible version.
export const DEMO_PLOTS = [19, 28, 38, 50]
const demoItems = [Item.Flowers, Item.Path, Item.Tree, Item.Flowers]
export function peacefulChange(world: readonly Tile[], round: 1 | 2): Tile[] {
  return world.map(tile => {
    const plot = DEMO_PLOTS.indexOf(tile.id)
    return plot === -1 ? tile : { ...tile, ground: Ground.Meadow, item: demoItems[plot], variant: round }
  })
}

export type Scenario = 'peaceful' | 'chaos'
export const scenarioNames = { peaceful: 'Peaceful Island', chaos: 'Island of Chaos' } as const
export const capacities = [128, DEFAULT_CAPACITY, 192, Infinity] as const

// Both workloads begin on the same island. Chaos changes the same 40 land plots twice.
const chaosPlots = new Set(peacefulIsland().filter(tile => tile.ground !== Ground.Water)
  .slice(0,40).map(tile => tile.id))

export function guidedChange(world: readonly Tile[], scenario: Scenario, round: 1 | 2): Tile[] {
  if (scenario === 'peaceful') return peacefulChange(world,round)
  return world.map(tile => chaosPlots.has(tile.id) ? {
    ...tile, ground: round === 1 ? Ground.Autumn : Ground.Spring,
    variant: tile.item === Item.Tree || tile.item === Item.Cottage || tile.item === Item.Flowers
      ? round : tile.variant,
  } : tile)
}

const stormPlots = new Set([17,18,19,27,33,41,48,50,55,59])

export function stormDamage(world: readonly Tile[]): Tile[] {
  return world.map(tile => {
    if (tile.ground === Ground.Water || !stormPlots.has(tile.id)) return tile
    return { ...tile, item: tile.id === 18 ? Item.Ruin : Item.Rock, variant: 0 }
  })
}

export function encodeWorld(tiles: readonly Tile[]): Uint8Array<ArrayBuffer> {
  if (tiles.length !== TILE_COUNT) throw new Error('The working island must have 64 tiles.')
  const bytes = new Uint8Array(WORLD_BYTES)
  const view = new DataView(bytes.buffer)
  tiles.forEach((tile, index) => {
    if (tile.id !== index || !validTile(tile)) throw new Error('Invalid tile record.')
    const offset = index * BLOCK_BYTES
    view.setUint16(offset, tile.id, true)
    view.setUint8(offset + 2, tile.ground)
    view.setUint8(offset + 3, tile.item)
    view.setUint8(offset + 4, tile.variant)
    // Bytes 5–15 are reserved and zero in this format.
  })
  return bytes
}

export function decodeWorld(bytes: Uint8Array): Tile[] {
  if (bytes.length !== WORLD_BYTES) throw new Error('Incorrect world payload size.')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return Array.from({ length: TILE_COUNT }, (_, index) => {
    const offset = index * BLOCK_BYTES
    const tile = { id: view.getUint16(offset, true), ground: view.getUint8(offset + 2) as Ground,
      item: view.getUint8(offset + 3) as Item, variant: view.getUint8(offset + 4) }
    if (tile.id !== index || !validTile(tile)) throw new Error('Invalid tile record.')
    return tile
  })
}

function validTile(tile: Tile) {
  return Number.isInteger(tile.ground) && tile.ground >= Ground.Water && tile.ground <= Ground.Spring
    && Number.isInteger(tile.item) && tile.item >= Item.Empty && tile.item <= Item.Beacon
    && Number.isInteger(tile.variant) && tile.variant >= 0 && tile.variant <= 2
}

