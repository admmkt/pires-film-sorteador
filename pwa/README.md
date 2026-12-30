# Sorteador para celular (PWA)

Versão web instalável do Pires Film Sorteador, com os mesmos filtros e regras do app de Windows (1.0.6).

- `public/`: o app.
- `worker.js`: Worker do Cloudflare que serve o app, guarda a chave do TMDB e consulta o JustWatch.

## Rodar no computador

Crie `.dev.vars` com `TMDB_KEY=sua-chave` (não vai para o repositório) e rode `npx wrangler dev`.

## Publicar

```
npx wrangler deploy
npx wrangler secret put TMDB_KEY
```
