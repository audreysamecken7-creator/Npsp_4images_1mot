/**
 * Contrôleur des joueurs
 * Gère l'inscription et la récupération de la session active
 */

const { pool } = require('../config/db');
const crypto = require('crypto');
const {
  checkAndHandleTimeout,
  getElapsedSeconds,
  GAME_TIME_LIMIT_SECONDS,
} = require('../utils/participationTime');

/**
 * Génère un code joueur unique au format NPSP-XXXXXXXX
 * @returns {string} Code joueur unique
 */
function generatePlayerCode() {
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `NPSP-${randomPart}`;
}

/**
 * Enregistre un nouveau joueur avec un identifiant unique
 * POST /api/players/register
 */
async function registerPlayer(req, res) {
  try {
    const { full_name, service, phone } = req.body;

    // Validation des champs obligatoires
    if (!full_name || !full_name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le nom et prénom sont obligatoires.',
      });
    }

    if (!service || !service.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le service est obligatoire.',
      });
    }

    // Génération d'un code joueur unique (avec nouvelle tentative si collision)
    let playerCode = generatePlayerCode();
    let isUnique = false;
    let attempts = 0;

    while (!isUnique && attempts < 5) {
      const [existing] = await pool.execute(
        'SELECT id FROM players WHERE player_code = ?',
        [playerCode]
      );
      if (existing.length === 0) {
        isUnique = true;
      } else {
        playerCode = generatePlayerCode();
        attempts++;
      }
    }

    // Insertion du joueur en base de données
    const [result] = await pool.execute(
      `INSERT INTO players (player_code, full_name, service, phone)
       VALUES (?, ?, ?, ?)`,
      [playerCode, full_name.trim(), service.trim(), phone?.trim() || null]
    );

    const [players] = await pool.execute(
      'SELECT id, player_code, full_name, service, phone, created_at FROM players WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Joueur enregistré avec succès.',
      player: players[0],
    });
  } catch (error) {
    console.error('Erreur registerPlayer:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'inscription du joueur.',
    });
  }
}

/**
 * Retourne la session de jeu actuellement ouverte et accessible
 * GET /api/sessions/active
 */
async function getActiveSession(req, res) {
  try {
    const now = new Date();

    // Recherche d'une session ouverte dans la plage de dates valide
    const [sessions] = await pool.execute(
      `SELECT id, title, month_value, description, start_date, end_date, status, ranking_visible
       FROM game_sessions
       WHERE status IN ('open', 'published')
         AND start_date <= ?
         AND end_date >= ?
       ORDER BY start_date DESC
       LIMIT 1`,
      [now, now]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Aucune session de jeu n\'est actuellement disponible.',
      });
    }

    res.json({
      success: true,
      session: sessions[0],
    });
  } catch (error) {
    console.error('Erreur getActiveSession:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de la session active.',
    });
  }
}

/**
 * Démarre une participation pour un joueur sur une session
 * POST /api/participations/start
 */
