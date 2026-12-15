# Campus Participativo — Módulo Administrativo

Versão: 0.1.0

Sistema web para configurar o contexto organizacional do Campus Participativo e apoiar gestores na análise de ocorrências de desperdício de energia. Este repositório implementa **o módulo administrativo** descrito no TCC e também inclui uma tela mock do aplicativo de ocorrências para validar o fluxo ponta a ponta.

O aplicativo móvel completo de registro de ocorrências ainda não faz parte do projeto, mas o banco, a API analítica e os endpoints de criação de ocorrência já estão preparados para essa integração.

## Funcionalidades

- Autenticação administrativa por senha e MFA/TOTP, com JWT revogável de até 1 dia;
- CRUD de usuários, departamentos, locais e situações de desperdício;
- proteção do administrador bootstrap contra edição, remoção e reset de MFA;
- preservação das interações históricas: usuários que interagiram com ocorrências podem ser desativados, mas não excluídos;
- perfis `ROLE_ADMIN` (painel web) e `ROLE_USER` (cadastro para o app de ocorrências, sem acesso ao painel);
- estrutura de ocorrências e interações para integração com o app móvel;
- endpoint autenticado para registrar ocorrências;
- views PostgreSQL e consultas REST para análise;
- dashboards Metabase incorporados com tokens assinados pelo backend;
- Swagger/OpenAPI, migrations Flyway e tratamento padronizado de erros;
- auditoria administrativa imutável e consultável pela interface;
- interface Angular responsiva com Material, formulários reativos e lazy loading.

## Tecnologias

- Backend: Java 21, Spring Boot 3.5, Spring Data JPA, Spring Security, Maven, Flyway;
- banco: PostgreSQL 17;
- frontend: Angular 22, TypeScript 6, Angular Material e RxJS;
- BI: Metabase;
- execução: Docker Compose e Nginx.

## Arquitetura

```text
Angular/Nginx ──JWT──> Spring Boot ──JPA──> PostgreSQL
       │                  │                    │
       └── guest embed ──> Metabase <── PostgreSQL ── views vw_analytics_*
                                            ▲
                                  futuro aplicativo móvel
```

O backend segue as camadas `controller`, `service`, `repository`, `entity`, `dto`, `mapper`, `security`, `config` e `exception`. Mais detalhes estão em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e [docs/METABASE.md](docs/METABASE.md).

As fontes Mermaid dos diagramas e as instruções para gerar as imagens estão em [docs/DIAGRAMS.md](docs/DIAGRAMS.md).

O inventário de dados pessoais, as medidas técnicas e as decisões institucionais necessárias para a LGPD estão em [docs/LGPD.md](docs/LGPD.md).

Para contribuir, consulte [CONTRIBUTING.md](CONTRIBUTING.md). Assistentes de código devem seguir também [AGENTS.md](AGENTS.md).

## Execução de desenvolvimento com Docker

Pré-requisito: Docker Desktop com Docker Compose.

1. Copie `.env.example` para `.env`.
2. Substitua todas as credenciais, `JWT_SECRET` e `MFA_ENCRYPTION_KEY`. Os dois segredos devem ser aleatórios e ter no mínimo 32 bytes; a senha inicial deve ter no mínimo 12 caracteres.
3. Gere uma chave Base32 aleatória para `ADMIN_INITIAL_MFA_SECRET`, por exemplo: `python -c "import base64,os; print(base64.b32encode(os.urandom(20)).decode())"`.
4. Cadastre essa chave manualmente no aplicativo autenticador usando o emissor `Campus Participativo` e o e-mail do administrador.
5. Execute:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

6. Acesse a aplicação em `http://localhost:8081`.

O ambiente de desenvolvimento usa hot reload para frontend e backend. O frontend roda com `ng serve` dentro do container e o backend sobe com um entrypoint que recompila mudanças em Java e reinicia o Spring Boot automaticamente.

O arquivo Compose base não publica portas. Isso evita exposição acidental do backend e exige a escolha explícita entre o perfil de desenvolvimento e o de produção.

## Execução de produção com HTTPS

Configure em `.env` caminhos para um certificado e uma chave TLS válidos por meio de `TLS_CERT_PATH` e `TLS_KEY_PATH`. Em seguida execute:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d
```

O perfil de produção publica apenas o Nginx nas portas 80/443, redireciona HTTP para HTTPS, habilita HSTS e não expõe o backend nem o PostgreSQL. Swagger/OpenAPI também ficam desabilitados.

O administrador inicial é criado somente quando e-mail, senha e segredo MFA estão configurados. A inicialização é idempotente e não sobrescreve usuários existentes. Novos administradores recebem uma chave MFA exibida uma única vez após a criação ou redefinição. O usuário bootstrap é marcado no banco e não pode ser editado, removido nem ter o MFA redefinido pela interface ou pela API.

## Execução para desenvolvimento

### Backend

Pré-requisitos: PostgreSQL 17, JDK 21+ e Maven 3.9+.

```bash
cd backend
mvn spring-boot:run
```

Variáveis obrigatórias: `DB_PASSWORD`, `JWT_SECRET` e `MFA_ENCRYPTION_KEY`. Para o primeiro acesso, configure também `ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD` e `ADMIN_INITIAL_MFA_SECRET`. Swagger: `http://localhost:8080/swagger-ui.html`; saúde: `http://localhost:8080/actuator/health`.

