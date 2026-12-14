# LGPD — mapa de tratamento e revisão do módulo administrativo

Revisão em 11/12/2026. Escopo: este repositório, seus perfis Docker e o Metabase incorporado. A Lei nº 13.709/2018 exige decisões do **controlador** além de controles de software. Este documento registra evidências técnicas, decisões ainda necessárias e um roteiro de operação; não é uma declaração de conformidade jurídica.

## Fundamentos aplicáveis

- **Finalidade, adequação, necessidade, transparência, segurança e prestação de contas** (art. 6º): definir finalidade específica por operação, usar somente os dados necessários e demonstrar as medidas adotadas.
- **Hipótese legal** (arts. 7º e 11): registrar a hipótese aplicável a cada operação. Se o controlador for uma instituição pública, observar também o art. 23 e a finalidade pública. Não presumir consentimento nem usar uma caixa de consentimento para legitimar tratamento obrigatório.
- **Direitos do titular** (arts. 18 e 19): permitir confirmação, acesso e correção; avaliar pedidos de anonimização, bloqueio, eliminação, portabilidade, oposição e informações sobre compartilhamento conforme o caso. Eliminação não é automática quando há fundamento de conservação (art. 16).
- **Registro, encarregado e segurança** (arts. 37, 41 e 46): manter inventário de operações, canal do encarregado quando aplicável e medidas técnicas e administrativas desde a concepção.
- **Incidentes** (art. 48 e Resolução CD/ANPD nº 15/2024): o controlador avalia risco ou dano relevante e, quando cabível, comunica à ANPD e aos titulares no prazo regulamentar de três dias úteis, ressalvadas regras específicas.

Fontes oficiais: [LGPD consolidada](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), [guia da ANPD para o poder público](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-poder-publico-anpd-versao-final.pdf), [direitos dos titulares](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares), [comunicação de incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis) e [orientação sobre RIPD](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/relatorio-de-impacto-a-protecao-de-dados-pessoais-ripd).

## Inventário técnico de dados

| Operação | Dados pessoais observados | Finalidade técnica | Armazenamento e acesso |
|---|---|---|---|
| Cadastro de administradores | Nome, e-mail, cargo, departamento, perfil e estado; hash de senha e segredo MFA cifrado | Identificar e autenticar quem administra o campus | PostgreSQL `users`; API restrita a `ROLE_ADMIN`. Senha e segredo não aparecem nos DTOs comuns. O segredo MFA é mostrado somente na criação/redefinição. |
| Login e bloqueio | E-mail informado, IP, horário e resultado; JWT administrativo de 1 dia | Autenticação e prevenção de abuso | Tentativas em memória; auditoria em `audit_logs`. O JWT fica em `sessionStorage` e é revogado em logout ou alteração sensível. Contas `ROLE_USER` não recebem token no login administrativo. |
| Ocorrências e interações | Identificadores do relator e de participantes, situação, local, turno e datas | Registrar e analisar desperdício de energia | PostgreSQL `occurrences` e `occurrence_interactions`. A API administrativa atual exige `ROLE_ADMIN`. |
| Auditoria | ID e e-mail do ator conhecido, IP, ação, entidade, horário e detalhes | Investigar alterações e autenticações | PostgreSQL `audit_logs`, apenas acréscimo. A interface de auditoria é restrita a administradores. |
| Análises e Metabase | Ocorrência, situação, local, departamento, turno, datas, contagens | Produzir indicadores agregados | Views `vw_analytics_*` omitem nome, e-mail, IP e identificador do relator. Metabase usa conta de leitura das views e incorporação assinada. |
| Logs e backups da infraestrutura | Podem conter IP, identificadores e cópias das tabelas acima | Operação, recuperação e investigação | Docker, Nginx, PostgreSQL e arquivos de backup sob responsabilidade do operador da implantação. |

Não há campo livre de descrição da ocorrência na API atual. Dados sensíveis e dados de crianças não são solicitados intencionalmente neste módulo; uma integração móvel futura exige revisão própria. Valores de local, cargo ou departamento ainda podem permitir inferências pessoais conforme o contexto.

Os ícones Material são servidos pelo próprio frontend. A página não requisita mais a fonte ao Google Fonts. No perfil HTTPS, o proxy do Metabase não grava access log do Nginx, evitando registrar tokens de incorporação em caminhos de requisição; logs internos do Metabase e outros logs da implantação ainda precisam de política de acesso e retenção.

## Estado da implementação