async function startParticipation(req, res) {
  try {
    const { player_id, session_id } = req.body;

    if (!player_id || !session_id) {
      return res.status(400).json({
        success: false,
        message: 'player_id et session_id sont requis.',
      });
    }

    // Vérification que la session est accessible
    const [sessions] = await pool.execute(
      `SELECT id, status, start_date, end_date FROM game_sessions WHERE id = ?`,
      [session_id]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Session introuvable.',
      });
    }

    const session = sessions[0];
    const now = new Date();

    if (!['open', 'published'].includes(session.status)) {
      return res.status(403).json({
        success: false,
        message: 'Cette session n\'est pas ouverte aux participations.',
      });
    }

    if (now < new Date(session.start_date) || now > new Date(session.end_date)) {
      return res.status(403).json({
        success: false,
        message: 'La session n\'est pas accessible à cette date.',
      });
    }

    // Anti-fraude : une seule participation par joueur et par session
    const [existing] = await pool.execute(
      'SELECT * FROM participations WHERE session_id = ? AND player_id = ?',
      [session_id, player_id]
    );

    if (existing.length > 0) {
      const participation = existing[0];

      // Si déjà terminée, refuser une nouvelle participation
      if (participation.status === 'completed') {
        return res.status(409).json({
          success: false,
          message: 'Vous avez déjà participé à cette session.',
          participation,
        });
      }

      // Si en cours, reprendre la participation existante
      return res.json({
        success: true,
        message: 'Participation en cours reprise.',
        participation,
      });
    }

    // Création d'une nouvelle participation avec horodatage serveur
    const startedAt = new Date();
    const [result] = await pool.execute(
      `INSERT INTO participations (session_id, player_id, started_at, status)
       VALUES (?, ?, ?, 'in_progress')`,
      [session_id, player_id, startedAt]
    );

    const [participations] = await pool.execute(
      'SELECT * FROM participations WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Participation démarrée avec succès.',
      participation: participations[0],
    });
  } catch (error) {
    console.error('Erreur startParticipation:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors du démarrage de la participation.',
    });
  }
}

/**
 * Récupère une participation en cours pour permettre la reprise
 * GET /api/participations/resume?player_id=&session_id=
 */
async function getResumeParticipation(req, res) {
  try {
    const playerId = parseInt(req.query.player_id, 10);
    const sessionId = parseInt(req.query.session_id, 10);

    if (!playerId || !sessionId) {
      return res.status(400).json({
        success: false,
        message: 'player_id et session_id sont requis.',
      });
    }

    const [rows] = await pool.execute(
      `SELECT p.*, pl.full_name, pl.player_code
       FROM participations p
       INNER JOIN players pl ON pl.id = p.player_id
       WHERE p.player_id = ? AND p.session_id = ?`,
      [playerId, sessionId]
    );

    if (rows.length === 0) {
      return res.json({
        success: true,
        can_resume: false,
        message: 'Aucune participation trouvée.',
      });
    }

    const participation = rows[0];

    if (participation.status === 'completed') {
      return res.json({
        success: true,
        can_resume: false,
        message: 'Vous avez déjà terminé cette session.',
        participation,
      });
    }

    if (['expired', 'cancelled'].includes(participation.status)) {
      return res.json({
        success: true,
        can_resume: false,
        message: 'Cette participation n\'est plus disponible.',
        participation,
      });
    }

    // Temps de 4 min écoulé pendant l'absence : finaliser et classer
    const timeoutResult = await checkAndHandleTimeout(participation.id, participation);
    if (timeoutResult) {
      return res.json({
        success: true,
        can_resume: false,
        timed_out: true,
        message: 'Votre temps de 4 minutes est écoulé. Vous figurez au classement.',
        participation: timeoutResult,
      });
    }

    const [totalRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM levels WHERE session_id = ? AND is_active = 1',
      [sessionId]
    );

    res.json({
      success: true,
      can_resume: true,
      message: 'Participation en cours retrouvée.',
      participation: {
        id: participation.id,
        player_id: participation.player_id,
        session_id: participation.session_id,
        completed_levels: participation.completed_levels,
        current_level: participation.completed_levels + 1,
        total_levels: totalRows[0].total,
        status: participation.status,
        started_at: participation.started_at,
        last_saved_at: participation.last_saved_at,
        player_name: participation.full_name,
        player_code: participation.player_code,
        remaining_seconds: GAME_TIME_LIMIT_SECONDS - getElapsedSeconds(participation.started_at),
        time_limit_seconds: GAME_TIME_LIMIT_SECONDS,
      },
    });
  } catch (error) {
    console.error('Erreur getResumeParticipation:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de la progression.',
    });
  }
}

module.exports = {
  registerPlayer,
  getActiveSession,
  startParticipation,
  getResumeParticipation,
};
