/*
 * The inner loop of buildIndex (src/arrays.ts) with SIMD: lowest, highest, and mean value of
 * every 64 rows. src/leaves.ts holds the compiled module as text. To compile it again:
 *
 *   clang --target=wasm32 -msimd128 -O3 -nostdlib -Wl,--no-entry -Wl,--strip-all \
 *     -Wl,-z,stack-size=0 -Wl,--initial-memory=1048576 -o leaves.wasm scripts/leaves.c
 *   base64 -w0 leaves.wasm
 */
#include <wasm_simd128.h>

/* `rows` holds `blocks` times 64 values. `out` takes all minima, then maxima, then means. */
__attribute__((export_name("leaves"))) void leaves(const float *rows, int blocks, float *out) {
  const v128_t huge = wasm_f32x4_const_splat(__builtin_inff());
  for (int b = 0; b < blocks; b++, rows += 64) {
    v128_t lo = huge, hi = wasm_f32x4_neg(huge);
    v128_t s0 = wasm_f64x2_const_splat(0), s1 = s0;
    v128_t gaps = wasm_i32x4_const_splat(0);
    for (int i = 0; i < 64; i += 4) {
      v128_t v = wasm_v128_load(rows + i);
      /* All bits set where the value is a finite number. */
      v128_t ok = wasm_f32x4_lt(wasm_f32x4_abs(v), huge);
      gaps = wasm_i32x4_add(gaps, ok);
      lo = wasm_f32x4_pmin(lo, wasm_v128_bitselect(v, lo, ok));
      hi = wasm_f32x4_pmax(hi, wasm_v128_bitselect(v, hi, ok));
      v = wasm_v128_and(v, ok);
      s0 = wasm_f64x2_add(s0, wasm_f64x2_promote_low_f32x4(v));
      s1 = wasm_f64x2_add(s1, wasm_f64x2_promote_low_f32x4(wasm_i32x4_shuffle(v, v, 2, 3, 2, 3)));
    }
    int used = -(wasm_i32x4_extract_lane(gaps, 0) + wasm_i32x4_extract_lane(gaps, 1) +
                 wasm_i32x4_extract_lane(gaps, 2) + wasm_i32x4_extract_lane(gaps, 3));
    s0 = wasm_f64x2_add(s0, s1);
    float l0 = wasm_f32x4_extract_lane(lo, 0), h0 = wasm_f32x4_extract_lane(hi, 0);
#define LANE(k)                                                                                    \
  l0 = __builtin_wasm_min_f32(l0, wasm_f32x4_extract_lane(lo, k));                                  \
  h0 = __builtin_wasm_max_f32(h0, wasm_f32x4_extract_lane(hi, k));
    LANE(1) LANE(2) LANE(3)
    float gap = __builtin_nanf("");
    out[b] = used ? l0 : gap;
    out[blocks + b] = used ? h0 : gap;
    out[2 * blocks + b] =
        used ? (float)((wasm_f64x2_extract_lane(s0, 0) + wasm_f64x2_extract_lane(s0, 1)) / used) : gap;
  }
}
