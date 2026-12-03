// A geohash cell: the Earth split into named boxes. Four letters is about 20–40 km, a city's size.
// Only this name ever leaves the phone; the position itself never does.
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
export function geohash(lat: number, lon: number, len = 4): string {
  let la = [-90, 90], lo = [-180, 180], out = '', bit = 0, ch = 0, even = true;
  while (out.length < len) {
    const r = even ? lo : la, v = even ? lon : lat, mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch = (ch << 1) | 1; r[0] = mid; } else { ch = ch << 1; r[1] = mid; }
    even = !even;
    if (++bit === 5) { out += B32[ch]; bit = 0; ch = 0; }
  }
  return out;
}