| Requisito | Evidência atual | Estado |
|---|---|---|
| Controle de acesso, segurança e minimização | MFA, BCrypt, JWT revogável, TLS no perfil de produção, CORS restrito, consultas parametrizadas, views sem identidade do relator e segredo Metabase fora do navegador. Ver [arquitetura](ARCHITECTURE.md) e [relatório de segurança](SECURITY_OWASP_REPORT.md). | Implementado no código, dependente de configuração segura em produção. |
| Tentativas de login com conta inexistente | A auditoria deixa de persistir o e-mail fornecido quando a conta não existe; IP e horário permanecem para investigação. O limitador remove e-mails e IPs expirados da memória periodicamente. | Implementado nesta revisão. |
| Detalhes de ocorrência na auditoria | O evento de criação passa a guardar somente ação e ID da ocorrência; situação e local já estão no registro de origem. | Implementado nesta revisão. |
| Recursos externos do frontend | Material Icons empacotado localmente, CSP sem Google Fonts e `Referrer-Policy: no-referrer`. O proxy HTTPS do Metabase desabilita access log. | Implementado nesta revisão; confirmar no ambiente implantado. |
| Dependências do frontend | Pacotes Angular atualizados dentro da versão principal já adotada no projeto após alertas da auditoria npm. | Implementado nesta revisão; repetir a auditoria no pipeline e após atualizações. |
| Acesso e correção | Administradores podem consultar e corrigir cadastros; o banco conserva referências das ocorrências e registra alterações. | Parcial: falta procedimento verificado para todos os titulares e bases de dados. |
| Eliminação e retenção | Exclusão de usuários não altera registros de auditoria; ocorrências podem preservar dados associados conforme relacionamentos. Logs e backups não têm prazo de retenção definido pelo repositório. | **Pendente de política do controlador.** Não apagar automaticamente evidência sem decidir a obrigação de conservação, exceções e prazo. |
| Transparência e canal do encarregado | O software não contém nome, contato ou aviso de privacidade aprovado pela instituição. | **Pendente do controlador antes de uso com dados reais.** |
| Incidentes, operadores e RIPD | Não há processo institucional, avaliação de risco, contrato/instruções de operador nem RIPD neste repositório. | **Pendente de governança.** Avaliar RIPD conforme o risco do tratamento. |

Registros históricos de auditoria podem conter e-mails de tentativas contra contas inexistentes e detalhes de ocorrências gravados antes desta revisão. A mudança de código impede novos registros desses valores, mas não altera dados já persistidos. O controlador deve avaliar acesso, necessidade e prazo de guarda dos históricos antes de qualquer saneamento.

## Decisões e rotinas que o controlador deve formalizar

1. Identificar controlador, operadores, encarregado e canal de contato. Definir para cada linha do inventário a finalidade, hipótese legal e, se aplicável, competência pública correspondente. Publicar aviso de privacidade em linguagem clara **antes da entrada em produção com dados reais**.
2. Fixar prazos de retenção por categoria: cadastros, vínculos com ocorrências, auditoria, IP, logs Nginx/Docker, Metabase e backups. Documentar a justificativa, o método de exclusão ou anonimização, os casos de preservação legal e o prazo de expurgo das cópias. O sistema ainda não executa expurgo programado.
3. Criar procedimento para receber, autenticar com segurança, registrar, analisar e responder pedidos dos titulares sem divulgar dados de terceiros. Examinar bancos da aplicação, Metabase, logs e backups; corrigir dados na origem e avaliar efeitos nas cópias. A exclusão de um cadastro pela interface **não** atende, por si só, todos os pedidos de eliminação.
4. Limitar contas administrativas e do Metabase ao pessoal necessário, revisar acessos periodicamente, proteger segredos e backups, testar restauração e registrar a configuração de produção. Não executar `seed-dashboard-dev.sql` em produção.
5. Ter resposta a incidentes: registrar descoberta, conter, avaliar dados e titulares afetados, documentar a decisão de comunicar ou não e usar o canal da ANPD e comunicação aos titulares quando houver risco ou dano relevante. Verificar prazo aplicável e legislação específica com o encarregado.
6. Reavaliar o inventário e eventual RIPD ao integrar o aplicativo móvel, acrescentar campos livres, novos perfis, compartilhamento de dados ou serviços externos.

## Verificação desta revisão

- Testes automatizados cobrem a não persistência de e-mail de conta inexistente e a remoção das chaves expiradas do limitador.
- `mvn test` verifica o backend, `npm run build` verifica o frontend, `npm audit` verifica dependências conhecidas e `git diff --check` verifica o patch.
- A revisão de código **não** substitui auditoria da implantação, validação jurídica da hipótese legal ou teste do processo de atendimento aos titulares.
