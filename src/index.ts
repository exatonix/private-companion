import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";
import { addMemory, deleteMemory, getState, listMcp, mcpCallTool, mcpListTools, registerMcp, removeMcp, searchMemory, updateConfigPart } from "./db";
import type { Env, JsonObject } from "./types";

const jsonObject = z.record(z.string(), z.unknown());

function makeServer(env: Env) {
  const server = new McpServer({ name: env.COMPANION_NAME ?? "Private Companion", version: "1.0.0" });

  server.registerTool("companion_get_state", {
    description: "Return the complete persistent Companion state: persona, independent modules, voice profiles/styles, conversation modes, boundaries and preferences.",
    inputSchema: {},
  }, async () => ({ content: [{ type: "text", text: JSON.stringify(await getState(env)) }] }));

  server.registerTool("companion_update_module", {
    description: "Enable or disable ONE Companion module independently. Modules do not automatically toggle other modules.",
    inputSchema: { module: z.string().min(1), enabled: z.boolean() },
  }, async ({ module, enabled }) => {
    const state = await getState(env);
    const modules = { ...state.modules, [module]: enabled };
    return { content: [{ type: "text", text: JSON.stringify(await updateConfigPart(env, "modules", modules)) }] };
  });

  server.registerTool("companion_update_persona", {
    description: "Update any persona properties such as name, description, preferred terms or personality notes.",
    inputSchema: { patch: jsonObject },
  }, async ({ patch }) => {
    const state = await getState(env);
    const persona = { ...state.persona, ...(patch as JsonObject) };
    return { content: [{ type: "text", text: JSON.stringify(await updateConfigPart(env, "persona", persona)) }] };
  });

  server.registerTool("companion_set_voice", {
    description: "Set active voice profiles, independent voice styles, and voice selection mode. Profiles/styles are configuration state; synthesis remains provider-neutral.",
    inputSchema: {
      active_profiles: z.array(z.string()).optional(),
      active_styles: z.array(z.string()).optional(),
      mode: z.enum(["single", "alternating", "blended", "contextual"]).optional(),
    },
  }, async ({ active_profiles, active_styles, mode }) => {
    const state = await getState(env);
    const voice = {
      ...state.voice,
      ...(active_profiles ? { active_profiles } : {}),
      ...(active_styles ? { active_styles } : {}),
      ...(mode ? { mode } : {}),
    };
    return { content: [{ type: "text", text: JSON.stringify(await updateConfigPart(env, "voice", voice)) }] };
  });

  server.registerTool("companion_set_modes", {
    description: "Set conversation mode flags independently. Multiple modes can be enabled together.",
    inputSchema: { modes: jsonObject },
  }, async ({ modes }) => {
    const state = await getState(env);
    return { content: [{ type: "text", text: JSON.stringify(await updateConfigPart(env, "modes", { ...state.modes, ...(modes as JsonObject) })) }] };
  });

  server.registerTool("companion_set_boundaries", {
    description: "Set explicit boundary/preferences flags without implicitly changing unrelated modules.",
    inputSchema: { patch: jsonObject },
  }, async ({ patch }) => {
    const state = await getState(env);
    return { content: [{ type: "text", text: JSON.stringify(await updateConfigPart(env, "boundaries", { ...state.boundaries, ...(patch as JsonObject) })) }] };
  });

  server.registerTool("companion_set_preferences", {
    description: "Set user-level Companion preferences such as language and reply length.",
    inputSchema: { patch: jsonObject },
  }, async ({ patch }) => {
    const state = await getState(env);
    return { content: [{ type: "text", text: JSON.stringify(await updateConfigPart(env, "preferences", { ...state.preferences, ...(patch as JsonObject) })) }] };
  });

  server.registerTool("companion_add_memory", {
    description: "Persist a durable Companion memory item.",
    inputSchema: { category: z.string().min(1), content: z.string().min(1), tags: z.array(z.string()).default([]) },
  }, async ({ category, content, tags }) => ({ content: [{ type: "text", text: JSON.stringify(await addMemory(env, category, content, tags)) }] }));

  server.registerTool("companion_search_memory", {
    description: "Search persistent Companion memory using a simple indexed text search.",
    inputSchema: { query: z.string().min(1), limit: z.number().int().min(1).max(50).default(20) },
  }, async ({ query, limit }) => ({ content: [{ type: "text", text: JSON.stringify(await searchMemory(env, query, limit)) }] }));

  server.registerTool("companion_delete_memory", {
    description: "Delete one persistent memory by id.",
    inputSchema: { id: z.number().int().positive() },
  }, async ({ id }) => ({ content: [{ type: "text", text: JSON.stringify(await deleteMemory(env, id)) }] }));

  server.registerTool("companion_get_prompt_context", {
    description: "Return a compact context block for the active Companion rules and relevant persistent memories.",
    inputSchema: { memory_query: z.string().optional(), memory_limit: z.number().int().min(1).max(20).default(10) },
  }, async ({ memory_query, memory_limit }) => {
    const state = await getState(env);
    const memories = memory_query ? await searchMemory(env, memory_query, memory_limit) : [];
    const context = {
      name: state.persona.name,
      persona: state.persona,
      modules: state.modules,
      voice: state.voice,
      modes: state.modes,
      boundaries: state.boundaries,
      preferences: state.preferences,
      memories,
    };
    return { content: [{ type: "text", text: JSON.stringify(context) }] };
  });

  server.registerTool("companion_register_mcp", {
    description: "Register a remote MCP server URL in the Companion Gateway registry. Store the secret in a Worker environment secret and refer to it by name via auth_env_var.",
    inputSchema: { name: z.string().min(1), url: z.string().url(), auth_env_var: z.string().min(1).optional() },
  }, async ({ name, url, auth_env_var }) => ({ content: [{ type: "text", text: JSON.stringify(await registerMcp(env, name, url, auth_env_var)) }] }));

  server.registerTool("companion_list_mcp", {
    description: "List registered external MCP servers and whether they are enabled.",
    inputSchema: {},
  }, async () => ({ content: [{ type: "text", text: JSON.stringify(await listMcp(env)) }] }));

  server.registerTool("companion_remove_mcp", {
    description: "Remove a registered external MCP server from the Companion Gateway registry.",
    inputSchema: { name: z.string().min(1) },
  }, async ({ name }) => ({ content: [{ type: "text", text: JSON.stringify(await removeMcp(env, name)) }] }));

  server.registerTool("companion_mcp_list_tools", {
    description: "Connect to a registered remote Streamable HTTP MCP server and return its available tools.",
    inputSchema: { server_name: z.string().min(1) },
  }, async ({ server_name }) => ({ content: [{ type: "text", text: JSON.stringify(await mcpListTools(env, server_name)) }] }));

  server.registerTool("companion_mcp_call", {
    description: "Call a tool on a registered remote Streamable HTTP MCP server.",
    inputSchema: { server_name: z.string().min(1), tool_name: z.string().min(1), arguments: z.record(z.string(), z.unknown()).default({}) },
  }, async ({ server_name, tool_name, arguments: args }) => ({ content: [{ type: "text", text: JSON.stringify(await mcpCallTool(env, server_name, tool_name, args)) }] }));

  return server;
}

function isAuthorized(request: Request, env: Env) {
  if (!env.COMPANION_TOKEN) return true;
  const auth = request.headers.get("Authorization") ?? "";
  return auth === `Bearer ${env.COMPANION_TOKEN}`;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: env.COMPANION_NAME ?? "Private Companion", endpoint: "/mcp" });
    }
    if (url.pathname !== "/mcp") return new Response("Private Companion MCP. Use /mcp", { status: 404 });
    if (!isAuthorized(request, env)) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const handler = createMcpHandler(() => makeServer(env), { route: "/mcp", legacy: "stateless" });
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
