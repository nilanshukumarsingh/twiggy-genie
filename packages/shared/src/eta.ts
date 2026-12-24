import { CITY_COORDINATES } from "./constants.js";

/**
 * Canonical ETA calculation used everywhere (REST API, MCP, Agent, Web UI).
 *
 * Formula:
 *   ETA (minutes) = prepMinutes + travelMinutes
 *   travelMinutes = ceil((haversineKm * ROAD_WINDING_FACTOR) / AVG_SPEED_KMH * 60) + PICKUP_BUFFER_MIN
 *
 * Assumptions:
 *   - Average urban delivery speed: 22 km/h
 *   - Road winding factor (straight-line to road): 1.3x
 *   - Pickup/handoff buffer: 4 minutes
 *   - Missing coordinate fallback: 15 minutes travel time
 */

const EARTH_RADIUS_KM = 6371;
const ROAD_WINDING_FACTOR = 1.3;
const AVG_SPEED_KMH = 22;
const PICKUP_BUFFER_MIN = 4;
const FALLBACK_TRAVEL_MIN = 15;
const MIN_TRAVEL_MIN = 6;

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface EtaBreakdown {
  prepMinutes: number;
  travelMinutes: number;
  distanceKm: number | null;
  totalMinutes: number;
  usedFallbackLocation: boolean;
}

export function haversineKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function calculateEta(params: {
  prepMinutes: number;
  restaurantCoords: Coordinates | null | undefined;
  userCoords?: Coordinates | null | undefined;
  city?: string | null | undefined;
}): EtaBreakdown {
  const prepMinutes = Math.max(1, Math.round(params.prepMinutes));
  const resolvedUserCoords =
    params.userCoords ??
    (params.city ? CITY_COORDINATES[params.city] ?? null : null);

  if (!params.restaurantCoords || !resolvedUserCoords) {
    return {
      prepMinutes,
      travelMinutes: FALLBACK_TRAVEL_MIN,
      distanceKm: null,
      totalMinutes: prepMinutes + FALLBACK_TRAVEL_MIN,
      usedFallbackLocation: true,
    };
  }

  const straightKm = haversineKm(params.restaurantCoords, resolvedUserCoords);
  const roadKm = straightKm * ROAD_WINDING_FACTOR;
  const rawTravel = Math.ceil((roadKm / AVG_SPEED_KMH) * 60) + PICKUP_BUFFER_MIN;
  const travelMinutes = Math.max(MIN_TRAVEL_MIN, rawTravel);

  return {
    prepMinutes,
    travelMinutes,
    distanceKm: Math.round(straightKm * 100) / 100,
    totalMinutes: prepMinutes + travelMinutes,
    usedFallbackLocation: !params.userCoords,
  };
}
