# Telefon üzerinden en kısa kurulum

Aşağıdaki yol telefon tarayıcısından yapılacak şekilde düşünülmüştür. Kod çalıştırmak için Termux gerekmez; Cloudflare/GitHub tarafı cloud'da çalışır.

## A. GitHub

- GitHub'da boş bir repository oluştur: `private-companion-mcp`
- Bu klasördeki tüm dosyaları repo'ya yükle.

## B. Cloudflare

- Cloudflare Dashboard -> Workers & Pages -> Create.
- GitHub repository'ni bağla.
- Worker adını `private-companion-mcp` yap.
- Build/deploy ayarlarında Wrangler projesini kullan.
- D1 Databases -> Create database -> `private-companion-db`.
- `migrations/0001_init.sql` içeriğini D1 console'da çalıştır.
- Worker settings -> Bindings -> D1 Database -> binding name `COMPANION_DB`.
- Worker settings -> Variables and Secrets -> Secret `COMPANION_TOKEN` eklemek isteğe bağlıdır; kişisel kullanım için önerilir.

## C. Son URL

Cloudflare'ın verdiği URL örneğin:
`https://private-companion-mcp.<subdomain>.workers.dev`

MCP:
`https://private-companion-mcp.<subdomain>.workers.dev/mcp`

Health:
`https://private-companion-mcp.<subdomain>.workers.dev/health`
