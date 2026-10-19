const EARTH_RADIUS_M = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** 2点間の距離（メートル、ハーサイン公式） */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export function boundingBox(lat: number, lng: number, radiusMeters: number) {
  const dLat = deg(radiusMeters / EARTH_RADIUS_M);
  const dLng = deg(radiusMeters / (EARTH_RADIUS_M * Math.cos(rad(lat))));
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng };
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.floor(meters)}m` : `${(meters / 1000).toFixed(1)}km`;
}
