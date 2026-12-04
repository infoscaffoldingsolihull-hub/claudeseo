// Solar position — NOAA Solar Calculator equations (after Meeus), pure.
// Inputs: calendar date, local clock hour, latitude/longitude (deg, east +), UTC offset.
const rad = Math.PI / 180, deg = 180 / Math.PI;

export function julianDay(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

/** Returns { elevation, azimuth (deg from north, clockwise), declination, eqTime (min), solarNoon (local hours), sunrise, sunset }. */
export function solarPosition({ year = 2026, month = 4, day = 15, hour = 12, lat = 25.39, lon = 68.37, tz = 5 } = {}) {
  const jd = julianDay(year, month, day) + (hour - tz) / 24;
  const T = (jd - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * rad) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * rad) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * rad) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const appLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * rad);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * rad);
  const decl = Math.asin(Math.sin(eps * rad) * Math.sin(appLong * rad)) * deg;
  const yv = Math.tan((eps / 2) * rad) ** 2;
  const eqTime = 4 * deg * (yv * Math.sin(2 * L0 * rad) - 2 * e * Math.sin(M * rad) + 4 * e * yv * Math.sin(M * rad) * Math.cos(2 * L0 * rad)
    - 0.5 * yv * yv * Math.sin(4 * L0 * rad) - 1.25 * e * e * Math.sin(2 * M * rad));
  const tst = (((hour * 60 + eqTime + 4 * lon - 60 * tz) % 1440) + 1440) % 1440;
  let ha = tst / 4 - 180;
  const zen = Math.acos(Math.sin(lat * rad) * Math.sin(decl * rad) + Math.cos(lat * rad) * Math.cos(decl * rad) * Math.cos(ha * rad)) * deg;
  let elev = 90 - zen;
  // NOAA atmospheric refraction correction
  let refr = 0;
  if (elev <= 85) {
    const te = Math.tan(elev * rad);
    if (elev > 5) refr = 58.1 / te - 0.07 / te ** 3 + 0.000086 / te ** 5;
    else if (elev > -0.575) refr = 1735 + elev * (-518.2 + elev * (103.4 + elev * (-12.79 + elev * 0.711)));
    else refr = -20.772 / te;
    refr /= 3600;
  }
  elev += refr;
  let az;
  const den = Math.cos(lat * rad) * Math.sin(zen * rad);
  if (Math.abs(den) > 1e-6) {
    let a = ((Math.sin(lat * rad) * Math.cos(zen * rad)) - Math.sin(decl * rad)) / den;
    a = Math.max(-1, Math.min(1, a));
    az = ha > 0 ? (Math.acos(a) * deg + 180) % 360 : (540 - Math.acos(a) * deg) % 360;
  } else az = lat > 0 ? 180 : 0;
  const solarNoon = (720 - 4 * lon - eqTime + tz * 60) / 60;
  const haRise = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl * rad)) - Math.tan(lat * rad) * Math.tan(decl * rad)) * deg;
  return { elevation: elev, azimuth: az, declination: decl, eqTime, solarNoon, sunrise: solarNoon - haRise * 4 / 60, sunset: solarNoon + haRise * 4 / 60, jd };
}

/** Convert elevation/azimuth (deg) to a world direction: +X east, +Z south, +Y up. */
export function dirFromElAz(elev, az) {
  const e = elev * rad, a = az * rad;
  return { x: Math.cos(e) * Math.sin(a), y: Math.sin(e), z: -Math.cos(e) * Math.cos(a) };
}

/** Local mean sidereal time in degrees (for star-field rotation). */
export function localSiderealDeg(jd, lon) {
  const T = (jd - 2451545) / 36525;
  const g = 280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T;
  return (((g + lon) % 360) + 360) % 360;
}

/** Equatorial (RA, Dec in deg) to horizontal at latitude and LST (deg). */
export function equToHor(raDeg, decDeg, lat, lstDeg) {
  const H = (lstDeg - raDeg) * rad, d = decDeg * rad, p = lat * rad;
  const sinAlt = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H);
  const alt = Math.asin(sinAlt);
  const cosAz = (Math.sin(d) - Math.sin(alt) * Math.sin(p)) / (Math.cos(alt) * Math.cos(p));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz))) * deg;
  if (Math.sin(H) > 0) az = 360 - az;
  return { elevation: alt * deg, azimuth: az };
}

/** Day of year -> month/day (non-leap). */
export function dateFromDoy(doy, year = 2026) {
  const dim = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let m = 0; let d = Math.max(1, Math.min(365, Math.round(doy)));
  while (d > dim[m]) { d -= dim[m]; m++; }
  return { year, month: m + 1, day: d };
}
