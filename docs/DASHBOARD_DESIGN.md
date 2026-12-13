# Diretrizes de design do dashboard

Estas regras orientam o painel administrativo do Campus Participativo. Público: gestores que precisam identificar ocorrências em aberto, localizar concentrações e acompanhar o tempo de resolução. Revisado em 10/12/2026.

## Regras e critérios de revisão

| Regra | Critério no produto |
|---|---|
| 1. Começar pela decisão | Separar as visões **Em aberto** e **Resolvidas**; mostrar primeiro os indicadores necessários para priorizar trabalho ou avaliar resolução. |
| 2. Deixar o recorte explícito | Status e período ficam juntos e visíveis; títulos, totais, gráficos e registros do recorte usam a mesma janela. Indicadores de estoque completo devem ser identificados como independentes do período. Informar qual data define cada análise. |
| 3. Criar hierarquia sem excesso | Um título principal, filtros, indicadores, análise e detalhe nessa ordem. Dar maior destaque ao total e evitar textos que repitam o mesmo dado. Rolagem é aceitável se o essencial vier primeiro. |
| 4. Dar contexto aos números | Nomear a unidade e o denominador; distinguir média, mediana, contagem e percentual. Mostrar o momento da última atualização e a origem dos dados. Não exibir zero quando o valor é desconhecido. |
| 5. Escolher gráficos pela pergunta | Barras horizontais para comparar categorias com nomes longos; colunas para horas discretas; linhas para evolução temporal. Ordenar categorias por valor e limitar a quantidade visível quando há muitas. Evitar gráficos 3D e efeitos decorativos. |
| 6. Usar títulos e eixos claros | Cada gráfico deve dizer o que mede, com unidade e rótulos compreensíveis; o período compartilhado permanece visível acima dos gráficos. Siglas internas não aparecem como título. Manter linguagem e cores coerentes entre as visões. |
| 7. Garantir acesso além da cor | Texto e números identificam estados e resultados; controles têm rótulo e foco visível. Contraste mínimo de 4,5:1 para texto comum e 3:1 para texto grande. Oferecer tabelas ou texto para dados essenciais dos gráficos. |
| 8. Tornar interação previsível | Alterar um filtro atualiza todos os componentes aplicáveis, reinicia a paginação e mostra carregamento ou erro com opção de tentar novamente. O layout deve funcionar em telas estreitas sem ocultar conteúdo. |

## Aplicação nesta implementação

- O Angular reúne os filtros no início, indica a data usada no recorte, mostra hora de atualização e fonte, e mantém tabela paginada como detalhamento.
- Os indicadores resumem as decisões de cada status. Distribuições de abertas e resolvidas também podem ser lidas em tabelas, com quantidades e unidades explícitas.
- A visão de abertas distingue registros recentes ainda pendentes do estoque completo, cuja idade não segue o seletor de período. A tabela de novos registros por semana usa todas as ocorrências, independentemente do status atual.
- O bootstrap do Metabase usa títulos sem sigla, linhas para a evolução do tempo médio, colunas para períodos e horários e barras horizontais para categorias com nomes longos. Rankings de categorias mostram os 10 principais no gráfico; a tabela correspondente preserva todas as categorias.
- Cada gráfico recebe uma cor própria, com tons escuros sobre fundo claro. As tabelas usam cartões com cabeçalho, linhas alternadas e números alinhados para facilitar a comparação.
- O painel de gráficos e cada tabela de distribuição podem ocupar a tela inteira. A saída usa o mesmo botão ou a tecla Esc; a rolagem fica dentro da visualização ampliada.
- Os painéis incorporados dependem do Metabase para navegação por teclado e leitura dos gráficos. A conformidade completa deve ser conferida no navegador com o painel implantado e tecnologia assistiva.

## Fontes

- [Office for National Statistics — dashboards](https://service-manual.ons.gov.uk/data-visualisation/guidance/dashboards): hierarquia, contexto, acessibilidade e revisão periódica.
- [Office for National Statistics — textos de gráficos](https://service-manual.ons.gov.uk/data-visualisation/guidance/chart-text): títulos, unidades, períodos, fontes e alternativas textuais.
- [Metabase — boas práticas para dashboards](https://www.metabase.com/learn/metabase-basics/querying-and-dashboards/dashboards/bi-dashboard-best-practices): organização e escolha dos gráficos.
- [Metabase — tipos de visualização](https://www.metabase.com/docs/latest/questions/visualizations/visualizing-results): gráficos de barras, linhas e linhas horizontais conforme a dimensão.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): uso de cor, contraste, redimensionamento e navegação acessível.
