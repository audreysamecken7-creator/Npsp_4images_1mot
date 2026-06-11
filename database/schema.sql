-- ============================================================
-- Script SQL - NPSP 4 Images + 1 Mot
-- Base de données MySQL pour le jeu de sensibilisation NPSP-CI
-- ============================================================

-- Création de la base de données avec encodage UTF-8
CREATE DATABASE IF NOT EXISTS npsp_4_images_1_mot
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE npsp_4_images_1_mot;

-- ============================================================
-- Table des sessions de jeu
-- Une session représente une édition du jeu (ex: mois Responsabilité)
-- ============================================================
CREATE TABLE game_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    month_value VARCHAR(100) NOT NULL DEFAULT 'Responsabilité',
    description TEXT NULL,
    start_date DATETIME NOT NULL,
    end_date DATETIME NOT NULL,
    status ENUM('draft','open','closed','published') DEFAULT 'draft',
    ranking_visible TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- Table des niveaux
-- Chaque niveau contient un mot à deviner pour une session donnée
-- ============================================================
CREATE TABLE levels (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    level_number INT NOT NULL,
    answer VARCHAR(100) NOT NULL,
    hint VARCHAR(255) NULL,
    is_active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_levels_session
        FOREIGN KEY (session_id) REFERENCES game_sessions(id)
        ON DELETE CASCADE,

    UNIQUE(session_id, level_number)
);

-- ============================================================
-- Table des images par niveau (4 images par niveau)
-- ============================================================
CREATE TABLE level_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    level_id INT NOT NULL,
    image_url VARCHAR(255) NOT NULL,
    image_order INT NOT NULL,

    CONSTRAINT fk_level_images_level
        FOREIGN KEY (level_id) REFERENCES levels(id)
        ON DELETE CASCADE,

    UNIQUE(level_id, image_order)
);

-- ============================================================
-- Table des lettres proposées par niveau
-- Inclut les lettres du mot + éventuels distracteurs
-- ============================================================
CREATE TABLE level_letters (
    id INT AUTO_INCREMENT PRIMARY KEY,
    level_id INT NOT NULL,
    letter CHAR(1) NOT NULL,
    letter_order INT NOT NULL,

    CONSTRAINT fk_level_letters_level
        FOREIGN KEY (level_id) REFERENCES levels(id)
        ON DELETE CASCADE
);

-- ============================================================
-- Table des joueurs (agents NPSP-CI)
-- ============================================================
CREATE TABLE players (
    id INT AUTO_INCREMENT PRIMARY KEY,
    player_code VARCHAR(50) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    service VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- Table des participations (une par joueur et par session)
-- ============================================================
CREATE TABLE participations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    player_id INT NOT NULL,
    started_at DATETIME NOT NULL,
    finished_at DATETIME NULL,
    total_time_seconds INT NULL,
    completed_levels INT DEFAULT 0,
    last_saved_at DATETIME NULL,
    status ENUM('in_progress','completed','expired','cancelled') DEFAULT 'in_progress',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_participations_session
        FOREIGN KEY (session_id) REFERENCES game_sessions(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_participations_player
        FOREIGN KEY (player_id) REFERENCES players(id)
        ON DELETE CASCADE,

    UNIQUE(session_id, player_id)
);

-- ============================================================
-- Table des réponses données par les joueurs
-- Enregistre chaque tentative pour traçabilité
-- ============================================================
CREATE TABLE player_answers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    participation_id INT NOT NULL,
    level_id INT NOT NULL,
    answer_given VARCHAR(100) NOT NULL,
    is_correct TINYINT(1) DEFAULT 0,
    attempt_number INT DEFAULT 1,
    answered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_answers_participation
        FOREIGN KEY (participation_id) REFERENCES participations(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_answers_level
        FOREIGN KEY (level_id) REFERENCES levels(id)
        ON DELETE CASCADE
);

-- ============================================================
-- Vue du classement officiel
-- Uniquement les participations terminées, triées par temps
-- ============================================================
CREATE VIEW ranking_view AS
SELECT 
    p.id AS participation_id,
    gs.title AS game_session,
    pl.player_code,
    pl.full_name,
    pl.service,
    pl.phone,
    p.completed_levels,
    p.total_time_seconds,
    p.started_at,
    p.finished_at,
    p.status
FROM participations p
INNER JOIN players pl ON pl.id = p.player_id
INNER JOIN game_sessions gs ON gs.id = p.session_id
WHERE p.status = 'completed'
ORDER BY 
    p.total_time_seconds ASC,
    p.completed_levels DESC,
    p.finished_at ASC;

-- ============================================================
-- Données de démonstration (session exemple avec 2 niveaux)
-- ============================================================
INSERT INTO game_sessions (title, month_value, description, start_date, end_date, status, ranking_visible)
VALUES (
    'Mois de la Responsabilité - Édition 1',
    'Responsabilité',
    'Découvrez la valeur de la responsabilité à travers des mots illustrés par 4 images.',
    NOW(),
    DATE_ADD(NOW(), INTERVAL 30 DAY),
    'open',
    1
);

-- Niveau 1 : ENGAGEMENT
INSERT INTO levels (session_id, level_number, answer, hint)
VALUES (1, 1, 'ENGAGEMENT', 'Tenir ses promesses');

INSERT INTO level_letters (level_id, letter, letter_order) VALUES
(1, 'E', 1), (1, 'N', 2), (1, 'G', 3), (1, 'A', 4),
(1, 'G', 5), (1, 'E', 6), (1, 'M', 7), (1, 'E', 8),
(1, 'N', 9), (1, 'T', 10), (1, 'X', 11), (1, 'R', 12);

-- Niveau 2 : INTEGRITE
INSERT INTO levels (session_id, level_number, answer, hint)
VALUES (1, 2, 'INTEGRITE', 'Agir avec honnêteté');

INSERT INTO level_letters (level_id, letter, letter_order) VALUES
(2, 'I', 1), (2, 'N', 2), (2, 'T', 3), (2, 'E', 4),
(2, 'G', 5), (2, 'R', 6), (2, 'I', 7), (2, 'T', 8),
(2, 'E', 9), (2, 'A', 10), (2, 'B', 11), (2, 'C', 12);
