/**
 * Contrôleur administrateur
 * Gère l'authentification, les sessions, niveaux, résultats et export Excel
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const { pool } = require('../config/db');

/**
 * Authentifie l'administrateur et retourne un token JWT
 * POST /api/admin/login
 */
async function login(req, res) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Nom d\'utilisateur et mot de passe requis.',
      });
    }

    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;

    // Vérification du nom d'utilisateur
    if (username !== adminUsername) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects.',
      });
    }

    // Vérification du mot de passe avec bcrypt
    const isValidPassword = adminPasswordHash
      ? await bcrypt.compare(password, adminPasswordHash)
      : password === 'admin123'; // Fallback développement uniquement

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects.',
      });
    }

    // Génération du token JWT
    const token = jwt.sign(
      { username: adminUsername, role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      success: true,
      message: 'Connexion réussie.',
      token,
      admin: { username: adminUsername },
    });
  } catch (error) {
    console.error('Erreur login:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la connexion.',
    });
  }
}

/**
 * Crée une nouvelle session de jeu
 * POST /api/admin/sessions
 */
async function createSession(req, res) {
  try {
    const { title, month_value, description, start_date, end_date, status } = req.body;

    if (!title || !start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'title, start_date et end_date sont obligatoires.',
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO game_sessions (title, month_value, description, start_date, end_date, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        title,
        month_value || 'Responsabilité',
        description || null,
        start_date,
        end_date,
        status || 'draft',
      ]
    );

    const [sessions] = await pool.execute('SELECT * FROM game_sessions WHERE id = ?', [result.insertId]);

    res.status(201).json({
      success: true,
      message: 'Session créée avec succès.',
      session: sessions[0],
    });
  } catch (error) {
    console.error('Erreur createSession:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la création de la session.' });
  }
}

/**
 * Liste toutes les sessions de jeu
 * GET /api/admin/sessions
 */
async function getSessions(req, res) {
  try {
    const [sessions] = await pool.execute(
      'SELECT * FROM game_sessions ORDER BY created_at DESC'
    );

    res.json({ success: true, sessions });
  } catch (error) {
    console.error('Erreur getSessions:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des sessions.' });
  }
}

/**
 * Met à jour le statut d'une session (ouvrir, clôturer, publier)
 * PUT /api/admin/sessions/:id/status
 */
async function updateSessionStatus(req, res) {
  try {
    const sessionId = parseInt(req.params.id, 10);
    const { status } = req.body;

    const validStatuses = ['draft', 'open', 'closed', 'published'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Statut invalide. Valeurs acceptées : draft, open, closed, published.',
      });
    }

    await pool.execute('UPDATE game_sessions SET status = ? WHERE id = ?', [status, sessionId]);

    const [sessions] = await pool.execute('SELECT * FROM game_sessions WHERE id = ?', [sessionId]);

    res.json({
      success: true,
      message: `Session mise à jour : statut "${status}".`,
      session: sessions[0],
    });
  } catch (error) {
    console.error('Erreur updateSessionStatus:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour du statut.' });
  }
}

/**
 * Active ou désactive la visibilité du classement
 * PUT /api/admin/sessions/:id/ranking-visibility
 */
async function updateRankingVisibility(req, res) {
  try {
    const sessionId = parseInt(req.params.id, 10);
    const { ranking_visible } = req.body;

    await pool.execute(
      'UPDATE game_sessions SET ranking_visible = ? WHERE id = ?',
      [ranking_visible ? 1 : 0, sessionId]
    );

    const [sessions] = await pool.execute('SELECT * FROM game_sessions WHERE id = ?', [sessionId]);

    res.json({
      success: true,
      message: ranking_visible ? 'Classement publié.' : 'Classement masqué.',
      session: sessions[0],
    });
  } catch (error) {
    console.error('Erreur updateRankingVisibility:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour de la visibilité.' });
  }
}

/**
 * Crée un nouveau niveau pour une session
 * POST /api/admin/levels
 */
