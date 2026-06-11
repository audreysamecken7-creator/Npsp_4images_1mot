-- Migration : ajout de la colonne last_saved_at pour les bases existantes
USE npsp_4_images_1_mot;

ALTER TABLE participations
ADD COLUMN last_saved_at DATETIME NULL AFTER completed_levels;
