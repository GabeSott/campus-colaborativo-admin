# Como contribuir

1. Antes de cada branch nova, execute `git fetch origin main`, atualize a `main` local com `git pull --ff-only origin main` no checkout dela e confirme que `main` e `origin/main` apontam para o mesmo commit. Se `main` estiver em outro worktree, faça o avanço nesse checkout; se estiver livre, confirme com `git merge-base --is-ancestor main origin/main` antes de usar `git branch -f main origin/main`. Não crie a branch se o fetch falhar ou houver divergência.
2. Crie uma branch exclusiva diretamente da `main` atualizada (`git switch -c feat/<nome> main` ou `git worktree add -b feat/<nome> <caminho> main`). O nome deve começar pelo tipo da mudança, como `feat/`, `fix/`, `docs/`, `chore/`, `refactor/` ou `test/`; não use prefixos de agente ou ferramenta. Não reutilize branches anteriores nem misture trabalhos distintos.
3. Faça mudanças focadas e mantenha arquivos locais, credenciais e dados reais fora do versionamento. Use `.env.example` como referência de configuração.
4. Execute as verificações relevantes: `mvn test` em `backend/`, `npm run build` em `frontend/` e validação do Docker Compose quando alterar a infraestrutura.
5. Após cada alteração que afete a aplicação, aplique-a nos containers locais afetados e confirme o resultado. Mudanças apenas de documentação não exigem reiniciar serviços.
6. Revise o diff e informe o que mudou, por quê, como foi verificado e qualquer limitação. Para trabalho conduzido por agentes, o commit depende de autorização explícita do usuário após essa revisão.
7. Mantenha README e documentos de `docs/` alinhados com mudanças de comportamento.

## Atualização dos containers locais

- Use o perfil `docker-compose.dev.yml` com o mesmo nome de projeto e o arquivo `.env` local. Ao trocar de worktree, recrie os serviços afetados para atualizar os bind mounts do código.
- O perfil de desenvolvimento mantém `backend/target` em um volume Docker para evitar bloqueios de arquivos do Maven no bind mount do Windows. O `dev-entrypoint.sh` limpa apenas o conteúdo desse volume antes de compilar.
- Se mudar dependências do frontend, execute `npm ci` no volume `frontend_node_modules` antes de iniciar o serviço. Se mudar Dockerfile ou configuração da imagem, reconstrua a imagem afetada.
- Depois da atualização, confirme que o backend está saudável, que o frontend responde por HTTP e que não há erro de compilação nos logs. Verifique no navegador a funcionalidade alterada quando houver mudança visual ou de interação.

## Banco de dados

Para mudar o schema, crie uma nova migração Flyway. Não edite migrações já aplicadas, pois seus checksums são validados na inicialização.

As instruções específicas para assistentes de código estão em [AGENTS.md](AGENTS.md).
