CREATE VIEW vw_analytics_occurrences AS
SELECT
    o.id AS occurrence_id,
    o.status,
    s.id AS situation_id,
    s.name AS situation_name,
    s.category,
    l.id AS location_id,
    l.name AS location_name,
    d.id AS department_id,
    d.acronym AS department_acronym,
    d.name AS department_name,
    o.shift,
    o.reported_at,
    o.resolved_at,
    EXTRACT(HOUR FROM o.reported_at AT TIME ZONE 'America/Manaus')::INTEGER AS reported_hour,
    COUNT(i.id) FILTER (WHERE i.type = 'CONFIRM')::INTEGER AS confirmations,
    COUNT(i.id) FILTER (WHERE i.type = 'DENY')::INTEGER AS denials,
    COUNT(i.id)::INTEGER AS total_interactions,
    CASE
        WHEN o.resolved_at IS NOT NULL
        THEN EXTRACT(EPOCH FROM (o.resolved_at - o.reported_at))::BIGINT
        ELSE NULL
    END AS resolution_seconds
FROM occurrences o
JOIN situations s ON s.id = o.situation_id
JOIN locations l ON l.id = o.location_id
JOIN departments d ON d.id = l.department_id
LEFT JOIN occurrence_interactions i ON i.occurrence_id = o.id
GROUP BY o.id, s.id, l.id, d.id;

CREATE VIEW vw_analytics_occurrences_by_situation AS
SELECT status, situation_id, situation_name, category, COUNT(*)::BIGINT AS occurrence_count
FROM vw_analytics_occurrences
GROUP BY status, situation_id, situation_name, category;

CREATE VIEW vw_analytics_occurrences_by_location AS
SELECT status, location_id, location_name, department_id, department_acronym, COUNT(*)::BIGINT AS occurrence_count
FROM vw_analytics_occurrences
GROUP BY status, location_id, location_name, department_id, department_acronym;

CREATE VIEW vw_analytics_occurrences_by_hour AS
SELECT status, reported_hour, COUNT(*)::BIGINT AS occurrence_count
FROM vw_analytics_occurrences
GROUP BY status, reported_hour;

DROP VIEW vw_power_bi_occurrences_by_situation;
DROP VIEW vw_power_bi_occurrences_by_location;
DROP VIEW vw_power_bi_occurrences_by_hour;
DROP VIEW vw_power_bi_occurrences;
