import type { Point } from './pixel'
import { Item } from './world'

export const mapNames = { blossom:'Blossom Harbor', classic:'Classic Island' } as const
export type MapId = keyof typeof mapNames
export const defaultMap: MapId = 'blossom'
export function isMapId(value: unknown): value is MapId {
  return value==='blossom'||value==='classic'
}

type Scenery = readonly [asset: string, x: number, y: number, scale?: number, sway?: boolean]
export type TerrainBank = { edge: readonly Point[]; height: number; seed: number }
type Harbor = {
  banks: readonly TerrainBank[]
  terraces: readonly TerrainBank[]
  trails: readonly (readonly Point[])[]
  scenery: readonly Scenery[]
  obstacles: readonly (readonly [left:number, top:number, right:number, bottom:number])[]
  falls: readonly { x: number; y: number; width: number; drop: number }[]
  bridge: { left: number; right: number; y: number; slope: number }
}

export const blossom: Harbor = {
  banks:[
    {height:14,seed:437,edge:[
      [8,130],[17,114],[33,107],[37,92],[52,82],[67,80],[75,68],[91,61],[99,46],[116,40],
      [125,36],[147,32],[161,26],[190,29],[204,33],[230,30],[249,37],[260,47],[263,56],
      [250,68],[245,77],[250,86],[263,94],[262,105],[251,113],[253,124],[246,137],[249,146],
      [251,154],[266,164],[263,176],[252,185],[238,189],[226,185],[214,193],[211,202],[198,209],
      [176,217],[153,216],[143,212],[131,214],[117,206],[98,205],[87,195],[76,195],[66,185],
      [51,181],[42,168],[40,156],[23,151],[15,141],
    ]},
    {height:12,seed:593,edge:[
      [280,52],[289,38],[304,34],[321,35],[337,30],[358,33],[370,40],[391,46],[397,57],
      [394,70],[401,78],[406,87],[403,104],[414,117],[415,135],[409,144],[418,153],[414,164],
      [406,173],[392,178],[395,187],[380,197],[365,201],[347,201],[334,193],[318,193],[308,183],
      [303,172],[291,168],[293,154],[283,143],[287,134],[277,126],[283,116],[289,107],[285,95],
      [276,91],[278,81],[283,74],[276,63],
    ]},
  ],
  terraces:[
    {height:9,seed:138,edge:[[158,45],[172,33],[199,26],[225,27],[242,35],[250,46],[248,57],
      [234,63],[213,60],[203,68],[181,65],[165,59]]},
    {height:11,seed:975,edge:[[290,44],[301,28],[322,22],[346,23],[359,32],[378,36],[384,48],
      [373,58],[353,59],[338,53],[324,55],[314,61],[301,57]]},
  ],
  trails:[
    [[151,112],[157,121],[177,129],[195,131],[218,129],[236,122],[254,123]],
    [[289,118],[314,122],[336,133],[359,141],[375,140],[389,146]],
    [[312,123],[315,107],[325,99],[344,97],[361,89],[376,80]],
    [[337,133],[341,150],[350,165],[361,173],[373,183]],
    [[176,130],[156,142],[155,157],[169,174],[173,182],[189,195],[193,201]],
    [[157,121],[133,121],[114,111],[102,110],[89,91],[89,82]],
    [[199,131],[199,121],[200,118]],
  ],
  scenery:[
    ['pine-large',80,69,.87],['cottage-blue',115,68,.53],['pink-blossom',159,56,.67,true],
    ['pine-large',189,42,.75],['green-tree',211,46,.82,true],['willow',249,47,.64,true],
    ['pine-large',278,62,.86],['green-tree',311,49,.77,true],['pink-blossom',353,50,.76,true],['pine-large',395,76,.8],
    ['market-stall',107,111,.90],['planter',124,114],['lamp',161,119],['bench',185,121],
    ['fountain',211,85,.72],['flower-bush',190,87,.7],['purple-flowers',212,96],
    ['lamp',288,116],['lamp',319,105],['bench',350,111,.75],
    ['wood-fence',63,154],['wood-fence',75,164],['wood-fence',99,172],['planter',125,169],
    ['mossy-rock',173,190],['pine-large',208,194,.89],['white-flowers',191,185],['pink-flowers',147,190],
    ['campfire',359,141],['bench',382,139,.75],['purple-flowers',394,159],
    ['reeds',290,153,.85],['mossy-rock',245,171,.62],['reeds',252,177,.7],['white-flowers',228,148],
    ['flower-bush',38,132,.7],['pink-flowers',57,115],['purple-flowers',63,143],['mossy-rock',82,183,.72],
    ['pink-flowers',128,179,.8],['white-flowers',133,131,.85],['flower-bush',388,99,.72],
    ['white-flowers',340,139],['pink-flowers',318,165],['flower-bush',292,136,.65],
    ['mossy-rock',371,158,.68],['lamp',360,172],['white-flowers',380,177],
  ],
  obstacles:[[101,51,123,65],[96,104,119,113],[202,79,219,88],[225,64,246,81],[249,88,266,104],
    [165,61,196,69],[290,57,315,63],[351,56,375,61]],
  falls:[{x:237,y:53,width:19,drop:19},{x:261,y:95,width:10,drop:11}],
  bridge:{left:246,right:311,y:124,slope:-.16},
}

export function blossomSprite(item: Item, variant: number): string | undefined {
  switch (item) {
    case Item.Tree: return ['green-tree','pink-blossom','willow'][variant%3]
    case Item.Pine: return 'pine-large'
    case Item.Cottage: return ['cottage-red','cottage-blue','large-house'][variant%3]
    case Item.Fence: return 'wood-fence'
    case Item.Flowers: return ['white-flowers','pink-flowers','purple-flowers'][variant%3]
    case Item.Garden: return variant%2===0?'crop-growing':'crop-ripe'
    case Item.Tent: return 'tent'
    case Item.Bridge: return 'wood-bridge-arch'
    case Item.Rock: return 'mossy-rock'
    case Item.Dock: return 'wood-dock'
    case Item.Ruin: return 'ruin-arch'
  }
}

