# Como contribuir

1. Atualize `main` e crie uma branch nova para o conjunto de alterações. Não reutilize branches de trabalhos anteriores nem misture trabalhos distintos na mesma branch.
2. Faça mudanças focadas e mantenha arquivos locais, credenciais e dados reais fora do versionamento. Use `.env.example` como referência de configuração.
3. Execute as verificações relevantes: `mvn test` em `backend/`, `npm run build` em `frontend/` e validação do Docker Compose quando alterar a infraestrutura.
4. Revise o diff e informe o que mudou, por quê, como foi verificado e qualquer limitação. Para trabalho conduzido por agentes, o commit depende de autorização explícita do usuário após essa revisão.
5. Mantenha README e documentos de `docs/` alinhados com mudanças de comportamento. Para o banco, adicione uma nova migração Flyway em vez de editar uma já aplicada.

As instruções específicas para assistentes de código estão em [AGENTS.md](AGENTS.md).
