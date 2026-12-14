# Arquitetura

## Limites de escopo

Este monorepo contém o módulo administrativo. O futuro aplicativo móvel será outro cliente da plataforma e deverá escrever ocorrências e interações por endpoints próprios, protegidos por perfis diferentes. Nenhuma tela ou operação de registro móvel foi implementada aqui.

As tabelas `occurrences` e `occurrence_interactions` são parte do contrato de integração porque os indicadores administrativos dependem desses dados. No estado atual, o módulo administrativo somente os consulta pela camada analítica.

## Backend

- `controller`: contrato HTTP, validação e códigos de resposta;
- `service`: regras de negócio e limites transacionais;
- `repository`: persistência JPA e consultas parametrizadas;
- `entity`: modelo relacional;
- `dto`: contratos externos sem exposição de entidades;
- `mapper`: conversão entre entidades e DTOs;
- `security`: identidade, filtro JWT e carregamento de usuário;
- `config`: segurança, OpenAPI e bootstrap opcional;
- `exception`: erros de domínio e resposta centralizada.

Controllers não acessam repositories. Senhas nunca são retornadas pelos DTOs. Relacionamentos são resolvidos na camada de serviço para assegurar a existência das referências.

## Modelo de dados

```text
departments 1 ─── N users
      │
      └────── 1 ─── N locations 1 ─── N occurrences N ─── 1 situations
                                      │
                                      └──── 1 ─── N occurrence_interactions N ─── 1 users

audit_logs (append-only) ─── ator/entidade armazenados como identificadores históricos
```

Exclusões usam `RESTRICT` para dados organizacionais referenciados. Interações são removidas com a ocorrência e o autor pode ser anonimizado com `SET NULL`. Constraints validam status, turno, resolução e unicidade de interação por usuário.

## Segurança

O login autentica por e-mail, senha BCrypt e TOTP. Falhas recebem atraso progressivo e bloqueio temporário por conta e IP; o Nginx adiciona rate limiting de borda. O segredo TOTP é cifrado com AES-GCM e sua chave não fica no banco.

O JWT administrativo expira após 1 dia por padrão (configurável até 1440 minutos), com `issuer`, `audience`, `jti` e versão por usuário. O filtro valida assinatura, claims, expiração, usuário ativo, versão e permissões atuais carregadas do banco a cada requisição. Logout, redefinição MFA, troca de senha, e-mail, perfil ou estado incrementam a versão e invalidam tokens anteriores.

As operações administrativas e eventos de autenticação alimentam `audit_logs`. Triggers PostgreSQL impedem `UPDATE` e `DELETE`, preservando o histórico mesmo após a exclusão de um usuário. A regra de negócio impede autoexclusão, autodesativação e remoção do último administrador ativo.

O registro de auditoria administrativa participa da transação da operação: uma alteração revertida não deixa um evento de sucesso. Eventos de autenticação usam transação independente para registrar também tentativas malsucedidas.

Os perfis são `ROLE_ADMIN` e `ROLE_USER`. Só administradores podem entrar no painel e usar a API atual. `ROLE_USER` identifica contas do futuro app de ocorrências; mesmo com senha e MFA válidos, o login administrativo devolve a mesma falha genérica de credenciais. A migração V5 amplia a constraint do banco sem alterar migrações já aplicadas. Rotas do futuro app devem usar autorização própria.

## Frontend

A aplicação usa componentes standalone e rotas lazy-loaded. `core` concentra autenticação, guarda, interceptor, modelos e API. `shared/crud` implementa comportamento reutilizável, enquanto cada módulo registra sua rota e configuração de domínio.

O CRUD compartilha listagem e formulário entre os cadastros e aplica o padrão de projeto **Strategy** para variar o comportamento por recurso. `CrudPageComponent` seleciona uma implementação de `CrudBehavior` definida em `shared/crud/crud.behavior.ts`: a estratégia padrão atende departamentos, locais e situações; a estratégia de usuários concentra senha opcional na edição, proteção do administrador bootstrap e redefinição de MFA. Essa separação evita condições de recurso espalhadas pelo fluxo comum sem transferir a autorização, que permanece no backend.

O JWT fica em `sessionStorage`, reduzindo persistência entre sessões, e é removido ao receber HTTP 401. A CSP rigorosa continua sendo o principal controle contra roubo do token por XSS. Para cenários de risco mais alto, a evolução recomendada é um BFF com cookie `HttpOnly`, `Secure` e proteção CSRF.

## Decisões técnicas

- PostgreSQL substitui MySQL por requisito do projeto;
- Flyway é a fonte única do schema; `ddl-auto=validate` impede alterações implícitas;
- Metabase consome views analíticas estáveis;
- a incorporação usa tokens de curta duração emitidos pelo backend e não contém o segredo no Angular;
- Docker Compose oferece ambiente reprodutível sem inserir credenciais no repositório.
- o Compose base não publica portas; overrides explícitos separam desenvolvimento e produção HTTPS;
- o perfil de produção desabilita OpenAPI e confia nos headers encaminhados apenas atrás do Nginx controlado;
- todas as listagens são paginadas e limitadas a 100 itens por requisição;
- o limitador de login em memória atende uma instância; escala horizontal requer armazenamento compartilhado.
