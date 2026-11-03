# Private Companion — Cloudflare Remote MCP

This is the cloud-first version of the Private Companion. It is a real remote MCP server using Cloudflare Workers + D1, with a `/mcp` Streamable HTTP endpoint and persistent state.

## What is included

- Independent module toggles: no parent/child dependency logic.
- Persona and preferred terms.
- Voice profile state: female, feminine-androgynous, trans-feminine.
- Voice style state: neutral, soft, warm, deep, husky, dominant, submissive-style.
- Voice selection modes: single, alternating, blended, contextual.
- Conversation mode toggles: casual, affectionate, romantic, flirting, teasing, suggestive, intimate, adult_roleplay, sexting, dirty_talk, kink_fetish, power_dynamic, dominant, submissive, switch.
- Optional emotional/psychological context modules: mood, reflection, safe conversation, past experiences, trauma context, boundaries.
- Persistent memory in D1.
- External MCP Gateway registry.
- Basic remote Streamable HTTP MCP list/call support.
- Optional bearer token authentication.

## Important

This is an orchestration layer, not an LLM or TTS model. It stores Companion state and exposes MCP tools. AI/STT/TTS providers can be connected separately.

The configuration contains adult/romantic mode flags, but content generation must still respect the safety boundaries of the model/client using this MCP.

## Cloudflare free-tier reality

Cloudflare Workers Free currently allows 100,000 requests/day. D1 Free currently allows 5 million rows read/day and 100,000 rows written/day. These are service quotas, not a promise of unlimited traffic.

## Dashboard deployment (phone-friendly)

1. Create a Cloudflare account.
2. Create a D1 database named `private-companion-db`.
3. Run the SQL in `migrations/0001_init.sql` against that D1 database (Cloudflare dashboard supports D1 SQL execution).
4. Create a Worker named `private-companion-mcp` and upload/deploy this project through your connected Git provider or Cloudflare's build/deploy flow.
5. Set the D1 binding `COMPANION_DB` to the created database.
6. Optional but recommended: create a Worker secret named `COMPANION_TOKEN`. The server will then require `Authorization: Bearer <token>` on `/mcp`.
7. Cloudflare gives the Worker a `*.workers.dev` HTTPS URL. The MCP endpoint is `/mcp`; health check is `/health`.

## GitHub

GitHub is for source/version control. It is not the runtime. Cloudflare is the runtime.

## Future extensions

- OAuth for MCP clients.
- Rich web control panel.
- Provider adapters for LLM/STT/TTS.
- Better semantic memory using a vector database.
- More complete MCP client session handling for stateful third-party MCP servers.