### Frontend

Pré-requisito recomendado: Node.js 24 LTS.

```bash
cd frontend
npm ci
npm start
```

O servidor Angular usa `proxy.conf.json` e encaminha `/api` para `http://localhost:8080`.

## API

Prefixo: `/api/v1`.

| Método e rota | Uso |
|---|---|
| `POST /auth/login` | Autenticação com senha + TOTP e emissão do JWT |
| `POST /auth/logout` | Revogar os JWTs atuais do usuário |
| `GET/POST /departments` | Listar e cadastrar departamentos |
| `GET/PUT/DELETE /departments/{id}` | Consultar, editar e excluir departamento |
| `GET/POST /locations` | Listar e cadastrar locais |
| `GET/PUT/DELETE /locations/{id}` | Consultar, editar e excluir local |
| `GET/POST /situations` | Listar e cadastrar situações |
| `GET/PUT/DELETE /situations/{id}` | Consultar, editar e excluir situação |
| `GET/POST /users` | Listar e cadastrar usuários |
| `GET/PUT/DELETE /users/{id}` | Consultar, editar e excluir usuário |
| `POST /users/{id}/mfa/reset` | Revogar tokens e gerar novo segredo MFA |
| `GET /users/roles` | Listar permissões disponíveis |
| `GET /audit-logs` | Consultar trilha de auditoria imutável |
| `GET /analytics/dashboard?status=OPEN` | Dados analíticos de ocorrências abertas |
| `GET /analytics/dashboard?status=RESOLVED` | Dados analíticos de ocorrências resolvidas |
| `GET /analytics/recent?status=RESOLVED&page=0&size=20&days=30` | Página de registros recentes no status e período escolhidos |
| `GET /analytics/metabase/config` | Configuração de incorporação do Metabase |
| `POST /analytics/metabase/token` | Token de curta duração para o dashboard do status solicitado |
| `POST /occurrences` | Registrar nova ocorrência autenticada |
| `POST /occurrences/{id}/resolve` | Marcar ocorrência aberta como resolvida |
| `PUT /occurrences/{id}/evaluation` | Confirmar ou negar ocorrência; altera a avaliação anterior do mesmo usuário |

Exceto login, todas as rotas atuais exigem `Authorization: Bearer <token>` e `ROLE_ADMIN`. O perfil `ROLE_USER` pode ser cadastrado por administradores, mas não recebe token no login deste módulo. Credenciais inválidas e perfil sem acesso ao painel recebem a mesma resposta genérica. Listagens aceitam `page` (iniciando em 0) e `size` (de 1 a 100) e retornam `content`, `totalElements` e dados da página. Departamentos, locais, situações e usuários também aceitam `search` para buscar em todos os registros antes da paginação. A busca cobre sigla e nome de departamento; nome do local e sigla do departamento; nome e categoria da situação; nome, e-mail, cargo e sigla do departamento do usuário.

Os cadastros exibem 20, 50 ou 100 registros por página. Os seletores dos formulários percorrem todas as páginas dos catálogos para incluir opções além das primeiras 100.

## App de ocorrências

Há uma tela mock em `/app-ocorrencias` para simular o aplicativo de reportes. Ela consome dados reais do backend:

- `GET /api/v1/analytics/dashboard`
- `GET /api/v1/analytics/recent?status=OPEN&page=0&size=20`
- `GET /api/v1/situations`
- `GET /api/v1/locations`
- `POST /api/v1/occurrences`
- `POST /api/v1/occurrences/{id}/resolve`
- `PUT /api/v1/occurrences/{id}/evaluation` com `{"type":"CONFIRM"}` ou `{"type":"DENY"}`

Essa tela permite registrar, resolver e avaliar ocorrências usando os mesmos contratos da API. Cada conta administrativa pode manter uma avaliação por ocorrência e alterá-la; a lista mostra os totais de confirmações e negações. A lista de ocorrências recentes usa paginação de 20 registros no servidor. O mock continua dentro do painel administrativo; o futuro app de usuários precisa de autenticação e autorização próprias.

## Metabase

