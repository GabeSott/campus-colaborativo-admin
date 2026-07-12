# Integração com Power BI

## Fonte de dados

Conecte o Power BI ao PostgreSQL com um usuário dedicado e somente leitura. Conceda acesso apenas às views `vw_power_bi_*`; não use as credenciais da aplicação.

```sql
CREATE ROLE power_bi_reader LOGIN PASSWORD '<segredo-gerenciado-externamente>';
GRANT CONNECT ON DATABASE campus_participativo TO power_bi_reader;
GRANT USAGE ON SCHEMA public TO power_bi_reader;
GRANT SELECT ON vw_power_bi_occurrences,
                vw_power_bi_occurrences_by_situation,
                vw_power_bi_occurrences_by_location,
                vw_power_bi_occurrences_by_hour
TO power_bi_reader;
```

Use Import com atualização agendada para menor carga. Use DirectQuery apenas quando a latência quase em tempo real for necessária e monitore o banco.

## Campos e painéis

`vw_power_bi_occurrences` fornece situação, categoria, local, departamento, turno, data/hora, status, confirmações, negações, total de interações e tempo de resolução em segundos. As demais views trazem agregações por situação, local e hora.

Crie duas páginas:

1. Não resolvidas (`status = OPEN`): tabela recente e distribuições por situação, local e horário.
2. Resolvidas (`status = RESOLVED`): os mesmos elementos, mais total de interações, data de resolução e duração derivada de `resolution_seconds`.

## Incorporação

Para uso interno, prefira **Embed for your organization (user owns data)**, no qual cada usuário entra com Microsoft Entra e mantém as permissões do Power BI.

```dotenv
POWER_BI_REPORT_ID=<uuid-do-relatorio>
POWER_BI_EMBED_URL=https://app.powerbi.com/reportEmbed?reportId=<uuid>&groupId=<uuid>
```

A API valida o domínio e entrega somente essa configuração ao Angular. Nenhuma credencial Microsoft é enviada ao navegador.

Para **app owns data**, adicione ao backend um serviço de emissão de embed token usando Microsoft Entra e Power BI REST API. Use service principal com certificado em cofre de segredos; não armazene client secret no frontend.

Não use **Publicar na Web** para dados reais da instituição, pois essa modalidade torna o relatório publicamente acessível.
