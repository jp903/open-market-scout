// SPDX-License-Identifier: AGPL-3.0-only
// Closed-form ridge regression on standardized features. No dependencies.

export interface RidgeModel { mu: number[]; sd: number[]; coef: number[]; intercept: number; }

/** Solve A x = b by Gaussian elimination with partial pivoting. A is n x n (copied). */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c];
    if (Math.abs(piv) < 1e-12) throw new Error("singular matrix");
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / piv;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

export function fitRidge(X: number[][], y: number[], lambda: number): RidgeModel {
  const n = X.length, p = X[0].length;
  const mu = new Array(p).fill(0), sd = new Array(p).fill(0);
  for (let j = 0; j < p; j++) {
    for (let i = 0; i < n; i++) mu[j] += X[i][j];
    mu[j] /= n;
    for (let i = 0; i < n; i++) sd[j] += (X[i][j] - mu[j]) ** 2;
    sd[j] = Math.sqrt(sd[j] / n) || 1;
  }
  const ym = y.reduce((a, b) => a + b, 0) / n;
  const Z = X.map((r) => r.map((v, j) => (v - mu[j]) / sd[j]));
  const A: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
  const b = new Array(p).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      b[j] += Z[i][j] * (y[i] - ym);
      for (let k = 0; k < p; k++) A[j][k] += Z[i][j] * Z[i][k];
    }
  }
  for (let j = 0; j < p; j++) A[j][j] += lambda;
  return { mu, sd, coef: solve(A, b), intercept: ym };
}

export function predictRidge(m: RidgeModel, x: number[]): number {
  let s = m.intercept;
  for (let j = 0; j < x.length; j++) s += m.coef[j] * ((x[j] - m.mu[j]) / m.sd[j]);
  return s;
}

export function correlation(a: number[], b: number[]): number | null {
  const n = a.length;
  if (n < 3) return null;
  const ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  if (saa === 0 || sbb === 0) return null;
  return sab / Math.sqrt(saa * sbb);
}
