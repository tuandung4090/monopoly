// Bộ sinh số ngẫu nhiên 64-bit Mersenne Twister (mt19937_64) kết hợp seed_seq đa nguồn entropy
// Chuyển thể chuẩn xác từ C++ std::mt19937_64 + std::seed_seq + std::uniform_int_distribution<long long>

const NN = 312;
const MM = 156;
const MATRIX_A = BigInt("0xb5026f5aa96619e9");
const UM = BigInt("0xffffffff80000000");
const LM = BigInt("0x7fffffff");
const MASK_64 = BigInt("0xffffffffffffffff");
const MASK_32 = BigInt("0xffffffff");
const B0 = BigInt(0);
const B1 = BigInt(1);
const B17 = BigInt(17);
const B29 = BigInt(29);
const B32 = BigInt(32);
const B37 = BigInt(37);
const B43 = BigInt(43);
const TEMPER_M1 = BigInt("0x5555555555555555");
const TEMPER_M2 = BigInt("0x71d67fffeda60000");
const TEMPER_M3 = BigInt("0xfff7eee000000000");
const MOD_64 = MASK_64 + B1;

// Tương đương std::seed_seq::generate tạo mảng hạt giống 32-bit không thiên lệch từ các nguồn entropy
function generateSeedSeq(inputs: number[], outLength: number): Uint32Array {
  const s = new Uint32Array(outLength);
  s.fill(0x8b8b8b8b);

  const n = outLength;
  const sLen = inputs.length;
  const t = n >= 623 ? 11 : n >= 68 ? 7 : n >= 39 ? 5 : n >= 7 ? 3 : Math.floor((n - 1) / 2);
  const p = Math.floor((n - t) / 2);
  const q = p + t;
  const m = Math.max(sLen + 1, n);

  const T1 = (x: number): number =>
    Math.imul((x ^ (x >>> 27)) >>> 0, 1664525) >>> 0;
  const T2 = (x: number): number =>
    Math.imul((x ^ (x >>> 27)) >>> 0, 1566083941) >>> 0;

  for (let k = 0; k < m; k++) {
    const idx = k % n;
    const pIdx = (k + p) % n;
    const qIdx = (k + q) % n;
    const prevIdx = (k + n - 1) % n;

    const r1 = T1((s[idx] ^ s[pIdx] ^ s[prevIdx]) >>> 0);
    s[pIdx] = (s[pIdx] + r1) >>> 0;

    let r2 = r1;
    if (k === 0) {
      r2 = (r1 + sLen) >>> 0;
    } else if (k <= sLen) {
      r2 = (r1 + (k % n) + (inputs[k - 1] >>> 0)) >>> 0;
    } else {
      r2 = (r1 + (k % n)) >>> 0;
    }
    s[qIdx] = (s[qIdx] + r2) >>> 0;
    s[idx] = r2 >>> 0;
  }

  for (let k = m; k < m + n; k++) {
    const idx = k % n;
    const pIdx = (k + p) % n;
    const qIdx = (k + q) % n;
    const prevIdx = (k + n - 1) % n;

    const r3 = T2((s[idx] + s[pIdx] + s[prevIdx]) >>> 0);
    s[pIdx] = (s[pIdx] ^ r3) >>> 0;
    const r4 = (r3 - (k % n)) >>> 0;
    s[qIdx] = (s[qIdx] ^ r4) >>> 0;
    s[idx] = r4 >>> 0;
  }

  return s;
}

function collectEntropySeeds(): number[] {
  // 1. Nguồn phần cứng CSPRNG (tương đương std::random_device{}())
  let hw0 = 0x9e3779b9;
  let hw1 = 0x243f6a88;
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    const arr = new Uint32Array(2);
    globalThis.crypto.getRandomValues(arr);
    hw0 = arr[0] >>> 0;
    hw1 = arr[1] >>> 0;
  } else {
    hw0 = Math.floor(Math.random() * 0x100000000) >>> 0;
    hw1 = Math.floor(Math.random() * 0x100000000) >>> 0;
  }

  // 2. Đồng hồ độ phân giải cao (tương đương chrono::high_resolution_clock::now().time_since_epoch().count())
  const nowMs = Date.now();
  const perfNs =
    typeof performance !== "undefined" ? Math.floor(performance.now() * 1_000_000) : 0;
  const hiClock = ((nowMs ^ perfNs) >>> 0);

  // 3. Nhiễu cấp phát bộ nhớ / thời điểm khởi tạo đối tượng (tương đương (uintptr_t)make_unique<char>().get())
  const allocProbe = { token: Symbol("entropy"), ts: nowMs };
  const heapJitter =
    ((String(allocProbe.token).length * 2654435761) ^
      ((nowMs / 0x100000000) | 0) ^
      hw1) >>>
    0;

  return [hw0, hiClock, heapJitter];
}

class MT19937_64 {
  private mt: BigUint64Array = new BigUint64Array(NN);
  private mti: number = NN + 1;

  constructor() {
    this.reseed();
  }

  public reseed(): void {
    const entropy = collectEntropySeeds();
    const words32 = generateSeedSeq(entropy, NN * 2);
    for (let i = 0; i < NN; i++) {
      const lo = BigInt(words32[i * 2] >>> 0);
      const hi = BigInt(words32[i * 2 + 1] >>> 0);
      this.mt[i] = ((hi << B32) | lo) & MASK_64;
    }
    this.mti = NN;
  }

  public nextUint64(): bigint {
    if (this.mti >= NN) {
      for (let i = 0; i < NN - MM; i++) {
        const x = (this.mt[i] & UM) | (this.mt[i + 1] & LM);
        this.mt[i] = this.mt[i + MM] ^ (x >> B1) ^ (x & B1 ? MATRIX_A : B0);
      }
      for (let i = NN - MM; i < NN - 1; i++) {
        const x = (this.mt[i] & UM) | (this.mt[i + 1] & LM);
        this.mt[i] =
          this.mt[i + (MM - NN)] ^ (x >> B1) ^ (x & B1 ? MATRIX_A : B0);
      }
      const xLast = (this.mt[NN - 1] & UM) | (this.mt[0] & LM);
      this.mt[NN - 1] =
        this.mt[MM - 1] ^ (xLast >> B1) ^ (xLast & B1 ? MATRIX_A : B0);
      this.mti = 0;
    }

    let x = this.mt[this.mti++];
    x ^= (x >> B29) & TEMPER_M1;
    x ^= (x << B17) & TEMPER_M2;
    x ^= (x << B37) & TEMPER_M3;
    x ^= x >> B43;
    return x & MASK_64;
  }

  // Tương đương uniform_int_distribution<ll> dist(l, r) (loại trừ hoàn toàn modulo bias bằng rejection sampling)
  public randIntBig(l: bigint, r: bigint): bigint {
    if (l >= r) return l;
    const span = r - l + B1;
    const maxUnbiased = MASK_64 - (MOD_64 % span);
    let u = this.nextUint64();
    while (u > maxUnbiased) {
      u = this.nextUint64();
    }
    return l + (u % span);
  }
}

const rng = new MT19937_64();

export function randInt(l: number, r: number): number {
  const lo = Math.floor(Math.min(l, r));
  const hi = Math.floor(Math.max(l, r));
  return Number(rng.randIntBig(BigInt(lo), BigInt(hi)));
}

export function rollDie6(): number {
  return randInt(1, 6);
}

export function randUnit(): number {
  const u32 = Number(rng.nextUint64() & MASK_32);
  return u32 / 0x100000000;
}
