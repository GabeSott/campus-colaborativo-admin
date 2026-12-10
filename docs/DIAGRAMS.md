# Diagramas do Campus Participativo Admin

Os arquivos `docs/diagrams/*.mmd` são as fontes Mermaid dos diagramas do TCC. Eles representam o estado do código e distinguem o aplicativo móvel futuro dos componentes implementados. Apenas as fontes `.mmd` são versionadas nessa pasta; imagens renderizadas ficam locais.

| Fonte | Conteúdo | Figura no TCC |
| --- | --- | --- |
| `01-contexto-atual.mmd` | Contexto e fronteira da implementação | 16 |
| `02-visao-geral-modulos.mmd` | Módulos e integração prevista | 5 e 6 (visão conceitual) |
| `03-casos-de-uso-admin.mmd` | Funcionalidades administrativas | 7 |
| `04-componentes-admin.mmd` | Componentes e dependências | 14 |
| `05-fluxo-dashboard.mmd` | Origem e apresentação dos indicadores | 15 |
| `06-modelo-dados.mmd` | Entidades e relacionamentos principais | 17 |
| `07-sequencia-login.mmd` | Autenticação com senha e TOTP | 18 |
| `08-sequencia-dashboard.mmd` | Consulta e incorporação do painel | 19 |
| `09-implantacao-producao.mmd` | Serviços no perfil Docker Compose de produção | 20 |

As figuras 8 a 13 são telas e dashboards, não diagramas. `AUDIT_LOGS.actor_id` é um identificador histórico sem chave estrangeira para `USERS`; por isso a tabela aparece isolada no diagrama de dados. Os diagramas de sequência resumem o fluxo principal e não substituem os contratos da API ou os testes.

## Gerar as imagens

Instale o Mermaid CLI (`mmdc`) com Node.js e npm:

```powershell
npm install --global @mermaid-js/mermaid-cli
```

Na raiz do repositório, gere um SVG individual:

```powershell
mmdc -i docs/diagrams/06-modelo-dados.mmd -o docs/diagrams/06-modelo-dados.svg
```

Para gerar todos os SVGs no PowerShell:

```powershell
Get-ChildItem docs/diagrams -Filter *.mmd | ForEach-Object {
  mmdc -i $_.FullName -o ([IO.Path]::ChangeExtension($_.FullName, '.svg'))
}
```

Para uma imagem PNG, troque a extensão de saída para `.png`. Revise a imagem gerada antes de usá-la no TCC. As saídas `.svg` e `.png` dessa pasta são ignoradas pelo Git; edite e mantenha as fontes `.mmd` como origem dos diagramas.
