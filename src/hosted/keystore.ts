// SPDX-License-Identifier: AGPL-3.0-only
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export interface KeyRecord { id: string; hash: string; plan: string; created: string; revoked: boolean; test: boolean }

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Keys are stored only as SHA-256 hashes. The plaintext is returned once by createKey and never persisted. */
export class KeyStore {
  private recs: KeyRecord[] = [];
  constructor(private path?: string) {
    if (path && existsSync(path)) this.recs = JSON.parse(readFileSync(path, "utf8"));
  }
  private save() {
    if (!this.path) return;
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(this.path, JSON.stringify(this.recs, null, 1), { mode: 0o600 });
  }
  createKey(plan = "agent", test = true): { key: string; id: string } {
    const id = randomBytes(6).toString("hex");
    const key = `oms_${test ? "test" : "live"}_${randomBytes(24).toString("base64url")}`;
    this.recs.push({ id, hash: hashKey(key), plan, created: new Date().toISOString(), revoked: false, test });
    this.save();
    return { key, id };
  }
  verify(key: string | undefined): KeyRecord | null {
    if (!key) return null;
    const h = hashKey(key);
    const r = this.recs.find((x) => x.hash === h && !x.revoked);
    return r ?? null;
  }
  revoke(id: string): boolean {
    const r = this.recs.find((x) => x.id === id);
    if (!r) return false;
    r.revoked = true; this.save(); return true;
  }
}
