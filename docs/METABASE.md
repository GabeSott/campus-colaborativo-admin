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

Os gráficos seguem [as diretrizes de design do dashboard](DASHBOARD_DESIGN.md): títulos descritivos, barras horizontais para rankings de até 10 categorias, colunas para horas, turnos e contagens semanais, e linha para a evolução semanal do tempo médio. A página Angular oferece tabelas com os dados agregados completos, incluindo as quatro análises de resolução. Execute novamente `./scripts/bootstrap-metabase.ps1` após atualizar o script para aplicar as perguntas e posições aos painéis.

O seletor de período oferece **todo o histórico**, **7**, **30** ou **90 dias**, considerando a data de registro das ocorrências em aberto e a data de resolução das resolvidas. Ele filtra os indicadores do recorte, a lista paginada e todas as perguntas do Metabase; a análise separada do estoque completo de pendências não segue o período. O backend inclui `days` como parâmetro bloqueado no token assinado do dashboard, impedindo que o navegador altere isoladamente o recorte dos gráficos. Os valores `0`, `7`, `30` e `90` correspondem às opções da interface; `0` representa todo o histórico. Na visão de resolvidas, média, mediana e percentual concluído em até 24 horas são calculados sobre todas as ocorrências resolvidas do período. Filtros de situação e local ainda não estão configurados.

### Definições dos indicadores

- **Ocorrências em aberto no período:** registros com `status = OPEN` e `reported_at` dentro da janela móvel escolhida. Esse número descreve registros recentes ainda pendentes; pendências mais antigas ficam fora da janela, mas entram no estoque completo abaixo.
- **Estoque completo em aberto:** todos os registros com `status = OPEN`, independentemente do seletor de período. A idade de cada registro é o tempo entre `reported_at` e o instante da consulta. A mediana é o percentil 50 dessas idades; “mais de 7 dias” conta idades estritamente superiores a sete dias. Essas idades não medem há quanto tempo o desperdício físico ocorre.
- **Novos registros por semana:** contagem por semana local de `reported_at`, incluindo os status `OPEN` e `RESOLVED`, dentro da janela escolhida. A tabela na visão de abertas é uma análise de fluxo distinta do estoque aberto.
- **Tempo até resolução registrada:** `resolved_at - reported_at`, apenas para casos `RESOLVED` cuja data de resolução esteja na janela. Média é a média aritmética; mediana é `PERCENTILE_CONT(0.5)`. A medida descreve o tempo até o encerramento registrado, sem comprovar quando o desperdício terminou fisicamente.
- **Até 24 horas:** número de resolvidas com duração `<= 86400` segundos dividido pelo total de resolvidas na janela. O percentual é arredondado para inteiro na interface; 24 horas é uma faixa descritiva, não uma meta ou SLA documentado.
- **Faixas de duração:** menos de 1 hora; de 1 a menos de 4 horas; de 4 a menos de 24 horas; de 1 a menos de 3 dias; 3 dias ou mais. Os limites inferiores após a primeira faixa são inclusivos. Cada caso resolvido pertence a exatamente uma faixa.
- **Médias por situação e local:** média aritmética da duração dos casos resolvidos na janela, acompanhada do número de casos na tabela da aplicação e no rótulo dos rankings do Metabase. Médias de grupos pequenos exigem cautela; a ordenação não implica causa.
- **Séries semanais de resolvidas:** agrupamento pela semana da data de resolução em `America/Manaus`; a média semanal inclui somente os casos resolvidos nessa semana. A tabela da aplicação informa também o número de casos. Semanas sem casos não são estimadas e a primeira/última semana de um período podem ser parciais.

O cartão de total usa a contagem da mesma população da lista paginada. As consultas da API e do Metabase calculam a janela em momentos diferentes; registros exatamente na fronteira ou modificados entre requisições podem causar diferenças transitórias. Datas da lista são exibidas no fuso `America/Manaus`.

O Metabase só é considerado configurado quando os IDs dos painéis de ocorrências em aberto e resolvidas estão presentes. Após executar o bootstrap, recrie os serviços `metabase` e `backend` para aplicar os dois IDs.

Para preencher os gráficos em desenvolvimento, execute no PowerShell:

```powershell
Get-Content -LiteralPath scripts/seed-dashboard-dev.sql -Raw | docker compose -f docker-compose.yml -f docker-compose.dev.yml exec -T postgres psql -v ON_ERROR_STOP=1 -U campus_admin -d campus_participativo
```

O script adiciona 72 ocorrências identificadas como `DEMO`, com horários, locais, situações, estados, interações e tempos de resolução variados. Ele é idempotente, atualiza os tempos de resolução dos registros `DEMO` já existentes e não deve ser executado no banco de produção.

A migração V2 cria as views `vw_analytics_*` diretamente em uma instalação nova. Esta linha de base exige um banco PostgreSQL novo; não a aplique a um banco que já executou outra sequência de migrações Flyway.

## Produção e segurança

Em produção, defina `METABASE_PROD_URL=https://<domínio-do-frontend>:3001` e use o perfil Compose de produção. O Nginx atende Metabase na porta HTTPS 3001 com o certificado TLS do frontend. Configure no Metabase a origem HTTPS do frontend para incorporação. Não habilite links públicos.

O Metabase usa uma origem própria porque sua interface não oferece suporte oficial a um subcaminho como `/metabase`. O backend mantém a chave de assinatura e emite tokens em `POST /api/v1/analytics/metabase/token`; a chave nunca é enviada ao navegador. O token identifica apenas o dashboard do status solicitado e bloqueia o período; cada pergunta também restringe seu próprio status. Um token emitido permanece válido até expirar, mesmo após logout. Faça backup do volume `metabase_data` e do banco da aplicação.
