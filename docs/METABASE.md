# Metabase no Campus Participativo

O Metabase fornece o dashboard analítico incorporado na interface administrativa. O backend assina tokens de guest embedding válidos por dez minutos; apenas administradores da aplicação podem solicitá-los. O Angular renova o token enquanto a página está aberta.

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
5. Execute `./scripts/bootstrap-metabase.ps1` no PowerShell. O script cria ou atualiza 14 gráficos em três abas, publica o dashboard para guest embedding e grava `METABASE_DASHBOARD_ID` e `METABASE_EMBEDDING_SECRET` no `.env`. Pode ser executado novamente após alterações no script.
6. Recrie os serviços para aplicar as variáveis: `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --no-deps --force-recreate metabase backend`. Abra `http://localhost:8081` e entre como administrador da aplicação.

O dashboard inclui visão geral, detalhamento operacional e efetividade da resolução. O filtro **Não resolvidas / Resolvidas** da página Angular filtra a lista recente e os gráficos de visão geral e detalhamento. O backend inclui o status escolhido no token assinado do Metabase, que aplica o filtro bloqueado às perguntas conectadas. A aba de efetividade sempre considera ocorrências resolvidas. Filtros de período, situação e local ainda não estão configurados.

Para preencher os gráficos em desenvolvimento, execute no PowerShell:

```powershell
Get-Content -LiteralPath scripts/seed-dashboard-dev.sql -Raw | docker compose -f docker-compose.yml -f docker-compose.dev.yml exec -T postgres psql -v ON_ERROR_STOP=1 -U campus_admin -d campus_participativo
```

O script adiciona 72 ocorrências identificadas como `DEMO`, com horários, locais, situações, estados e interações variados. Ele é idempotente e não deve ser executado no banco de produção.

As views ativas são `vw_analytics_*`. A migração V2 mantém seu nome histórico para preservar os checksums do Flyway; a V5 cria as novas views e remove as antigas.

## Produção e segurança

Em produção, defina `METABASE_PROD_URL=https://<domínio-do-frontend>:3001` e use o perfil Compose de produção. O Nginx atende Metabase na porta HTTPS 3001 com o certificado TLS do frontend. Configure no Metabase a origem HTTPS do frontend para incorporação. Não habilite links públicos.

O Metabase usa uma origem própria porque sua interface não oferece suporte oficial a um subcaminho como `/metabase`. O backend mantém a chave de assinatura e emite tokens em `POST /api/v1/analytics/metabase/token`; a chave nunca é enviada ao navegador. Um token emitido permanece válido até expirar, mesmo após logout. Faça backup do volume `metabase_data` e do banco da aplicação.
