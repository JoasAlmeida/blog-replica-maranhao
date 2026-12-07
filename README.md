# blog-replica-maranhao

Replica no **centrodoguilherme.com** as notícias dos principais blogs do Maranhão, sempre com crédito e link para a matéria original.

É separado do `blogautomatic` (que continua igual). Usa a mesma stack: Node, RSS, Firestore, WordPress REST API e GitHub Actions.

## Como funciona

```
RSS dos blogs -> filtro (só notícias recentes, sem publieditorial)
  -> trava 1: link já processado? (Firestore, coleção própria)
  -> trava 2: mesma pauta já veio de outro blog? (título parecido nas últimas 48h)
  -> monta o post (trecho ou reescrita) + crédito com link
  -> trava 3: o link original já está em algum post do WordPress?
  -> envia ao WordPress (publica direto; use WP_STATUS=draft para rascunho)
```

Roda a cada 30 minutos (minutos 15 e 45, para não coincidir com o blogautomatic).

## Fontes

Lista em `src/sources.js`. Ativas (feed testado em 07/12/2026): Gilberto Léda, Neto Ferreira, Marco Aurélio D'Eça, Clodoaldo Corrêa, Diego Emir, Atual7, O Imparcial.
Desligadas até conferir o feed: Luís Cardoso, John Cutrim, Jorge Aragão.

## Modos

| `MODE` | O que vai no post |
|---|---|
| `trecho` | Título original, primeiros parágrafos (até ~600 caracteres) e "Leia a matéria completa no Blog X". Não usa IA. |
| `reescrita` (padrão) | Claude reescreve a notícia com as regras de estilo do blog. Precisa de `ANTHROPIC_API_KEY`. |

Os dois terminam com: **Fonte:** Blog X (por autor), com link para a matéria.

`WP_STATUS=publish` (padrão no Actions) publica direto. `WP_STATUS=draft` salva como rascunho.
Toda matéria sai com a imagem destacada da original (do feed ou da og:image da página). Sem imagem, não publica. Para posts antigos sem imagem: Actions, "Colocar imagem em posts antigos".

## Testar

```bash
npm install
npm test          # testes offline
cp .env.example .env
npm run dry       # lê os feeds reais e mostra o que seria publicado, sem enviar nada
```

Sem `FIREBASE_SERVICE_ACCOUNT`, o controle de duplicatas fica em `.state/processados.json`.

## Produção (GitHub Actions)

Secrets: `WP_URL`, `WP_USER`, `WP_APP_PASSWORD`, `FIREBASE_SERVICE_ACCOUNT`, `ANTHROPIC_API_KEY` (só para reescrita).
Variables (opcionais): `MODE`, `WP_STATUS`, `WP_CATEGORY`, `MAX_PER_RUN`, `USE_SOURCE_IMAGE`, `DRY_RUN`.

Pode reaproveitar a mesma Senha de Aplicativo e o mesmo Firebase do blogautomatic. A coleção do Firestore é outra (`blogs_ma_replicados`).

Execução manual: aba Actions, "Replicar blogs do Maranhao", Run workflow (vem com simulação ligada).
