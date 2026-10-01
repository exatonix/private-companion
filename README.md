# Private Companion

Cloudflare Worker + D1 implementation of the private Companion core.

Includes:
- persona and preferences
- persistent D1 memory
- model/voice provider configuration
- independent conversation-module toggles
- voice profiles and styles
- remote MCP registry and tool proxy
- MCP Streamable HTTP endpoint at `/mcp`
- mobile-friendly settings page at `/`

Adult-module toggles are configuration switches; they do not authorize generation of graphic sexual content.

Deploy:
1. Set the real D1 `database_id` in `wrangler.jsonc`.
2. Apply `migrations/0001_init.sql` to the D1 database.
3. Push the repository to GitHub; Cloudflare Builds can deploy it automatically.
