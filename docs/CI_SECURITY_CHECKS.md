# Verificações de segurança no CI

O workflow `.github/workflows/security.yml` executa testes e gera o SBOM do backend, audita as dependências de produção do frontend e inicia uma pilha isolada para o baseline do OWASP ZAP.

## Backend: verificação manual de dependências

O CI não executa OWASP Dependency-Check no backend e não exige `NVD_API_KEY`. O perfil Maven `security` continua disponível para uma análise manual: `cd backend && mvn verify -Psecurity`. Essa análise consulta a NVD e pode depender de uma chave da [API da NVD](https://nvd.nist.gov/developers/request-an-api-key) para evitar limites de taxa. Forneça a chave somente pela variável de ambiente `NVD_API_KEY`; não a grave no código, no `.env.example` ou em argumentos do Maven.

O artefato do job backend contém o SBOM. Uma execução manual do Dependency-Check produz seu próprio relatório em `backend/target`; ela não é um gate do pull request.

Uma varredura preliminar do SBOM de dezembro de 2026 encontrou advisories em dependências do backend. Como o CI não faz a varredura completa, avalie o SBOM e execute o Dependency-Check manualmente antes de um release para verificar a aplicabilidade desses alertas.

## DAST: pilha isolada

O Compose exige senha do banco do Metabase e duas chaves do Metabase mesmo quando o scan usa apenas PostgreSQL, backend e frontend. O job gera esses valores temporários para cada execução e os disponibiliza também ao passo de limpeza. O scan usa as imagens de produção e o arquivo `.github/compose.dast.yml` expõe o frontend apenas em `127.0.0.1:8081`. Antes do ZAP, aguarda a página `/login` responder por HTTP. As credenciais de teste não servem para produção.

Para validar apenas a interpolação local, defina as variáveis obrigatórias de teste e execute `docker compose -f docker-compose.yml -f .github/compose.dast.yml config --quiet`. O baseline completo depende de Docker e ocorre no runner do GitHub após a alteração ser enviada.
