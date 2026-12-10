# Metabase no Campus Participativo

O Metabase fornece os dashboards analíticos incorporados na interface administrativa. O backend assina tokens de guest embedding válidos por dez minutos; apenas administradores da aplicação podem solicitá-los. O Angular renova o token enquanto a página está aberta.

## Iniciar

1. Preencha `.env` com valores aleatórios e exclusivos para `METABASE_DB_PASSWORD`, `METABASE_SESSION_SECRET_KEY` e `METABASE_ENCRYPTION_SECRET_KEY` (esta última em Base64). Execute `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build`.
2. Abra `http://localhost:3000` e crie o primeiro administrador do Metabase. Salve o email e a senha em `METABASE_ADMIN_EMAIL` e `METABASE_ADMIN_PASSWORD` no `.env` local. Essa conta é separada da conta administrativa da aplicação.
3. Crie no PostgreSQL da aplicação um usuário exclusivo de leitura e salve sua senha em `METABASE_READER_PASSWORD` no `.env` local:

```sql
CREATE ROLE metabase_reader LOGIN PASSWORD '<senha-exclusiva>';
GRANT CONNECT ON DATABASE campus_participativo TO metabase_reader;
GRANT USAGE ON SCHEMA public TO metabase_reader;
GRANT SELECT ON vw_analytics_occurrences,
                vw_analytics_occurrences_by_situation,
                vw_analytics_occurrences_by_location,
                vw_analytics_occurrences_by_hour TO metabase_reader;
```

4. Em **Admin > Databases** no Metabase, conecte `postgres:5432/campus_participativo` com `metabase_reader` e dê à conexão o nome **Campus Participativo**. Restrinja o acesso a esse banco e à coleção aos administradores do Metabase.
5. Execute `./scripts/bootstrap-metabase.ps1` no PowerShell. O script cria ou atualiza dois dashboards: cinco gráficos para ocorrências em aberto e cinco para resolvidas. Ele grava `METABASE_DASHBOARD_ID`, `METABASE_RESOLVED_DASHBOARD_ID` e `METABASE_EMBEDDING_SECRET` no `.env`. Pode ser executado novamente após alterações no script.
6. Recrie os serviços para aplicar as variáveis: `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --no-deps --force-recreate metabase backend`. Abra `http://localhost:8081` e entre como administrador da aplicação.

O seletor **Em aberto / Resolvidas** da página Angular troca os indicadores, a lista recente e o dashboard incorporado. O painel de ocorrências em aberto mostra distribuição por situação, local, departamento, turno e horário do registro. O painel de resolvidas mostra faixas de tempo de resolução, tempo médio por situação e local, quantidade resolvida por semana e **evolução semanal do tempo médio de resolução**. As consultas de cada painel restringem o status diretamente no SQL; o backend assina um token para o ID do painel correspondente.

O detalhamento dos registros fica na lista paginada de ocorrências recentes da página Angular, com 20 registros por página; o Metabase apresenta apenas gráficos agregados.

Os gráficos seguem [as diretrizes de design do dashboard](DASHBOARD_DESIGN.md): títulos descritivos, barras horizontais para rankings de até 10 categorias, colunas para horas, turnos e contagens semanais, e linha para a evolução semanal do tempo médio. A página Angular oferece tabelas com os dados agregados completos, incluindo as quatro análises de resolução. Depois de atualizar o script, execute novamente `./scripts/bootstrap-metabase.ps1` para aplicar as perguntas e posições aos painéis existentes. A mudança preserva os IDs dos cards antigos quando eles são encontrados pelo nome anterior.

O seletor de período oferece **todo o histórico**, **7**, **30** ou **90 dias**, considerando a data de registro das ocorrências em aberto e a data de resolução das resolvidas. O mesmo período filtra os indicadores, a lista paginada e todas as perguntas do Metabase. O backend inclui `days` como parâmetro bloqueado no token assinado do dashboard, impedindo que o navegador altere isoladamente o recorte dos gráficos. Os valores `0`, `7`, `30` e `90` correspondem às opções da interface; `0` representa todo o histórico. Na visão de resolvidas, média, mediana e percentual concluído em até 24 horas são calculados sobre todas as ocorrências resolvidas do período. Filtros de situação e local ainda não estão configurados.

Após atualizar uma instalação existente, execute novamente o bootstrap e recrie os serviços `metabase` e `backend` para aplicar os dois IDs e os painéis atualizados. Sem `METABASE_RESOLVED_DASHBOARD_ID`, a visão de resolvidas ainda mostra as métricas da API, mas informa que os gráficos não estão configurados.

Para preencher os gráficos em desenvolvimento, execute no PowerShell:

```powershell
Get-Content -LiteralPath scripts/seed-dashboard-dev.sql -Raw | docker compose -f docker-compose.yml -f docker-compose.dev.yml exec -T postgres psql -v ON_ERROR_STOP=1 -U campus_admin -d campus_participativo
```

O script adiciona 72 ocorrências identificadas como `DEMO`, com horários, locais, situações, estados, interações e tempos de resolução variados. Ele é idempotente, atualiza os tempos de resolução dos registros `DEMO` já existentes e não deve ser executado no banco de produção.

As views ativas são `vw_analytics_*`. A migração V2 mantém seu nome histórico para preservar os checksums do Flyway; a V5 cria as novas views e remove as antigas.

## Produção e segurança

Em produção, defina `METABASE_PROD_URL=https://<domínio-do-frontend>:3001` e use o perfil Compose de produção. O Nginx atende Metabase na porta HTTPS 3001 com o certificado TLS do frontend. Configure no Metabase a origem HTTPS do frontend para incorporação. Não habilite links públicos.

O Metabase usa uma origem própria porque sua interface não oferece suporte oficial a um subcaminho como `/metabase`. O backend mantém a chave de assinatura e emite tokens em `POST /api/v1/analytics/metabase/token`; a chave nunca é enviada ao navegador. O token identifica apenas o dashboard do status solicitado e bloqueia o período; cada pergunta também restringe seu próprio status. Um token emitido permanece válido até expirar, mesmo após logout. Faça backup do volume `metabase_data` e do banco da aplicação.
