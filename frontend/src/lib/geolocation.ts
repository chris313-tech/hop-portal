/** Ask the phone for its GPS position. */
export type GeoCode = "denied" | "unavailable";

export class GeoError extends Error {
  code: GeoCode;
  constructor(code: GeoCode) {
    super(code);
    this.code = code;
  }
}

export interface Position { lat: number; lng: number; accuracy_m: number }

export function getPosition(timeoutMs = 20000): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) { reject(new GeoError("unavailable")); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy_m: p.coords.accuracy }),
      (err) => reject(new GeoError(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable")),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
