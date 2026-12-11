# Fundamentos de usabilidade, UX/UI e acessibilidade

Revisão do módulo administrativo em 10/12/2026. Público: gestores que consultam indicadores, registram ocorrências e mantêm cadastros. Alvo para as telas próprias: **WCAG 2.2 nível AA**. As recomendações de usabilidade abaixo são critérios de revisão, não uma certificação de conformidade.

## Critérios de produto

| Fundamento | Critério verificável | Aplicação no sistema |
|---|---|---|
| Estado do sistema visível | Toda espera, sucesso ou falha importante tem texto; erros oferecem uma próxima ação. | Login distingue credenciais de indisponibilidade; auditoria mostra carregamento, vazio, falha e nova tentativa; formulários e painel mantêm retorno textual. |
| Linguagem do usuário | Títulos e instruções descrevem a tarefa, sem detalhes de API ou siglas internas. | Texto da tela de ocorrências foi simplificado; nomes de campos permanecem visíveis. |
| Consistência e hierarquia | Mesma paleta, espaçamento e semântica de ações nas telas; informação principal vem primeiro. | Superfícies neutras, um acento azul petróleo e estados semânticos; cabeçalhos, filtros e listas mantêm ordem previsível. |
| Reconhecimento e prevenção de erro | Campos têm rótulos e erros específicos; ações por ícone identificam o registro afetado. | Login informa campos obrigatórios e formato do código; botões das listas usam rótulos contextuais. |
| Controle e recuperação | A pessoa pode desfazer uma navegação acidental e tentar de novo após falhas recuperáveis. | Menu móvel pode ser fechado; erros de carregamento têm botão de nova tentativa; tela cheia sai por botão ou Esc. |
| Cor com propósito | Estado não depende só de cor; fundos grandes não usam tons saturados; texto permanece legível. | Fundos cinza quente e branco, acento contido, gráficos com cores distintas e alternativas em tabelas. |

Esses critérios seguem as [heurísticas de usabilidade de Nielsen Norman Group](https://www.nngroup.com/articles/ten-usability-heuristics/) e as [orientações de acessibilidade do USWDS](https://designsystem.digital.gov/documentation/accessibility/).

## Requisitos de acessibilidade usados na revisão

| WCAG 2.2 | Meta e verificação |
|---|---|
| 1.4.3 Contraste de texto | Pelo menos 4,5:1 para texto comum e 3:1 para texto grande. Calcular as combinações de tokens e conferir estados reais no navegador. |
| 1.4.11 Contraste não textual | Componentes e indicadores necessários à compreensão devem se distinguir do entorno por pelo menos 3:1. Bordas meramente decorativas não substituem rótulos. |
| 1.4.1 Uso de cor | Seleção, sucesso e erro têm texto, ícone ou estado programático além da cor. |
| 2.1.1 e 2.4.7 Teclado e foco | Ações operáveis por teclado com foco visível. Verificar Tab, Shift+Tab, Enter, Espaço e Esc. |
| 2.4.11 Foco não encoberto | Cabeçalho fixo, menu e tela cheia não devem esconder o controle focado. |
| 2.5.8 Tamanho do alvo | Controles interativos de pelo menos 24 × 24 px CSS, ou espaçamento equivalente; preferir 40 px ou mais para ações frequentes. |
| 1.4.10 Refluxo | Revisar a 320 px e com zoom de 200%; tabelas de dados podem ter rolagem própria quando as duas dimensões são necessárias. |
| 3.3.1, 3.3.3 e 4.1.3 Erros e mensagens | Identificar o problema, sugerir correção e expor avisos importantes como `alert` ou `status`. |

Referências normativas: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum), [contraste não textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast), [uso de cor](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color), [refluxo](https://www.w3.org/WAI/WCAG22/Understanding/reflow), [alvos de toque](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum) e [validação de formulários](https://www.w3.org/WAI/tutorials/forms/validation/).

## Paleta e contraste

| Papel | Cor | Combinação verificada |
|---|---|---|
| Texto principal | `#22302e` | Sobre `#f5f6f4`: 12,66:1 |
| Texto secundário | `#4e5d59` | Sobre branco: 6,92:1; sobre `#f5f6f4`: 6,38:1 |
| Acento e ação principal | `#245963` | Texto branco sobre acento: 7,82:1; acento sobre `#e8f0ef`: 6,76:1 |
| Foco | `#9a4b16` | Sobre branco: 6,19:1 |
| Erro | `#a22c27` | Sobre branco: 7,18:1 |

Os dez tons dos gráficos foram reduzidos em saturação e mantêm contraste superior a 5:1 sobre branco. Cores de gráfico não carregam o significado sozinhas: títulos, eixos e tabelas fornecem valores textuais. O comando `npm run check:contrast`, em `frontend/`, verifica os tokens centrais e as cores dos gráficos após mudanças na paleta.

## Revisão antes de cada entrega

1. Executar a build do frontend e `npm run check:contrast`.
2. Percorrer login, dashboard, cadastros, auditoria e ocorrências apenas com teclado; confirmar foco, mensagens e ordem de leitura.
3. Conferir 320 px, zoom de 200%, texto ampliado e preferência por movimento reduzido.
4. Verificar as duas abas do dashboard, as tabelas e a tela cheia, inclusive a saída por Esc.
5. Conferir o conteúdo incorporado do Metabase separadamente no navegador e com tecnologia assistiva. A verificação do Angular não comprova a acessibilidade interna do componente de terceiros.

Esta revisão implementa os critérios acima nas telas próprias. A conformidade integral WCAG depende também de teste manual com leitores de tela, contraste dos estados renderizados pelo Material e comportamento do Metabase na versão implantada.