async function createLevel(req, res) {
  try {
    const { session_id, level_number, answer, hint } = req.body;

    if (!session_id || !level_number || !answer) {
      return res.status(400).json({
        success: false,
        message: 'session_id, level_number et answer sont obligatoires.',
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO levels (session_id, level_number, answer, hint)
       VALUES (?, ?, ?, ?)`,
      [session_id, level_number, answer.toUpperCase().trim(), hint || null]
    );

    const [levels] = await pool.execute('SELECT id, session_id, level_number, hint, is_active FROM levels WHERE id = ?', [
      result.insertId,
    ]);

    res.status(201).json({
      success: true,
      message: 'Niveau créé avec succès.',
      level: levels[0],
    });
  } catch (error) {
    console.error('Erreur createLevel:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Ce numéro de niveau existe déjà pour cette session.',
      });
    }
    res.status(500).json({ success: false, message: 'Erreur lors de la création du niveau.' });
  }
}

/**
 * Liste les niveaux d'une session
 * GET /api/admin/sessions/:sessionId/levels
 */
async function getLevels(req, res) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);

    const [levels] = await pool.execute(
      `SELECT l.id, l.session_id, l.level_number, l.answer, l.hint, l.is_active,
              (SELECT COUNT(*) FROM level_images WHERE level_id = l.id) AS image_count,
              (SELECT COUNT(*) FROM level_letters WHERE level_id = l.id) AS letter_count
       FROM levels l
       WHERE l.session_id = ?
       ORDER BY l.level_number ASC`,
      [sessionId]
    );

    // Récupération des images existantes pour l'aperçu admin (4 emplacements)
    if (levels.length > 0) {
      const levelIds = levels.map((level) => level.id);
      const placeholders = levelIds.map(() => '?').join(',');
      const [images] = await pool.execute(
        `SELECT level_id, image_url, image_order
         FROM level_images
         WHERE level_id IN (${placeholders})
         ORDER BY image_order ASC`,
        levelIds
      );

      for (const level of levels) {
        level.images = images
          .filter((img) => img.level_id === level.id)
          .map((img) => ({
            image_url: `/uploads/${img.image_url.split('/').pop()}`,
            image_order: img.image_order,
          }));
      }
    }

    res.json({ success: true, levels });
  } catch (error) {
    console.error('Erreur getLevels:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des niveaux.' });
  }
}

/**
 * Met à jour un niveau (réponse, indice)
 * PUT /api/admin/levels/:id
 */
async function updateLevel(req, res) {
  try {
    const levelId = parseInt(req.params.id, 10);
    const { answer, hint, is_active } = req.body;

    const updates = [];
    const values = [];

    if (answer !== undefined) {
      updates.push('answer = ?');
      values.push(answer.toUpperCase().trim());
    }
    if (hint !== undefined) {
      updates.push('hint = ?');
      values.push(hint);
    }
    if (is_active !== undefined) {
      updates.push('is_active = ?');
      values.push(is_active ? 1 : 0);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucune donnée à mettre à jour.' });
    }

    values.push(levelId);
    await pool.execute(`UPDATE levels SET ${updates.join(', ')} WHERE id = ?`, values);

    const [levels] = await pool.execute(
      'SELECT id, session_id, level_number, answer, hint, is_active FROM levels WHERE id = ?',
      [levelId]
    );

    res.json({ success: true, message: 'Niveau mis à jour.', level: levels[0] });
  } catch (error) {
    console.error('Erreur updateLevel:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour du niveau.' });
  }
}

/**
 * Supprime un niveau et ses images/lettres associées
 * DELETE /api/admin/levels/:id
 */
async function deleteLevel(req, res) {
  try {
    const levelId = parseInt(req.params.id, 10);

    // Suppression des fichiers images associés
    const [images] = await pool.execute('SELECT image_url FROM level_images WHERE level_id = ?', [levelId]);
    for (const img of images) {
      const filename = img.image_url.split('/').pop();
      const filePath = path.join(__dirname, '..', 'uploads', filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await pool.execute('DELETE FROM levels WHERE id = ?', [levelId]);

    res.json({ success: true, message: 'Niveau supprimé avec succès.' });
  } catch (error) {
    console.error('Erreur deleteLevel:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression du niveau.' });
  }
}

/**
 * Supprime un fichier image du disque
 * @param {string} imageUrl - Nom ou chemin du fichier en base
 */
function deleteImageFile(imageUrl) {
  const filename = imageUrl.split('/').pop();
  const filePath = path.join(__dirname, '..', 'uploads', filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

/**
 * Importe une ou plusieurs images d'un niveau via Multer
 * POST /api/admin/levels/:id/images
 *
 * Modes supportés :
 * - image_order (1-4) + 1 fichier : remplace uniquement cet emplacement
 * - replace_all=true + plusieurs fichiers : remplace toutes les images
 * - plusieurs fichiers sans replace_all : ajoute aux emplacements libres (max 4 au total)
 */
async function uploadLevelImages(req, res) {
  try {
    const levelId = parseInt(req.params.id, 10);
    const files = req.files || [];
    const imageOrder = req.body.image_order ? parseInt(req.body.image_order, 10) : null;
    const replaceAll = req.body.replace_all === 'true' || req.body.replace_all === true;

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Aucune image reçue.',
      });
    }

    const [levels] = await pool.execute('SELECT id FROM levels WHERE id = ?', [levelId]);
    if (levels.length === 0) {
      return res.status(404).json({ success: false, message: 'Niveau introuvable.' });
    }

    const [existingImages] = await pool.execute(
      'SELECT id, image_url, image_order FROM level_images WHERE level_id = ? ORDER BY image_order ASC',
      [levelId]
    );

    const savedImages = [];

    // Mode 1 : remplacement d'un seul emplacement (image 1, 2, 3 ou 4)
    if (imageOrder) {
      if (imageOrder < 1 || imageOrder > 4) {
        return res.status(400).json({
          success: false,
          message: 'image_order doit être entre 1 et 4.',
        });
      }

      if (files.length > 1) {
        return res.status(400).json({
          success: false,
          message: 'Un seul fichier par emplacement. Utilisez image_order avec 1 fichier.',
        });
      }

      const existingAtSlot = existingImages.find((img) => img.image_order === imageOrder);
      if (existingAtSlot) {
        deleteImageFile(existingAtSlot.image_url);
        await pool.execute('DELETE FROM level_images WHERE id = ?', [existingAtSlot.id]);
      }

      const file = files[0];
      await pool.execute(
        'INSERT INTO level_images (level_id, image_url, image_order) VALUES (?, ?, ?)',
        [levelId, file.filename, imageOrder]
      );
      savedImages.push({ image_url: `/uploads/${file.filename}`, image_order: imageOrder });

      return res.json({
        success: true,
        message: `Image ${imageOrder} importée avec succès.`,
        images: savedImages,
      });
    }

    // Mode 2 : remplacement complet (4 images sélectionnées d'un coup)
    if (replaceAll || files.length === 4) {
      for (const img of existingImages) {
        deleteImageFile(img.image_url);
      }
      await pool.execute('DELETE FROM level_images WHERE level_id = ?', [levelId]);

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const order = i + 1;
        await pool.execute(
          'INSERT INTO level_images (level_id, image_url, image_order) VALUES (?, ?, ?)',
          [levelId, file.filename, order]
        );
        savedImages.push({ image_url: `/uploads/${file.filename}`, image_order: order });
      }

      return res.json({
        success: true,
        message: `${savedImages.length} image(s) importée(s) avec succès (remplacement complet).`,
        images: savedImages,
      });
    }

    // Mode 3 : ajout progressif aux emplacements libres
    const usedOrders = new Set(existingImages.map((img) => img.image_order));
    const freeOrders = [1, 2, 3, 4].filter((order) => !usedOrders.has(order));

    if (files.length > freeOrders.length) {
      return res.status(400).json({
        success: false,
        message: `Il reste ${freeOrders.length} emplacement(s) libre(s). Sélectionnez ${freeOrders.length} image(s) maximum ou remplacez une image individuellement.`,
      });
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const order = freeOrders[i];
      await pool.execute(
        'INSERT INTO level_images (level_id, image_url, image_order) VALUES (?, ?, ?)',
        [levelId, file.filename, order]
      );
      savedImages.push({ image_url: `/uploads/${file.filename}`, image_order: order });
    }

    res.json({
      success: true,
      message: `${savedImages.length} image(s) ajoutée(s). Total : ${existingImages.length + savedImages.length}/4.`,
      images: savedImages,
    });
  } catch (error) {
    console.error('Erreur uploadLevelImages:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'import des images.' });
  }
}

/**
 * Enregistre les lettres proposées pour un niveau
 * POST /api/admin/levels/:id/letters
 */
async function saveLevelLetters(req, res) {
  try {
    const levelId = parseInt(req.params.id, 10);
    const { letters } = req.body;

    if (!letters || !Array.isArray(letters) || letters.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Le tableau "letters" est requis (ex: ["E","N","G","A"]).',
      });
    }

    const [levels] = await pool.execute('SELECT id FROM levels WHERE id = ?', [levelId]);
    if (levels.length === 0) {
      return res.status(404).json({ success: false, message: 'Niveau introuvable.' });
    }

    // Remplacement des lettres existantes
    await pool.execute('DELETE FROM level_letters WHERE level_id = ?', [levelId]);

    for (let i = 0; i < letters.length; i++) {
      const letter = String(letters[i]).toUpperCase().trim().charAt(0);
      if (letter) {
        await pool.execute(
          'INSERT INTO level_letters (level_id, letter, letter_order) VALUES (?, ?, ?)',
          [levelId, letter, i + 1]
        );
      }
    }

    const [saved] = await pool.execute(
      'SELECT letter, letter_order FROM level_letters WHERE level_id = ? ORDER BY letter_order',
      [levelId]
    );

    res.json({
      success: true,
      message: 'Lettres enregistrées avec succès.',
      letters: saved,
    });
  } catch (error) {
    console.error('Erreur saveLevelLetters:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'enregistrement des lettres.' });
  }
}

/**
 * Consulte les résultats et participations d'une session
 * GET /api/admin/results/:sessionId
 */
async function getResults(req, res) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);

    const orderClause = `
       ORDER BY 
         CASE p.status WHEN 'completed' THEN 0 ELSE 1 END,
         p.total_time_seconds ASC,
         p.finished_at ASC`;

    const fromClause = `
       FROM participations p
       INNER JOIN players pl ON pl.id = p.player_id
       WHERE p.session_id = ?`;

    let results;

    try {
      const [rows] = await pool.execute(
        `SELECT p.id AS participation_id, pl.id AS player_id, pl.player_code,
                pl.full_name, pl.service, pl.phone, p.started_at, p.finished_at,
                p.last_saved_at, p.total_time_seconds, p.completed_levels, p.status
         ${fromClause} ${orderClause}`,
        [sessionId]
      );
      results = rows;
    } catch (dbError) {
      if (dbError.code !== 'ER_BAD_FIELD_ERROR') throw dbError;
      const [rows] = await pool.execute(
        `SELECT p.id AS participation_id, pl.id AS player_id, pl.player_code,
                pl.full_name, pl.service, pl.phone, p.started_at, p.finished_at,
                p.total_time_seconds, p.completed_levels, p.status
         ${fromClause} ${orderClause}`,
        [sessionId]
      );
      results = rows;
    }

    res.json({ success: true, results });
  } catch (error) {
    console.error('Erreur getResults:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des résultats.' });
  }
}

/**
 * Exporte le classement au format Excel
 * GET /api/admin/results/:sessionId/export
 */
async function exportResultsExcel(req, res) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);

    const [sessions] = await pool.execute('SELECT title FROM game_sessions WHERE id = ?', [sessionId]);
    if (sessions.length === 0) {
      return res.status(404).json({ success: false, message: 'Session introuvable.' });
    }

    const [results] = await pool.execute(
      `SELECT 
         pl.player_code AS 'Code joueur',
         pl.full_name AS 'Nom et prénom',
         pl.service AS 'Service',
         pl.phone AS 'Téléphone',
         p.completed_levels AS 'Niveaux validés',
         p.total_time_seconds AS 'Temps (secondes)',
         p.started_at AS 'Début',
         p.finished_at AS 'Fin',
         p.status AS 'Statut'
       FROM participations p
       INNER JOIN players pl ON pl.id = p.player_id
       WHERE p.session_id = ? AND p.status = 'completed'
       ORDER BY p.total_time_seconds ASC, p.completed_levels DESC, p.finished_at ASC`,
      [sessionId]
    );

    // Ajout du rang
    const dataWithRank = results.map((row, index) => ({
      Rang: index + 1,
      ...row,
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataWithRank);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Classement');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    const filename = `classement-session-${sessionId}.xlsx`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (error) {
    console.error('Erreur exportResultsExcel:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'export Excel.' });
  }
}

/**
 * Supprime un joueur et toutes ses données associées (participations, réponses)
 * DELETE /api/admin/players/:id
 */
async function deletePlayer(req, res) {
  try {
    const playerId = parseInt(req.params.id, 10);

    const [players] = await pool.execute(
      'SELECT id, full_name, player_code FROM players WHERE id = ?',
      [playerId]
    );

    if (players.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Joueur introuvable.',
      });
    }

    // CASCADE supprime participations et réponses associées
    await pool.execute('DELETE FROM players WHERE id = ?', [playerId]);

    res.json({
      success: true,
      message: `Joueur "${players[0].full_name}" supprimé avec succès.`,
    });
  } catch (error) {
    console.error('Erreur deletePlayer:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la suppression du joueur.',
    });
  }
}

/**
 * Annule une participation (anti-fraude / modération admin)
 * PUT /api/admin/participations/:id/cancel
 */
async function cancelParticipation(req, res) {
  try {
    const participationId = parseInt(req.params.id, 10);

    await pool.execute(
      `UPDATE participations SET status = 'cancelled' WHERE id = ?`,
      [participationId]
    );

    res.json({ success: true, message: 'Participation annulée.' });
  } catch (error) {
    console.error('Erreur cancelParticipation:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'annulation.' });
  }
}

module.exports = {
  login,
  createSession,
  getSessions,
  updateSessionStatus,
  updateRankingVisibility,
  createLevel,
  getLevels,
  updateLevel,
  deleteLevel,
  uploadLevelImages,
  saveLevelLetters,
  getResults,
  exportResultsExcel,
  deletePlayer,
  cancelParticipation,
};
