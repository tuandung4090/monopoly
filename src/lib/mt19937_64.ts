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
const B5 = BigInt(5);
const B6 = BigInt(6);
const B7 = BigInt(7);
const B17 = BigInt(17);
const B29 = BigInt(29);
const B30_MAX = BigInt(29);
const B32 = BigInt(32);
const B37 = BigInt(37);
const B43 = BigInt(43);
const TEMPER_M1 = BigInt("0x5555555555555555");
const TEMPER_M2 = BigInt("0x71d67fffeda60000");
const TEMPER_M3 = BigInt("0xfff7eee000000000");
const MOD_64 = MASK_64 + B1;
const E18 = BigInt("1000000000000000000");
const DOUBLE_MIN_BASE = BigInt("40000000000000000"); // 4.0%..10.0% ngẫu nhiên mỗi lượt (TB ~7%, giảm >2x so với 16.67%)
const DOUBLE_MAX_BASE = BigInt("100000000000000000");
const DOUBLE_MIN_S1 = BigInt("25000000000000000"); // 2.5%..6.5% nếu vừa ra 1 đôi
const DOUBLE_MAX_S1 = BigInt("65000000000000000");
const DOUBLE_MIN_S2 = BigInt("10000000000000000"); // 1.0%..4.0% nếu đã ra 2 đôi liên tiếp
const DOUBLE_MAX_S2 = BigInt("40000000000000000");

let entropyCallSeq = 0;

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
  const tStart =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  entropyCallSeq = (entropyCallSeq + 1) >>> 0;

  // 1. Nguồn phần cứng CSPRNG đa từ 32-bit (tương đương std::random_device{}())
  let hw0 = 0x9e3779b9;
  let hw1 = 0x243f6a88;
  let hw2 = 0xb7e15162;
  if (
    typeof globalThis.crypto !== "undefined" &&
    globalThis.crypto.getRandomValues
  ) {
    const arr = new Uint32Array(3);
    globalThis.crypto.getRandomValues(arr);
    hw0 = arr[0] >>> 0;
    hw1 = arr[1] >>> 0;
    hw2 = arr[2] >>> 0;
  } else {
    hw0 = Math.floor(Math.random() * 0x100000000) >>> 0;
    hw1 = Math.floor(Math.random() * 0x100000000) >>> 0;
    hw2 = Math.floor(Math.random() * 0x100000000) >>> 0;
  }

  // 2. Đồng hồ độ phân giải cao (tương đương chrono::high_resolution_clock::now().time_since_epoch().count())
  const nowMs = Date.now();
  const perfNs =
    typeof performance !== "undefined"
      ? Math.floor(performance.now() * 1_000_000)
      : 0;
  const clkLo = (nowMs ^ perfNs) >>> 0;
  const clkHi =
    (Math.floor(nowMs / 0x100000000) ^
      Math.floor(perfNs / 0x100000000) ^
      hw2) >>>
    0;

  // 3. Nhiễu cấp phát bộ nhớ & độ trễ vi mô thực tế (tương đương (uintptr_t)make_unique<char>().get())
  const heapBox = new Uint32Array(4);
  heapBox[0] = entropyCallSeq;
  heapBox[1] = hw0 ^ clkLo;
  const tEnd =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const allocDeltaNs = Math.floor((tEnd - tStart) * 1_000_000) >>> 0;
  const heapJitter =
    (Math.imul(entropyCallSeq ^ heapBox[1], 2654435761) ^
      allocDeltaNs ^
      hw1) >>>
    0;

  return [hw0, clkLo, heapJitter, hw1, clkHi, hw2];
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
    let nonZero = false;
    for (let i = 0; i < NN; i++) {
      const lo = BigInt(words32[i * 2] >>> 0);
      const hi = BigInt(words32[i * 2 + 1] >>> 0);
      const w = ((hi << B32) | lo) & MASK_64;
      if (w !== B0) nonZero = true;
      this.mt[i] = w;
    }
    if (!nonZero) this.mt[0] = UM;
    this.mti = NN;
  }

  // Trộn thêm entropy mới (CSPRNG + high_resolution_clock + heap jitter) vào trạng thái 64-bit và bỏ qua số bước ngẫu nhiên để chống đoán chuỗi
  public perturbEntropy(): void {
    const entropy = collectEntropySeeds();
    const words32 = generateSeedSeq(entropy, NN * 2);
    let nonZero = false;
    for (let i = 0; i < NN; i++) {
      const lo = BigInt(words32[i * 2] >>> 0);
      const hi = BigInt(words32[i * 2 + 1] >>> 0);
      const w = (this.mt[i] ^ ((hi << B32) | lo)) & MASK_64;
      if (w !== B0) nonZero = true;
      this.mt[i] = w;
    }
    if (!nonZero) this.mt[0] = UM;
    this.mti = NN;
    const warmSkip = 1 + Number(this.nextUint64() & B7);
    for (let k = 0; k < warmSkip; k++) {
      this.nextUint64();
    }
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

export function randInt1e18(): bigint {
  rng.perturbEntropy();
  return rng.randIntBig(B1, E18);
}

export function randInt(l: number, r: number): number {
  const lo = Math.floor(Math.min(l, r));
  const hi = Math.floor(Math.max(l, r));
  return Number(rng.randIntBig(BigInt(lo), BigInt(hi)));
}

export function rollDie6(): number {
  return randInt(1, 6);
}

// Tung cặp 2 xúc xắc dùng randInt(1, 1e18) khó đoán & giảm tỉ lệ ra ĐÔI (~7% trung bình từ biên độ động 4–10%, giảm tiếp nếu đã ra đôi liên tiếp), giữ nguyên phân bố đều 1/6 cho từng mặt 1..6.
export function rollDicePair(prevDoublesCount = 0): [number, number] {
  const minT =
    prevDoublesCount >= 2
      ? DOUBLE_MIN_S2
      : prevDoublesCount === 1
      ? DOUBLE_MIN_S1
      : DOUBLE_MIN_BASE;
  const maxT =
    prevDoublesCount >= 2
      ? DOUBLE_MAX_S2
      : prevDoublesCount === 1
      ? DOUBLE_MAX_S1
      : DOUBLE_MAX_BASE;

  rng.perturbEntropy();
  const threshold = rng.randIntBig(minT, maxT);
  const draw = randInt1e18();
  if (draw <= threshold) {
    const face = Number(rng.randIntBig(B1, B6));
    return [face, face];
  }

  const pairIdx = Number(rng.randIntBig(B0, B30_MAX));
  const d1 = Math.floor(pairIdx / 5) + 1;
  const raw2 = (pairIdx % 5) + 1;
  const d2 = raw2 >= d1 ? raw2 + 1 : raw2;
  return [d1, d2];
}

export function rollTrioDice(): [number, number, number] {
  rng.perturbEntropy();
  return [rollDie6(), rollDie6(), rollDie6()];
}

export function randUnit(): number {
  rng.perturbEntropy();
  const u32 = Number(rng.nextUint64() & MASK_32);
  return u32 / 0x100000000;
}
