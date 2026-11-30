CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    acronym VARCHAR(20) NOT NULL,
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_department_acronym UNIQUE (acronym),
    CONSTRAINT ck_department_acronym_not_blank CHECK (btrim(acronym) <> ''),
    CONSTRAINT ck_department_name_not_blank CHECK (btrim(name) <> '')
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    email VARCHAR(254) NOT NULL,
    position VARCHAR(100) NOT NULL,
    department_id UUID,
    role VARCHAR(40) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_user_email UNIQUE (email),
    CONSTRAINT fk_user_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
    CONSTRAINT ck_user_role CHECK (role IN ('ROLE_ADMIN')),
    CONSTRAINT ck_user_email_normalized CHECK (email = lower(email)),
    CONSTRAINT ck_user_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT ck_user_position_not_blank CHECK (btrim(position) <> '')
);

CREATE TABLE locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    department_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_location_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
    CONSTRAINT uk_location_department UNIQUE (name, department_id),
    CONSTRAINT ck_location_name_not_blank CHECK (btrim(name) <> '')
);

CREATE TABLE situations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(180) NOT NULL,
    category VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_situation_name_category UNIQUE (name, category),
    CONSTRAINT ck_situation_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT ck_situation_category_not_blank CHECK (btrim(category) <> '')
);

-- Estrutura compartilhada preparada para o futuro módulo móvel. O admin apenas consulta estes dados.
CREATE TABLE occurrences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    situation_id UUID NOT NULL,
    location_id UUID NOT NULL,
    reported_by UUID,
    shift VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    reported_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_occurrence_situation FOREIGN KEY (situation_id) REFERENCES situations(id) ON DELETE RESTRICT,
    CONSTRAINT fk_occurrence_location FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE RESTRICT,
    CONSTRAINT fk_occurrence_reporter FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT ck_occurrence_shift CHECK (shift IN ('MORNING', 'AFTERNOON', 'EVENING')),
    CONSTRAINT ck_occurrence_status CHECK (status IN ('OPEN', 'RESOLVED')),
    CONSTRAINT ck_occurrence_resolution CHECK (
        (status = 'OPEN' AND resolved_at IS NULL) OR
        (status = 'RESOLVED' AND resolved_at IS NOT NULL AND resolved_at >= reported_at)
    )
);

CREATE TABLE occurrence_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurrence_id UUID NOT NULL,
    user_id UUID NOT NULL,
    type VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_interaction_occurrence FOREIGN KEY (occurrence_id) REFERENCES occurrences(id) ON DELETE CASCADE,
    CONSTRAINT fk_interaction_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uk_occurrence_interaction_user UNIQUE (occurrence_id, user_id),
    CONSTRAINT ck_interaction_type CHECK (type IN ('CONFIRM', 'DENY'))
);

CREATE INDEX idx_user_department ON users(department_id);
CREATE INDEX idx_location_department ON locations(department_id);
CREATE INDEX idx_occurrence_status_reported_at ON occurrences(status, reported_at DESC);
CREATE INDEX idx_occurrence_situation ON occurrences(situation_id);
CREATE INDEX idx_occurrence_location ON occurrences(location_id);
CREATE INDEX idx_occurrence_reported_by ON occurrences(reported_by);
CREATE INDEX idx_interaction_occurrence_type ON occurrence_interactions(occurrence_id, type);
