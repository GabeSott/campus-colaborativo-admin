-- Development dashboard data only. Run against the development Compose database.
-- All generated records use deterministic IDs and DEMO labels; reruns add no duplicates.
-- Existing DEMO occurrences receive updated resolution times so all chart ranges can be tested.
BEGIN;

INSERT INTO departments (id, acronym, name)
VALUES
  (md5('campus-dashboard-demo:department:library')::uuid, 'DEMO-BIB', 'DEMO - Biblioteca'),
  (md5('campus-dashboard-demo:department:classrooms')::uuid, 'DEMO-SAL', 'DEMO - Salas de aula'),
  (md5('campus-dashboard-demo:department:labs')::uuid, 'DEMO-LAB', 'DEMO - Laboratorios')
ON CONFLICT DO NOTHING;

INSERT INTO locations (id, name, department_id)
VALUES
  (md5('campus-dashboard-demo:location:reading')::uuid, 'DEMO - Sala de leitura', md5('campus-dashboard-demo:department:library')::uuid),
  (md5('campus-dashboard-demo:location:archive')::uuid, 'DEMO - Acervo', md5('campus-dashboard-demo:department:library')::uuid),
  (md5('campus-dashboard-demo:location:room101')::uuid, 'DEMO - Sala 101', md5('campus-dashboard-demo:department:classrooms')::uuid),
  (md5('campus-dashboard-demo:location:room202')::uuid, 'DEMO - Sala 202', md5('campus-dashboard-demo:department:classrooms')::uuid),
  (md5('campus-dashboard-demo:location:labA')::uuid, 'DEMO - Laboratorio A', md5('campus-dashboard-demo:department:labs')::uuid),
  (md5('campus-dashboard-demo:location:labB')::uuid, 'DEMO - Laboratorio B', md5('campus-dashboard-demo:department:labs')::uuid)
ON CONFLICT DO NOTHING;

INSERT INTO situations (id, name, category)
VALUES
  (md5('campus-dashboard-demo:situation:lights')::uuid, 'DEMO - Luzes acesas sem uso', 'Energia'),
  (md5('campus-dashboard-demo:situation:air')::uuid, 'DEMO - Ar-condicionado ligado sem uso', 'Energia'),
  (md5('campus-dashboard-demo:situation:leak')::uuid, 'DEMO - Vazamento de agua', 'Agua'),
  (md5('campus-dashboard-demo:situation:equipment')::uuid, 'DEMO - Equipamento ligado sem uso', 'Energia'),
  (md5('campus-dashboard-demo:situation:tap')::uuid, 'DEMO - Torneira aberta', 'Agua')
ON CONFLICT DO NOTHING;

WITH sample AS (
  SELECT i,
         6 + (i * 7) % 16 AS hour_of_day,
         ((CURRENT_DATE - (i % 42 + 1))::timestamp
           + make_interval(hours => 6 + (i * 7) % 16, mins => (i * 13) % 60))
           AT TIME ZONE 'America/Manaus' AS reported_at
  FROM generate_series(1, 72) AS i
)
INSERT INTO occurrences (id, situation_id, location_id, shift, status, reported_at, resolved_at)
SELECT md5('campus-dashboard-demo:occurrence:' || i)::uuid,
       (ARRAY[
         md5('campus-dashboard-demo:situation:lights')::uuid,
         md5('campus-dashboard-demo:situation:air')::uuid,
         md5('campus-dashboard-demo:situation:leak')::uuid,
         md5('campus-dashboard-demo:situation:equipment')::uuid,
         md5('campus-dashboard-demo:situation:tap')::uuid
       ])[(i - 1) % 5 + 1],
       (ARRAY[
         md5('campus-dashboard-demo:location:reading')::uuid,
         md5('campus-dashboard-demo:location:archive')::uuid,
         md5('campus-dashboard-demo:location:room101')::uuid,
         md5('campus-dashboard-demo:location:room202')::uuid,
         md5('campus-dashboard-demo:location:labA')::uuid,
         md5('campus-dashboard-demo:location:labB')::uuid
       ])[(i * 5) % 6 + 1],
       CASE WHEN hour_of_day < 12 THEN 'MORNING'
            WHEN hour_of_day < 18 THEN 'AFTERNOON'
            ELSE 'EVENING' END,
       CASE WHEN i % 3 = 0 THEN 'OPEN' ELSE 'RESOLVED' END,
       reported_at,
       CASE WHEN i % 3 = 0 THEN NULL
            ELSE reported_at +
              CASE WHEN i % 11 = 0 THEN interval '4 days'
                   WHEN i % 7 = 0 THEN interval '2 days'
                   WHEN i % 5 = 0 THEN interval '8 hours'
                   WHEN i % 2 = 0 THEN interval '2 hours'
                   ELSE interval '35 minutes' END
              + make_interval(mins => (i * 11) % 30) END
FROM sample
ON CONFLICT (id) DO UPDATE
SET resolved_at = occurrences.reported_at + (EXCLUDED.resolved_at - EXCLUDED.reported_at)
WHERE occurrences.status = 'RESOLVED'
  AND occurrences.resolved_at IS DISTINCT FROM
      occurrences.reported_at + (EXCLUDED.resolved_at - EXCLUDED.reported_at);

WITH active_users AS (
  SELECT id, row_number() OVER (ORDER BY id) AS user_number
  FROM users WHERE active = TRUE
), demo_occurrences AS (
  SELECT i, md5('campus-dashboard-demo:occurrence:' || i)::uuid AS occurrence_id
  FROM generate_series(1, 72) AS i
)
INSERT INTO occurrence_interactions (id, occurrence_id, user_id, type)
SELECT md5('campus-dashboard-demo:interaction:' || o.i || ':' || u.user_number)::uuid,
       o.occurrence_id, u.id,
       CASE WHEN (o.i + u.user_number) % 4 = 0 THEN 'DENY' ELSE 'CONFIRM' END
FROM demo_occurrences o
JOIN active_users u ON u.user_number <= 2
WHERE (o.i + u.user_number) % 3 <> 0
ON CONFLICT DO NOTHING;

COMMIT;
