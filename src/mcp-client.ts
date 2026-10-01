import type { Env } from "./types";

/** Minimal stateless Streamable HTTP helper for public/secret-header MCP servers. */
export async function mcpCallTool(env: Env, serverName: string, toolName: string, args: unknown) {
  const row = await env.COMPANION_DB.prepare(
    "SELECT name, url, auth_env_var, enabled FROM mcp_registry WHERE name = ?"
  ).bind(serverName).first<Record<string, string | number>>();
  if (!row) throw new Error(`MCP server '${serverName}' is not registered`);
  if (!row.enabled) throw new Error(`MCP server '${serverName}' is disabled`);

  const headers: Record<string, string> = {
    "content-type": "application/json",
    "accept": "application/json, text/event-stream",
  };
  const envKey = row.auth_env_var ? String(row.auth_env_var) : undefined;
  if (envKey) {
    const secret = env[envKey as keyof Env];
    if (typeof secret === "string" && secret) headers.Authorization = secret.startsWith("Bearer ") ? secret : `Bearer ${secret}`;
  }

  const initBody = {
    jsonrpc: "2.0",
    id: crypto.randomUUID(),
    method: "initialize",
    params: {
      protocolVersion: "2026-07-28",
      capabilities: {},
      clientInfo: { name: "private-companion-gateway", version: "1.0.0" },
    },
  };
  const initResp = await fetch(String(row.url), { method: "POST", headers, body: JSON.stringify(initBody) });
  const sessionId = initResp.headers.get("Mcp-Session-Id") ?? undefined;
  const initText = await initResp.text();
  if (!initResp.ok) throw new Error(`MCP initialize failed (${initResp.status}): ${initText.slice(0, 500)}`);

  const secondHeaders = { ...headers };
  if (sessionId) secondHeaders["Mcp-Session-Id"] = sessionId;
  await fetch(String(row.url), {
    method: "POST",
    headers: secondHeaders,
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized", params: {} }),
  }).catch(() => undefined);

  const callResp = await fetch(String(row.url), {
    method: "POST",
    headers: secondHeaders,
    body: JSON.stringify({ jsonrpc: "2.0", id: crypto.randomUUID(), method: "tools/call", params: { name: toolName, arguments: args ?? {} } }),
  });
  const callText = await callResp.text();
  if (!callResp.ok) throw new Error(`MCP tool call failed (${callResp.status}): ${callText.slice(0, 800)}`);

  return {
    initialize: initText ? safeJson(initText) : null,
    result: safeJson(callText),
  };
}

export async function mcpListTools(env: Env, serverName: string) {
  const row = await env.COMPANION_DB.prepare(
    "SELECT name, url, auth_env_var, enabled FROM mcp_registry WHERE name = ?"
  ).bind(serverName).first<Record<string, string | number>>();
  if (!row) throw new Error(`MCP server '${serverName}' is not registered`);
  const headers: Record<string, string> = { "content-type": "application/json", "accept": "application/json, text/event-stream" };
  const envKey = row.auth_env_var ? String(row.auth_env_var) : undefined;
  if (envKey) {
    const secret = env[envKey as keyof Env];
    if (typeof secret === "string" && secret) headers.Authorization = secret.startsWith("Bearer ") ? secret : `Bearer ${secret}`;
  }
  const initResp = await fetch(String(row.url), { method: "POST", headers, body: JSON.stringify({
    jsonrpc: "2.0", id: crypto.randomUUID(), method: "initialize", params: {
      protocolVersion: "2026-07-28", capabilities: {}, clientInfo: { name: "private-companion-gateway", version: "1.0.0" }
    }
  }) });
  const sessionId = initResp.headers.get("Mcp-Session-Id");
  if (!initResp.ok) throw new Error(`MCP initialize failed (${initResp.status})`);
  const h2 = { ...headers };
  if (sessionId) h2["Mcp-Session-Id"] = sessionId;
  const listResp = await fetch(String(row.url), { method: "POST", headers: h2, body: JSON.stringify({ jsonrpc: "2.0", id: crypto.randomUUID(), method: "tools/list", params: {} }) });
  const text = await listResp.text();
  if (!listResp.ok) throw new Error(`MCP tools/list failed (${listResp.status}): ${text.slice(0, 500)}`);
  return safeJson(text);
}

function safeJson(text: string): unknown {
  try { return JSON.parse(text); }
  catch { return text; }
}
