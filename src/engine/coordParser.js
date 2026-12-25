/**
 * Parses coordinate pairs from plain text, degree-suffixed formats, or Google Maps URLs.
 * Examples:
 *  - "44.8215, 20.4515"
 *  - "44.8215; 20.4515"
 *  - "44.8215 20.4515"
 *  - "44.8215° N, 20.4515° E"
 *  - "https://www.google.com/maps/@44.8215,20.4515,16z"
 *  - "https://maps.google.com/?q=44.8215,20.4515"
 */
export function parseCoordinatesInput(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;

  let lat = NaN;
  let lon = NaN;

  // 1. Google Maps URL: @lat,lon or ?q=lat,lon / &ll=lat,lon / ?query=lat,lon
  const gmapsMatch =
    text.match(/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/) ||
    text.match(/[?&](?:q|ll|query|center)=(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(-?\d+(?:\.\d+)?)/i);

  if (gmapsMatch) {
    lat = Number(gmapsMatch[1]);
    lon = Number(gmapsMatch[2]);
  } else {
    // 2. Cardinal degree format: 44.8215° N, 20.4515° E (or without °)
    const dirMatch = text.match(
      /^\s*(\d+(?:\.\d+)?)\s*°?\s*([NS])\s*[,;\s]+\s*(\d+(?:\.\d+)?)\s*°?\s*([EW])\s*$/i
    );
    if (dirMatch) {
      lat = Number(dirMatch[1]) * (dirMatch[2].toUpperCase() === 'S' ? -1 : 1);
      lon = Number(dirMatch[3]) * (dirMatch[4].toUpperCase() === 'W' ? -1 : 1);
    } else {
      // 3. Plain decimal pair: "44.8215, 20.4515" / "44.8215; 20.4515" / "44.8215 20.4515"
      const pairMatch = text.match(
        /^\s*(-?\d+(?:\.\d+)?)\s*°?\s*(?:[,;]\s*|\s+)\s*(-?\d+(?:\.\d+)?)\s*°?\s*$/
      );
      if (pairMatch) {
        lat = Number(pairMatch[1]);
        lon = Number(pairMatch[2]);
      }
    }
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -85 || lat > 85 || lon < -180 || lon > 180) return null;

  return { lat, lon };
}
