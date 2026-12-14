# Verificações de segurança no CI

O workflow `.github/workflows/security.yml` executa testes e gera o SBOM do backend, consulta vulnerabilidades com OWASP Dependency-Check, audita o frontend e inicia uma pilha isolada para o baseline do OWASP ZAP.

## Backend: dados da NVD

O Dependency-Check precisa consultar a NVD para atualizar sua base de CVEs. Sem a chave da API, a execução em runners compartilhados recebe HTTP 429. Cadastre uma chave da [API da NVD](https://nvd.nist.gov/developers/request-an-api-key) como secret **`NVD_API_KEY`** em *Settings → Secrets and variables → Actions* do repositório. Não grave a chave no código, no `.env.example` ou em argumentos do Maven.

O workflow executa testes e gera o SBOM antes do scan, falha com uma instrução clara se o secret estiver ausente, entrega a chave ao plugin por variável de ambiente e reutiliza a base da NVD em cache diário. As consultas dos jobs backend são serializadas para reduzir limites de taxa. O relatório de vulnerabilidades e o SBOM ficam nos artefatos da execução.

Após configurar a chave, execute novamente o workflow. Uma falha por CVSS igual ou superior a 7 significa que dependências precisam de atualização ou análise de aplicabilidade; não desative o gate para ocultá-la. Uma varredura preliminar do SBOM de dezembro de 2026 encontrou advisories em dependências do backend, então a configuração da chave pode revelar falhas reais adicionais.

## DAST: pilha isolada

O Compose exige senha do banco do Metabase e duas chaves do Metabase mesmo quando o scan usa apenas PostgreSQL, backend e frontend. O job gera esses valores temporários para cada execução e os disponibiliza também ao passo de limpeza. O scan usa as imagens de produção e o arquivo `.github/compose.dast.yml` expõe o frontend apenas em `127.0.0.1:8081`. Antes do ZAP, aguarda a página `/login` responder por HTTP. As credenciais de teste não servem para produção.

Para validar apenas a interpolação local, defina as variáveis obrigatórias de teste e execute `docker compose -f docker-compose.yml -f .github/compose.dast.yml config --quiet`. O baseline completo depende de Docker e ocorre no runner do GitHub após a alteração ser enviada.