O Angular incorpora dois dashboards Metabase, um para ocorrências em aberto e outro para resolvidas. As consultas dos gráficos e das tabelas de dados partem da view `vw_analytics_occurrences`.
As regras de apresentação, acessibilidade e contexto dos indicadores estão em [docs/DASHBOARD_DESIGN.md](docs/DASHBOARD_DESIGN.md).
Os critérios de usabilidade, paleta, contraste e revisão por teclado estão em [docs/UX_UI_ACCESSIBILITY.md](docs/UX_UI_ACCESSIBILITY.md). Para verificar as cores, execute `cd frontend && npm run check:contrast`.

O seletor de período oferece todo o histórico ou os últimos 7, 30 e 90 dias. Ele filtra os indicadores do recorte, gráficos e registros; a visão de resolvidas inclui a evolução semanal do tempo médio de resolução.
Na visão de abertas, o período seleciona registros ainda abertos pela data de registro. Um bloco separado mostra o estoque completo de pendências, sua idade mediana e quantas têm mais de sete dias, sem aplicar o período. A tabela de novos registros por semana inclui ambos os status e segue a data de registro.
As listas de ocorrências e resoluções recentes são paginadas no servidor, com 20 registros por página.

Defina `METABASE_URL`, `METABASE_DASHBOARD_ID`, `METABASE_RESOLVED_DASHBOARD_ID` e `METABASE_EMBEDDING_SECRET` para incorporar os painéis de ocorrências em aberto e resolvidas. Use guest embedding assinado, sem links públicos. Consulte [docs/METABASE.md](docs/METABASE.md).

## Segurança

- senhas armazenadas exclusivamente com BCrypt (custo 12);
- MFA/TOTP obrigatório para administradores; segredos MFA cifrados com AES-GCM;
- bloqueio progressivo por conta e IP, complementado por rate limiting no Nginx;
- JWT de até 30 minutos com `issuer`, `audience`, `jti`, versão e revogação no logout ou em alterações sensíveis;
- ao expirar o JWT, o painel remove a sessão local e retorna à tela de login, inclusive após recarregar a página;
- API stateless e token enviado no header;
- CORS restrito às origens configuradas;
- Bean Validation, queries parametrizadas por JPA e constraints no PostgreSQL;
- CSP e headers defensivos no Nginx;
- trilha de auditoria append-only protegida por triggers no PostgreSQL;
- proteção contra remoção/desativação do próprio usuário e do último administrador ativo;
- paginação, body máximo de 64 KiB, timeouts e limites de CPU, memória e processos;
- imagens de runtime fixadas por digest e contêineres com filesystem somente leitura quando aplicável;
- erros internos sem stack trace na resposta.

Em produção, use o perfil HTTPS, cofre de segredos e backup dos bancos da aplicação e do Metabase. O limitador interno de login é local à instância; uma implantação horizontal deve substituí-lo por um estado compartilhado, como Redis.

## Migrações de integridade

A V6 impede a exclusão de usuários com interações históricas. A V7 cria índices únicos sem diferenciar maiúsculas de minúsculas para nomes de locais dentro de um departamento e para pares de nome/categoria de situações. Antes de aplicar a V7 a um banco existente, verifique duplicatas equivalentes:

```sql
SELECT department_id, lower(name), count(*)
FROM locations
GROUP BY department_id, lower(name)
HAVING count(*) > 1;

SELECT lower(name), lower(category), count(*)
FROM situations
GROUP BY lower(name), lower(category)
HAVING count(*) > 1;
```

Se houver resultados, concilie os registros e seus vínculos antes de reiniciar o backend. A migração falha sem alterar os dados quando encontra duplicatas; ela não escolhe um registro para excluir automaticamente.

## Testes e build

```bash
cd backend && mvn test
cd frontend && npm run build
```

O teste de integração da auditoria usa um PostgreSQL temporário via Testcontainers:

```bash
cd backend && mvn verify -Pintegration
```

No Docker Desktop 29 com PowerShell, caso o Testcontainers não detecte a API Docker, execute:

```powershell
$env:DOCKER_HOST='npipe:////./pipe/dockerDesktopLinuxEngine'
mvn verify -Pintegration '-Dapi.version=1.44'
```

Verificações adicionais disponíveis:

```bash
cd backend && mvn verify -Psecurity
cd frontend && npm audit --omit=dev && npm run sbom
```

O pipeline em `.github/workflows/security.yml` executa testes, auditoria das dependências de produção do frontend, geração de SBOM e baseline DAST com OWASP ZAP. A análise de dependências do backend com OWASP Dependency-Check fica disponível para execução manual e não exige um secret no CI. Consulte [docs/CI_SECURITY_CHECKS.md](docs/CI_SECURITY_CHECKS.md) e [docs/SECURITY_OWASP_REPORT.md](docs/SECURITY_OWASP_REPORT.md).
