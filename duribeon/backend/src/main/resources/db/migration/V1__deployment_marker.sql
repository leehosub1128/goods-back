CREATE TABLE deployment_marker (
    id INTEGER PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);
INSERT INTO deployment_marker (id, description) VALUES (1, 'Duribeon database initialized');
