# Chocolates Patrone · Desde 1913

Experiência interativa de scrollytelling editorial para a **Fábrica de Chocolates Patrone** (Petrópolis, RJ — fundada em 1913).

## Estrutura
- `index.html`, `style.css`, `script.js` — Experiência em tela cheia em HTML, CSS e JS puros (sem dependências externas).
- `assets/cena1.jpg` a `cena5.jpg` — 5 cenas ilustradas 2.5D em 2K (gravura / *ligne claire*).
- `assets/transicao1.mp4` a `transicao4.mp4` — 4 vídeos de transição (*Frames to Video*) conectando cada cena.
- `server.mjs` — Servidor local Node.js com suporte a `HTTP 206 Partial Content` (Range requests) para reprodução de vídeo em desktop, iPad e celular.

## Como rodar localmente
```bash
node server.mjs
```
Acesse `http://localhost:5173/` no computador ou `http://<IP-LOCAL>:5173/` na mesma rede Wi-Fi.
