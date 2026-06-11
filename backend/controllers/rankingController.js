/**
 * Contrôleur du classement
 * Retourne le classement officiel des participants ayant terminé le jeu
 */

const { pool } = require('../config/db');

/**
 * Retourne le classement d'une session (participants terminés uniquement)
 * GET /api/ranking/:sessionId
 */
async function getRanking(req, res) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);

    // Vérification que la session existe et que le classement est visible
    const [sessions] = await pool.execute(
      'SELECT id, title, ranking_visible, status FROM game_sessions WHERE id = ?',
      [sessionId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Session introuvable.',
      });
    }

    const session = sessions[0];

    // Le classement n'est visible que si l'admin l'a publié
    if (!session.ranking_visible) {
      return res.status(403).json({
        success: false,
        message: 'Le classement n\'est pas encore publié pour cette session.',
      });
    }

    // Classement : temps le plus court en premier, puis niveaux validés en cas d'égalité (ex: 4:00)
    const [ranking] = await pool.execute(
      `SELECT 
         pl.full_name,
         pl.service,
         p.total_time_seconds,
         p.finished_at,
         p.completed_levels
       FROM participations p
       INNER JOIN players pl ON pl.id = p.player_id
       WHERE p.session_id = ? AND p.status = 'completed'
       ORDER BY p.total_time_seconds ASC, p.completed_levels DESC, p.finished_at ASC`,
      [sessionId]
    );

    // Ajout du rang à chaque entrée
    const rankingWithRank = ranking.map((entry, index) => ({
      rank: index + 1,
      full_name: entry.full_name,
      service: entry.service,
      total_time_seconds: entry.total_time_seconds,
      finished_at: entry.finished_at,
      completed_levels: entry.completed_levels,
    }));

    res.json({
      success: true,
      session: {
        id: session.id,
        title: session.title,
      },
      ranking: rankingWithRank,
    });
  } catch (error) {
    console.error('Erreur getRanking:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du classement.',
    });
  }
}

module.exports = { getRanking };
