# Implementation scope

This package is the consolidated Companion implementation rather than a starter shell.

Implemented in this release:
- persistent settings and memory
- persona/preferences
- independent module switches
- voice profiles/styles and voice mode configuration
- model provider/model ID configuration
- remote MCP registry and MCP tool proxy
- Streamable HTTP `/mcp`
- `/health`
- mobile-friendly root control panel

Provider API credentials are intentionally not hard-coded. They should be supplied through Cloudflare Worker secrets when actual model/TTS provider calls are enabled.
