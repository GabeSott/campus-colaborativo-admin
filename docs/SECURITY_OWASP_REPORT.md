# Relatório de Verificação de Segurança OWASP

## Identificação

- Projeto: Campus Participativo — Módulo Administrativo
- Data da avaliação: 2026-07-05
- Escopo: backend Spring Boot, frontend Angular, Nginx, PostgreSQL e Docker Compose
- Modalidade: revisão estática de código e testes dinâmicos direcionados em ambiente Docker isolado

## Sumário executivo

As lacunas críticas e altas encontradas na avaliação inicial foram corrigidas. A aplicação agora exige MFA/TOTP, limita tentativas no Nginx e no backend, aplica atraso progressivo e bloqueio temporário, oferece perfil de produção HTTPS/HSTS, mantém auditoria append-only, protege o último administrador, pagina listagens, limita payload e recursos e permite revogar JWTs.

Também foram adicionados normalização Unicode, imagens fixadas por digest, perfil de produção sem Swagger, SBOM, auditoria npm e baseline OWASP ZAP no pipeline. O OWASP Dependency-Check está disponível no perfil Maven `security` para execução manual.

Permanecem decisões operacionais que não podem ser encerradas apenas no código:

1. fornecer certificado TLS válido e segredos por cofre no ambiente de produção;
2. usar Redis ou equivalente para compartilhar o estado de rate limiting ao escalar horizontalmente;
3. manter proteção de borda contra DDoS volumétrico e HTTP/2 Reset;
4. assinar e verificar artefatos/imagens no processo de publicação;
5. avaliar um BFF com cookie `HttpOnly` em cenários que exijam reduzir ainda mais o risco de roubo do JWT no navegador.

