-- Não remova duplicatas automaticamente: os IDs podem ser referenciados por ocorrências.
-- Se já existirem nomes equivalentes, a migração deve falhar para permitir uma
-- conciliação explícita dos registros antes de sua reaplicação.
CREATE UNIQUE INDEX uk_location_department_name_ci
    ON locations (department_id, lower(name));

CREATE UNIQUE INDEX uk_situation_name_category_ci
    ON situations (lower(name), lower(category));
