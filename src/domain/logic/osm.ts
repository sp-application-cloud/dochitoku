import { ExternalStore, STORE_CATEGORIES, StoreCategory } from '../types';

/** OpenStreetMap のタグとアプリの店舗カテゴリの対応 */
const SHOP_VALUES: Record<StoreCategory, string[]> = {
  SUPERMARKET: ['supermarket', 'greengrocer', 'butcher'],
  CONVENIENCE: ['convenience'],
  DRUGSTORE: ['chemist'],
  HOME_CENTER: ['doityourself', 'hardware'],
  DEPARTMENT: ['department_store', 'mall'],
  OTHER: ['variety_store', 'general', 'bakery'],
};

type Tags = Record<string, string | undefined>;

export function categoryOf(tags: Tags): StoreCategory {
  const shop = tags.shop;
  if (shop) {
    for (const cat of STORE_CATEGORIES) if (SHOP_VALUES[cat].includes(shop)) return cat;
  }
  if (tags.amenity === 'pharmacy') return 'DRUGSTORE';
  return 'OTHER';
}

/** Overpass QL を組み立てる（categories が空なら全カテゴリ） */
export function buildOverpassQuery(lat: number, lng: number, radiusMeters: number, categories: StoreCategory[]): string {
  const cats = categories.length ? categories : STORE_CATEGORIES;
  const shops = Array.from(new Set(cats.flatMap((c) => SHOP_VALUES[c])));
  const around = `around:${radiusMeters},${lat.toFixed(6)},${lng.toFixed(6)}`;
  let q = '[out:json][timeout:25];(';
  if (shops.length) q += `nwr["shop"~"^(${shops.join('|')})$"]["name"](${around});`;
  if (cats.includes('DRUGSTORE')) q += `nwr["amenity"="pharmacy"]["name"](${around});`;
  q += ');out center 150;';
  return q;
}

export function nameOf(tags: Tags): string | null {
  const base = (tags['name:ja'] ?? tags.name)?.trim();
  if (!base) return null;
  const branch = tags['branch:ja'] ?? tags.branch;
  return branch && !base.includes(branch) ? `${base} ${branch}` : base;
}

/** 日本の住所表記に近い順で addr:* を連結 */
export function addressOf(tags: Tags): string | null {
  if (tags['addr:full']?.trim()) return tags['addr:full'].trim();
  const keys = [
    'addr:province', 'addr:city', 'addr:suburb', 'addr:quarter', 'addr:neighbourhood',
    'addr:street', 'addr:block_number', 'addr:housenumber',
  ];
  const parts = keys.map((k) => tags[k]?.trim()).filter((v): v is string => !!v);
  return parts.length ? parts.join('') : null;
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Tags;
}

/** Overpass API の応答 → 店舗候補 */
export function parseOverpass(json: { elements?: OverpassElement[] }): ExternalStore[] {
  const seen = new Set<string>();
  const result: ExternalStore[] = [];
  for (const el of json.elements ?? []) {
    const tags = el.tags;
    if (!tags) continue;
    const name = nameOf(tags);
    if (!name) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat == null || lng == null) continue;
    const externalId = `osm:${el.type}/${el.id}`;
    if (seen.has(externalId)) continue;
    seen.add(externalId);
    result.push({
      externalId,
      name,
      category: categoryOf(tags),
      address: addressOf(tags),
      latitude: lat,
      longitude: lng,
      phone: tags.phone ?? tags['contact:phone'] ?? null,
      openingHours: tags.opening_hours ?? null,
    });
  }
  return result;
}