A OWASP esclarece que os itens da lista representam técnicas de ataque, e não necessariamente vulnerabilidades presentes em toda aplicação. Diversos ataques avaliados não se aplicam à superfície funcional atual. Consulte [OWASP Attack Categories](https://owasp.org/www-community/attacks/).

## Metodologia

Foram utilizados os seguintes procedimentos:

- inspeção das configurações Spring Security, CORS, JWT e tratamento de erros;
- inspeção dos repositories JPA e queries nativas;
- busca por execução de comandos, avaliação dinâmica, manipulação direta do DOM, redirects e APIs de arquivo;
- inspeção das validações Bean Validation;
- inspeção do armazenamento do token no Angular;
- inspeção da CSP e dos headers Nginx;
- execução da aplicação em Docker com PostgreSQL 17;
- testes de autenticação, CORS, preflight, TRACE, path traversal, CRLF, UUID inválido, SQL Injection e XSS armazenado;
- simulação controlada de tentativas consecutivas de senha incorreta antes e depois das correções;
- autenticação TOTP, logout e tentativa de reutilização do JWT revogado;
- tentativa de autoexclusão do administrador e consulta da auditoria;
- validação de normalização Unicode e do contrato paginado;
- execução de `npm audit --omit=dev`.

Não foram realizados fuzzing extensivo, pentest externo, análise de WAF, validação de TLS externo, teste de infraestrutura cloud ou varredura completa do backend com a base NVD.

## Resultados dos testes dinâmicos iniciais (baseline)

| Teste | Resultado |
|---|---|
| Health check do backend | `UP` |
| CSP no frontend | Presente |
| `frame-ancestors 'none'` | Presente |
| `X-Content-Type-Options: nosniff` | Presente |
| Referrer Policy | Presente |
| HSTS | Ausente |
| Preflight de origem permitida | HTTP 200 com a origem exata |
| Preflight de origem maliciosa | HTTP 403 sem `Access-Control-Allow-Origin` |
| TRACE no backend | Bloqueado |
| TRACE no frontend | Bloqueado |
| Tentativa de SQL Injection no login | HTTP 400 |
| UUID inválido | HTTP 400 |
| Payload combinado SQL + XSS | Armazenado literalmente, sem execução |
| Tentativa de path traversal | Não expôs Actuator ou arquivos; retornou somente a SPA |
| Quinze tentativas de senha incorreta | Todas HTTP 401; nenhuma HTTP 429 |
| Rate limiting detectado | Não |
| `npm audit --omit=dev` | Zero vulnerabilidades conhecidas |

## Revalidação após as correções

| Teste | Resultado |
|---|---|
| Login com senha e TOTP válido | Autenticado |
| Segunda tentativa imediata após senha incorreta | HTTP 429 com atraso progressivo |
| Logout seguido de reutilização do JWT | HTTP 401 |
| Autoexclusão do administrador autenticado | HTTP 409 |
| Listagens administrativas | Contrato paginado com limite máximo de 100 |
| Normalização NFKC | Sigla em caracteres full-width persistida na forma normalizada |
| Auditoria de criação e autenticação | Registros presentes com ator, ação, entidade, horário e IP |
| Build Angular de produção | Concluído sem erros |
| Testes unitários do backend | 8 testes, 0 falhas e 0 erros |

O perfil HTTPS/HSTS foi validado estaticamente, mas exige certificado real para teste ponta a ponta. A última tentativa de repetir as inspeções Docker foi interrompida porque o daemon do Docker Desktop deixou de responder; os testes integrados acima haviam sido concluídos antes dessa indisponibilidade.

## Matriz de ataques

Legenda:

- ✅ Protegido ou adequado na superfície atual
- 🟡 Proteção parcial ou dependente da infraestrutura
- ❌ Lacuna confirmada
- ➖ Não aplicável à superfície atual

| Ataques | Resultado | Fundamentação |
|---|---|---|
| Abuse of Functionality | ✅ | Autoexclusão/autodesativação e remoção do último administrador ativo são bloqueadas; listagens e requisições possuem limites. |
| Binary Planting | 🟡 Operacional | Runtime não-root/imutável, sem volumes de código e imagens fixadas por digest. A assinatura/verificação das imagens ainda depende do processo de publicação. |
| Blind SQL Injection | ✅ | JPA, queries parametrizadas e enums. Não há concatenação de SQL com entrada do usuário. |
| Blind XPath Injection | ➖ | Não há XPath ou mecanismo equivalente. |
| Brute Force Attack | ✅ | MFA obrigatório, atraso progressivo, limites por conta/IP, bloqueio de 15 minutos e rate limiting no Nginx. |
| Buffer Overflow via Environment Variables | ➖ | Java é memory-safe. Valores de ambiente ainda podem causar indisponibilidade operacional se forem excessivos ou inválidos. |
| Buffer Overflow Attack | ➖ | Não há código nativo próprio. Nginx e JVM dependem de atualização contínua. |
| CORS OriginHeaderScrutiny | ✅ | Origens exatas são configuradas e CORS não é usado como autenticação. |
| CORS RequestPreflightScrutiny | ✅ | Métodos e headers são explicitamente permitidos; origem maliciosa recebeu HTTP 403. |
| CSV Injection | ➖ | Não há exportação CSV. Deve ser reavaliado quando essa funcionalidade for implementada. |
| Cache Poisoning | ✅ | Não há cache compartilhado configurado nem entrada do usuário refletida em headers de resposta. |
| Cash Overflow | 🟡 Operacional | Aplicação e contêineres possuem limites; orçamento, autoscaling e cotas do provedor continuam sendo controles de infraestrutura. |
| Clickjacking | ✅ | CSP contém `frame-ancestors 'none'`; backend também retorna `X-Frame-Options: DENY`. |
| Code Injection | ✅ | Não há compilação ou execução de código fornecido pelo usuário. |
| Command Injection | ✅ | Não há `Runtime.exec`, `ProcessBuilder` ou execução de shell na aplicação. |
| Comment Injection Attack | ✅ | Parâmetros não são concatenados em SQL, HTML ou código executável. |
| Content Spoofing | ✅ | Dados administrativos são renderizados como texto escapado. Rotas desconhecidas não exibem conteúdo controlado pelo atacante. |
| Credential Stuffing | ✅ | MFA e limitação de tentativas reduzem a reutilização automatizada de credenciais comprometidas. |
| Cross-User Defacement | ✅ no modelo atual | Operações exigem ADMIN, são auditadas e não podem remover o último administrador; futuras roles exigirão autorização por objeto. |
| Cross Site Scripting (XSS) | ✅ | Angular usa interpolação escapada; não há `innerHTML`; CSP restringe scripts. |
| Cross Frame Scripting | ✅ | `frame-ancestors 'none'` e `X-Frame-Options: DENY`. |
| Cross Site History Manipulation | ✅ | Não há dados sensíveis no histórico nem manipulação direta de histórico com conteúdo externo. |
| Cross Site Tracing | ✅ | TRACE foi bloqueado pelo backend e pelo Nginx. |
| Cryptanalysis | ✅ | BCrypt custo 12; JWT exige chave mínima, expiração curta, `issuer`, `audience`, `jti` e versão; segredo MFA usa AES-GCM. |
| Custom Special Character Injection | ✅ | Bean Validation, limites de tamanho, UUIDs e enums restringem os contratos. |
| Denial of Service | 🟡 | Rate/connection limiting, paginação, payload de 64 KiB, timeouts e limites de recursos mitigam abuso de aplicação; DDoS volumétrico exige proteção externa. |
| Direct Dynamic Code Evaluation — Eval Injection | ✅ | Não há `eval` ou mecanismo equivalente. |
| Embedding Null Code | ✅ | Não há API nativa de arquivo; JSON, JPA e PostgreSQL rejeitam valores incompatíveis. |
| Execution After Redirect (EAR) | ➖ | Não existem redirects server-side seguidos de operações sensíveis. |
| Forced Browsing | ✅ | `/api/**` exige `ROLE_ADMIN` e rotas não declaradas são negadas por padrão. |
| Form Action Hijacking | ✅ | CSP contém `form-action 'self'`. |
| Format String Attack | ✅ | Logs usam formatos constantes e placeholders SLF4J. |
| Full Path Disclosure | ✅ | Stack traces e mensagens internas não são retornados aos clientes. |
| Function Injection | ✅ | Não há seleção dinâmica de funções por entrada do usuário. |
| HTTP/2 Reset Attack | ➖ Atual | Nginx está configurado para HTTP/1.1. O proxy externo deverá mitigar o ataque caso HTTP/2 seja habilitado. |
| HTTP Response Splitting | ✅ | Headers HTTP não são construídos a partir de entrada do usuário; Spring e Tomcat validam headers. |
| LDAP Injection | ➖ | Não há LDAP. |
| Log Injection | ✅ Atual | Logs usam placeholders e URIs com CR/LF foram rejeitadas. Recomenda-se logging estruturado. |
| MCP Tool Poisoning | ➖ | O sistema não é agente de IA nem cliente MCP. |
| Man-in-the-browser attack | 🟡 Externo | CSP e MFA reduzem o impacto, mas malware no navegador não pode ser neutralizado integralmente pela aplicação. |
| Manipulator-in-the-Middle attack | ✅ no perfil de produção | Override de produção redireciona HTTP para TLS 1.2/1.3 e envia HSTS; depende de certificado válido. |
| Mobile code invoking untrusted mobile code | ➖ | Não há applets, plugins ou carregamento de código móvel. |
| Mobile code non-final public field | ➖ | Não há modelo de código móvel. |
| Mobile code object hijack | ➖ | Não há modelo de código móvel. |
| Parameter Delimiter | ✅ | Parsing JSON tipado e validação impedem interpretação ambígua de delimitadores. |
| Password Spraying Attack | ✅ | Limites combinados por IP e conta, atraso progressivo e MFA; revalidação confirmou HTTP 429. |
| Path Traversal | ✅ Atual | Não há leitura de arquivo por caminho fornecido. O teste com `../` não expôs recursos internos. |
| Qrljacking | ➖ | Não há autenticação por QR code. |
| RSQL Injection | ➖ | Não há parser ou endpoint RSQL. |
| Reflected DOM Injection | ✅ | Não há inserção direta de entrada do usuário no DOM ou HTML confiável. |
| Regular Expression Denial of Service — ReDoS | ✅ | Não existem regex aplicadas a conteúdo arbitrário do usuário. |
| Repudiation Attack | ✅ com ressalva | Auditoria registra ator, ação, entidade, detalhes, horário e IP; triggers impedem alteração e exclusão. Correlação distribuída pode ser adicionada no futuro. |
| Resource Injection | ✅ Atual | Não há recursos locais ou remotos selecionados por entrada do usuário. |
| Reverse Tabnabbing | ➖ | Não há links `target="_blank"` controláveis. |
| SQL Injection | ✅ | Repositories JPA, queries parametrizadas e teste dinâmico sem execução de payload. |
| Server-Side Includes (SSI) Injection | ➖ | SSI não está habilitado e não há templates server-side controláveis. |
| Server Side Request Forgery | ✅ Atual | Backend não requisita URLs fornecidas por usuários. A origem Metabase vem do ambiente e é validada antes de ser enviada ao frontend. |
| Session Prediction | ✅ | JWT é assinado com chave mínima de 32 bytes e possui expiração. |
| Session Fixation | ➖ | Não existe sessão de servidor. |
| Session Hijacking | 🟡 | JWT expira em 15 minutos por padrão, é revogável e trafega por HTTPS em produção. `sessionStorage` ainda é acessível em caso de XSS no mesmo contexto. |
| Setting Manipulation | ✅ no modelo atual | Alterações exigem ADMIN, são validadas e auditadas; mudanças sensíveis revogam os tokens do usuário afetado. |
| Special Element Injection | ✅ | Entradas possuem tipos e limites; não há interpretador dinâmico. |
| Spyware | 🟡 Externo | Proteção depende do dispositivo cliente; MFA e políticas de endpoint reduziriam impacto. |
| Traffic Flood | 🟡 | Nginx limita requisições e conexões e os contêineres têm cotas; flood volumétrico exige CDN/WAF ou proteção do provedor. |
| Trojan Horse | 🟡 | Auditoria npm, SBOM e imagens por digest estão no pipeline; o Dependency-Check do backend exige execução manual e falta assinatura/verificação criptográfica no processo de release. |
| Unicode Encoding | ✅ | Entradas textuais são normalizadas com NFKC e caracteres de controle são rejeitados. |
| Web Parameter Tampering | ✅ | O backend revalida entradas e não confia em permissões ou valores do frontend. |
| Windows `::DATA` Alternate Data Stream | ➖ | Contêiner Linux e ausência de endpoints de arquivo. |
| XPATH Injection | ➖ | Não há XPath. |
| XSRF | ✅ Atual | API stateless utiliza Bearer JWT no header, não cookie enviado automaticamente. |
| XSS in Converting File Content to Text | ➖ | Não há upload ou conversão de arquivos. |
| XSS in subtitle | ➖ | Não há processamento de legendas. |
| Cross Site Request Forgery (CSRF) | ✅ Atual | A autenticação não usa cookies automáticos; CORS é restrito e o token é enviado explicitamente no header. |
| Insecure Direct Object Reference (IDOR) | ✅ no modelo atual | Todos os objetos exigem ADMIN e regras críticas são revalidadas no backend. Futuras roles/instituições exigirão autorização por objeto. |
| IP Spoofing via HTTP Headers | ✅ no deploy fornecido | Backend não é publicado; Nginx sobrescreve headers recebidos e o perfil prod processa os headers do proxy controlado. IP nunca decide autorização. |
| HITL Dialog Forging | ➖ | Não há agente LLM ou diálogos de aprovação gerados por IA. |
| Open Redirect | ✅ | Não há redirect HTTP controlável; o Angular aceita somente `returnUrl` iniciado por uma única barra. |
| Web Service Amplification Attack | ➖ para SOAP | Não há SOAP ou WS-Addressing; endpoints de listagem são paginados e limitados. |

## Evidências no código

- Segurança, CORS e autorização: [`SecurityConfig.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/config/SecurityConfig.java)
- Respostas padronizadas 401/403: [`SecurityErrorHandler.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/security/SecurityErrorHandler.java)
- Assinatura e expiração JWT: [`JwtService.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/security/JwtService.java)
- Filtro JWT: [`JwtAuthenticationFilter.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/security/JwtAuthenticationFilter.java)
- MFA/TOTP e criptografia do segredo: [`MfaService.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/security/MfaService.java)
- Bloqueio de autenticação: [`LoginProtectionService.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/security/LoginProtectionService.java)
- Auditoria administrativa: [`AuditService.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/service/AuditService.java)
- Schema de auditoria append-only: [`V3__add_security_controls.sql`](../backend/src/main/resources/db/migration/V3__add_security_controls.sql)
- Validação de usuários e senhas: [`UserDtos.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/dto/UserDtos.java)
- Queries analíticas parametrizadas: [`OccurrenceRepository.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/repository/OccurrenceRepository.java)
- Headers e CSP: [`nginx.conf`](../frontend/nginx.conf)
- TLS, HSTS e limites de produção: [`nginx.prod.conf`](../frontend/nginx.prod.conf)
- Armazenamento do JWT: [`auth.service.ts`](../frontend/src/app/core/auth/auth.service.ts)
- Renderização escapada: [`crud-page.component.ts`](../frontend/src/app/shared/crud/crud-page.component.ts)
- Validação da origem e assinatura de token Metabase: [`MetabaseService.java`](../backend/src/main/java/br/edu/ifam/campusparticipativo/service/MetabaseService.java)
- Portas HTTP e infraestrutura: [`docker-compose.yml`](../docker-compose.yml)

## Plano de correção e estado

### Prioridade crítica — concluída no código

- rate limiting no login por IP e conta, atraso progressivo e bloqueio temporário;
- MFA/TOTP obrigatório para administradores;
- perfil de produção com HTTPS, TLS 1.2/1.3 e HSTS;
- backend e banco sem portas publicadas.

### Prioridade alta — concluída no código

- auditoria administrativa append-only;
- proteção do último administrador e contra autoexclusão/autodesativação;
- paginação e tamanho máximo de página;
- limites de body, headers, conexões, timeouts, CPU, memória, PIDs e filesystem;
- JWT curto com claims verificadas e revogação por versão.

### Prioridade média — concluída ou automatizada

- Swagger/OpenAPI desabilitados em produção;
- proxy controlado e sobrescrita de headers de origem;
- normalização Unicode NFKC e rejeição de caracteres de controle;
- `returnUrl` restrito a caminho interno;
- imagens de runtime fixadas por digest;
- SBOM para backend/frontend, npm audit e OWASP ZAP no CI; Dependency-Check do backend disponível para execução manual.

### Pendências operacionais

1. Provisionar certificado TLS válido, cofre de segredos e rotação operacional de chaves.
2. Migrar o estado de bloqueio para Redis antes de executar múltiplas instâncias do backend.
3. Contratar/configurar proteção de borda para DDoS volumétrico.
4. Assinar imagens e artefatos e exigir verificação no deploy.
5. Reavaliar autorização por objeto ao introduzir novas roles, instituições ou endpoints do aplicativo móvel.

## Referências

- [OWASP Attack Categories](https://owasp.org/www-community/attacks/)
- [OWASP Credential Stuffing](https://owasp.org/www-community/attacks/Credential_stuffing)
- [OWASP CORS Origin Header Scrutiny](https://owasp.org/www-community/attacks/CORS_OriginHeaderScrutiny)
- [OWASP CSRF](https://owasp.org/www-community/attacks/csrf)
- [OWASP SQL Injection](https://owasp.org/www-community/attacks/SQL_Injection)
- [OWASP Blind SQL Injection](https://owasp.org/www-community/attacks/Blind_SQL_Injection)
- [OWASP Clickjacking](https://owasp.org/www-community/attacks/Clickjacking)
- [OWASP Cache Poisoning](https://owasp.org/www-community/attacks/Cache_Poisoning)
- [OWASP Abuse of Functionality](https://owasp.org/www-community/attacks/Abuse_of_Functionality)
- [OWASP Cash Overflow](https://owasp.org/www-community/attacks/Cash_Overflow)
- [OWASP Open Redirect](https://owasp.org/www-community/attacks/open_redirect)
- [OWASP MCP Tool Poisoning](https://owasp.org/www-community/attacks/MCP_Tool_Poisoning)
- [OWASP HITL Dialog Forging](https://owasp.org/www-community/attacks/Lies_in_the_Loop)
- [OWASP Dependency-Check](https://github.com/dependency-check/DependencyCheck)

## Conclusão

As vulnerabilidades críticas e altas identificadas na avaliação inicial foram tratadas no código e na configuração fornecida. As proteções contra injeção, XSS, CORS, clickjacking, abuso automatizado de autenticação, repúdio, exposição direta de serviços e reutilização de token foram verificadas por inspeção, testes unitários e testes integrados direcionados.

A publicação pública ainda depende de executar o perfil de produção com certificado real, segredos externos e proteção de borda. Este relatório não substitui pentest independente antes de uso institucional real e deve ser reavaliado quando o aplicativo móvel, novas roles, uploads ou integrações externas forem adicionados.
