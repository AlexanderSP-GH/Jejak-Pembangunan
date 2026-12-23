import fs from 'node:fs';
import path from 'node:path';
import type { GeoFeatureCollection } from '@/components/IndonesiaMap';

let cachedGeo: GeoFeatureCollection | null = null;

export function getIndonesiaGeoJson(): GeoFeatureCollection {
  if (cachedGeo) return cachedGeo;
  const geoPath = path.join(process.cwd(), 'public', 'geo', 'indonesia-38-provinces.geojson');
  cachedGeo = JSON.parse(fs.readFileSync(geoPath, 'utf-8')) as GeoFeatureCollection;
  return cachedGeo;
}
