// TIDEPOST tuning: one archipelago, sixty islands, a tide that rewrites the roads.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5200, height: 3400, islands: 60, landmarks: 12 };
export const ROUTES_TOTAL = 1240; // every ordered island pair the post office will stamp
export const DELIVERIES_TO_WIN = 12;
export const TIDE_PERIOD = 90; // seconds, low to high and back
export const DAY_PERIOD = 240;
export const BOAT = { speed: 340, turn: 2.6, radius: 16 };
export const FOOT = { speed: 190, radius: 11 };
export const STEP = 1 / 60;
export const ISLAND_NAMES = [
  'Port Sable','Lantern Cay','Bellwater','Moth Island','Gullspit','Emberfall','Saltmarsh','Widow Rock',
  'Copper Bay','Fenwick','Aldermere','Tern Holm','Brinewick','Cinder Isle','Marrow Cay','Pale Harbor',
  'Rookery','Saffron Shoal','Thistledown','Umber Point','Vesper Isle','Whelk Bay','Yarrow Holm','Zephyr Cay',
  'Anchorfall','Bracken Isle','Cobalt Reach','Driftwood','Eelgrass','Foxglove Cay','Gannet Rock','Hollowmere',
  'Inkwell Isle','Juniper Bay','Kestrel Holm','Larkspur','Mussel Bay','Nettle Cay','Osprey Rock','Pumice Isle',
  'Quill Harbor','Raven Holm','Sedgewick','Tallow Bay','Urchin Cay','Velvet Shoal','Waxwing Isle','Yew Holm',
  'Zinc Bay','Amberfall','Briar Cay','Cuttlefish Bay','Dunlin Holm','Eider Rock','Flintmere','Garnet Cay',
  'Heron Holm','Indigo Bay','Jackdaw Isle','Kelpmere'
];
export const LANDMARK_KINDS = [
  'lighthouse','windmill','bell tower','whale bones','crystal spire','sunken cathedral',
  'giant anchor','observatory','hot spring','standing stones','shipwreck','sky lantern tree'
];
export const CARGO = ['love letters','medicine','seed packets','wedding cake','clock parts','maps','tea','violin strings','birthday candles','tide charts'];
