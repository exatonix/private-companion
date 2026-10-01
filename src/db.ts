export { mcpCallTool, mcpListTools } from "./mcp-client";
import { DEFAULT_STATE } from "./defaults";
import type { Env, JsonObject } from "./types";

const now = () => new Date().toISOString();
const json = (v: unknown) => JSON.stringify(v);
const parse = <T>(v: string): T => JSON.parse(v) as T;

export async function ensureConfig(env: Env) {
  const row = await env.COMPANION_DB
    .prepare("SELECT * FROM companion_config WHERE id = 1")
    .first<Record<string, string>>();
  if (row) return;
  const t = now();
  await env.COMPANION_DB.prepare(
    `INSERT INTO companion_config
      (id, persona_json, modules_json, voice_json, modes_json, boundaries_json, preferences_json, created_at, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      json(DEFAULT_STATE.persona),
      json(DEFAULT_STATE.modules),
      json(DEFAULT_STATE.voice),
      json(DEFAULT_STATE.modes),
      json(DEFAULT_STATE.boundaries),
      json(DEFAULT_STATE.preferences),
      t,
      t,
    )
    .run();
}

export async function getState(env: Env) {
  await ensureConfig(env);
  const row = await env.COMPANION_DB
    .prepare("SELECT * FROM companion_config WHERE id = 1")
    .first<Record<string, string>>();
  if (!row) throw new Error("Companion configuration is missing");
  return {
    persona: parse<JsonObject>(row.persona_json),
    modules: parse<JsonObject>(row.modules_json),
    voice: parse<JsonObject>(row.voice_json),
    modes: parse<JsonObject>(row.modes_json),
    boundaries: parse<JsonObject>(row.boundaries_json),
    preferences: parse<JsonObject>(row.preferences_json),
    updated_at: row.updated_at,
  };
}

export async function updateConfigPart(env: Env, part: "persona" | "modules" | "voice" | "modes" | "boundaries" | "preferences", value: unknown) {
  await ensureConfig(env);
  const column = `${part}_json`;
  const t = now();
  await env.COMPANION_DB
    .prepare(`UPDATE companion_config SET ${column} = ?, updated_at = ? WHERE id = 1`)
    .bind(json(value), t)
    .run();
  return getState(env);
}

export async function addMemory(env: Env, category: string, content: string, tags: string[]) {
  const t = now();
  const result = await env.COMPANION_DB
    .prepare("INSERT INTO memories(category, content, tags_json, created_at) VALUES (?, ?, ?, ?)")
    .bind(category, content, json(tags), t)
    .run();
  return { id: result.meta.last_row_id, category, content, tags, created_at: t };
}

export async function searchMemory(env: Env, query: string, limit: number) {
  const q = `%${query.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
  const rows = await env.COMPANION_DB
    .prepare("SELECT id, category, content, tags_json, created_at FROM memories WHERE content LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\' ORDER BY id DESC LIMIT ?")
    .bind(q, q, Math.min(Math.max(limit, 1), 50))
    .all<Record<string, string | number>>();
  return (rows.results ?? []).map((r) => ({
    id: r.id,
    category: r.category,
    content: r.content,
    tags: parse<string[]>(String(r.tags_json)),
    created_at: r.created_at,
  }));
}

export async function deleteMemory(env: Env, id: number) {
  const result = await env.COMPANION_DB.prepare("DELETE FROM memories WHERE id = ?").bind(id).run();
  return { deleted: (result.meta.changes ?? 0) > 0, id };
}

export async function registerMcp(env: Env, name: string, url: string, authEnvVar?: string) {
  const t = now();
  await env.COMPANION_DB.prepare(
    `INSERT INTO mcp_registry(name, url, auth_env_var, enabled, created_at, updated_at)
     VALUES (?, ?, ?, 1, ?, ?)
     ON CONFLICT(name) DO UPDATE SET url = excluded.url, auth_env_var = excluded.auth_env_var, updated_at = excluded.updated_at`
  ).bind(name, url, authEnvVar ?? null, t, t).run();
  return listMcp(env);
}

export async function listMcp(env: Env) {
  const rows = await env.COMPANION_DB.prepare(
    "SELECT id, name, url, auth_env_var, enabled, created_at, updated_at FROM mcp_registry ORDER BY id"
  ).all();
  return rows.results ?? [];
}

export async function removeMcp(env: Env, name: string) {
  const result = await env.COMPANION_DB.prepare("DELETE FROM mcp_registry WHERE name = ?").bind(name).run();
  return { removed: (result.meta.changes ?? 0) > 0, name };
}
