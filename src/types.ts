export interface Env {
  COMPANION_DB: D1Database;
  COMPANION_NAME?: string;
  COMPANION_TOKEN?: string;
}

export type JsonObject = Record<string, unknown>;
