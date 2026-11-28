export function istParts() {
  const d = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000);
  return { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() };
}
export function istTime() {
  const p = istParts();
  return `${p.h % 12 || 12}:${String(p.m).padStart(2, "0")} ${p.h < 12 ? "am" : "pm"}`;
}
/** Sunrise and sunset in IST hours for Bhubaneswar (NOAA approximation). */
export function sunTimes(date = new Date()) {
  const lat = 20.2961 * Math.PI / 180, lon = 85.8245;
  const doy = Math.floor((date - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (doy - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) * 180 / Math.PI;
  return { rise: (720 - 4 * (lon + ha) - eq + 330) / 60, set: (720 - 4 * (lon - ha) - eq + 330) / 60 };
}
export function fmtH(x) {
  let hh = Math.floor(x), mm = Math.round((x - hh) * 60);
  if (mm === 60) { hh++; mm = 0; }
  return `${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "am" : "pm"}`;
}

/** Solar elevation in degrees over Bhubaneswar at a given IST minute of today. */
export function solarElevation(minIST, date = new Date()) {
  const lat = 20.2961 * Math.PI / 180, lon = 85.8245;
  const doy = Math.floor((date - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (doy - 1 + (minIST / 60 - 5.5 - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const tst = minIST - 330 + 4 * lon + eq;
  const ha = (tst / 4 - 180) * Math.PI / 180;
  const cosZ = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
  return 90 - Math.acos(Math.max(-1, Math.min(1, cosZ))) * 180 / Math.PI;
}
export const fmtMin = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}:${String(mm).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
export function phaseName(elev, minIST) {
  const am = minIST < 720;
  if (elev < -12) return "Night";
  if (elev < -0.8) return am ? "Dawn" : "Dusk";
  if (elev < 8) return am ? "Sunrise" : "Golden hour";
  if (minIST >= 690 && minIST < 780) return "Midday";
  return am ? "Morning" : "Afternoon";
}
