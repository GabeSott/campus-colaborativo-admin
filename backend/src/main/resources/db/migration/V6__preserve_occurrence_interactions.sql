ALTER TABLE occurrence_interactions
    DROP CONSTRAINT fk_interaction_user;

ALTER TABLE occurrence_interactions
    ADD CONSTRAINT fk_interaction_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;
