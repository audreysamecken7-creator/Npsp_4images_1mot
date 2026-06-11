/**
 * Contrôleur du jeu
 * Gère les niveaux, la validation des réponses et la limite de 4 minutes
 */

const { pool } = require('../config/db');
const {
  getElapsedSeconds,
  finalizeOnTimeout,
  checkAndHandleTimeout,
  GAME_TIME_LIMIT_SECONDS,
} = require('../utils/participationTime');

/**
 * Vérifie que la participation appartient au joueur et est valide
 */
async function verifyParticipation(participationId, playerId) {
  const [rows] = await pool.execute(
    `SELECT p.*, gs.status AS session_status, gs.end_date
     FROM participations p
     INNER JOIN game_sessions gs ON gs.id = p.session_id
     WHERE p.id = ? AND p.player_id = ?`,
    [participationId, playerId]
  );

  if (rows.length === 0) return null;

  const participation = rows[0];

  if (
    participation.status === 'in_progress' &&
    (participation.session_status === 'closed' || new Date() > new Date(participation.end_date))
  ) {
    await pool.execute(
      `UPDATE participations SET status = 'expired' WHERE id = ?`,
      [participationId]
    );
    participation.status = 'expired';
  }

  return participation;
}

/**
 * GET /api/game/:participationId/current-level
 */
async function getCurrentLevel(req, res) {
  try {
    const participationId = parseInt(req.params.participationId, 10);
    const playerId = parseInt(req.query.player_id || req.headers['x-player-id'], 10);

    if (!playerId) {
      return res.status(400).json({
        success: false,
        message: 'player_id requis pour accéder au jeu.',
      });
    }

    const participation = await verifyParticipation(participationId, playerId);

    if (!participation) {
      return res.status(403).json({
        success: false,
        message: 'Participation invalide ou accès non autorisé.',
      });
    }

    if (participation.status === 'completed') {
      return res.json({
        success: true,
        completed: true,
        participation: {
          total_time_seconds: participation.total_time_seconds,
          finished_at: participation.finished_at,
          completed_levels: participation.completed_levels,
        },
      });
    }

    if (participation.status !== 'in_progress') {
      return res.status(403).json({
        success: false,
        message: 'Cette participation n\'est plus en cours.',
        status: participation.status,
      });
    }

    // Vérification de la limite de 4 minutes
    const timeoutResult = await checkAndHandleTimeout(participationId, participation);
    if (timeoutResult) {
      return res.json({
        success: true,
        timed_out: true,
        completed: true,
        message: 'Temps écoulé ! Vous figurez au classement avec 4:00.',
        participation: timeoutResult,
      });
    }

    const currentLevelNumber = participation.completed_levels + 1;

    const [levels] = await pool.execute(
      `SELECT id, session_id, level_number, hint, is_active
       FROM levels
       WHERE session_id = ? AND level_number = ? AND is_active = 1`,
      [participation.session_id, currentLevelNumber]
    );

    if (levels.length === 0) {
      return res.json({
        success: true,
        completed: true,
        message: 'Tous les niveaux ont été validés.',
        participation: {
          total_time_seconds: participation.total_time_seconds,
          finished_at: participation.finished_at,
        },
      });
    }

    const level = levels[0];

    const [images] = await pool.execute(
      `SELECT id, image_url, image_order FROM level_images
       WHERE level_id = ? ORDER BY image_order ASC`,
      [level.id]
    );

    const [letters] = await pool.execute(
      `SELECT id, letter, letter_order FROM level_letters
       WHERE level_id = ? ORDER BY letter_order ASC`,
      [level.id]
    );

    const [answerLength] = await pool.execute(
      'SELECT CHAR_LENGTH(answer) AS word_length FROM levels WHERE id = ?',
      [level.id]
    );

    const elapsed = getElapsedSeconds(participation.started_at);

    res.json({
      success: true,
      level: {
        id: level.id,
        level_number: level.level_number,
        hint: level.hint,
        word_length: answerLength[0].word_length,
        images: images.map((img) => ({
          ...img,
          image_url: `/uploads/${img.image_url.split('/').pop()}`,
        })),
        letters: letters.map((l) => ({ id: l.id, letter: l.letter, letter_order: l.letter_order })),
      },
      participation: {
        id: participation.id,
        started_at: participation.started_at,
        completed_levels: participation.completed_levels,
        total_levels: await getTotalLevels(participation.session_id),
        elapsed_seconds: elapsed,
        time_limit_seconds: GAME_TIME_LIMIT_SECONDS,
        remaining_seconds: GAME_TIME_LIMIT_SECONDS - elapsed,
      },
    });
  } catch (error) {
    console.error('Erreur getCurrentLevel:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du niveau courant.',
    });
  }
}

async function getTotalLevels(sessionId) {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM levels WHERE session_id = ? AND is_active = 1',
    [sessionId]
  );
  return rows[0].total;
}

/**
 * POST /api/game/:participationId/submit-answer
 */
async function submitAnswer(req, res) {
  try {
    const participationId = parseInt(req.params.participationId, 10);
    const { player_id, level_id, answer } = req.body;

    if (!player_id || !level_id || !answer) {
      return res.status(400).json({
        success: false,
        message: 'player_id, level_id et answer sont requis.',
      });
    }

    const participation = await verifyParticipation(participationId, player_id);

    if (!participation || participation.status !== 'in_progress') {
      return res.status(403).json({
        success: false,
        message: 'Participation invalide ou terminée.',
      });
    }

    // Temps écoulé : finaliser et classer le joueur
    const timeoutResult = await checkAndHandleTimeout(participationId, participation);
    if (timeoutResult) {
      return res.json({
        success: true,
        timed_out: true,
        completed: true,
        total_time_seconds: timeoutResult.total_time_seconds,
        completed_levels: timeoutResult.completed_levels,
        message: 'Temps écoulé ! Vous figurez au classement avec 4:00.',
      });
    }

    const expectedLevelNumber = participation.completed_levels + 1;

    const [levels] = await pool.execute(
      `SELECT id, level_number, answer FROM levels
       WHERE id = ? AND session_id = ? AND is_active = 1`,
      [level_id, participation.session_id]
    );

    if (levels.length === 0) {
      return res.status(404).json({ success: false, message: 'Niveau introuvable.' });
    }

    const level = levels[0];

    if (level.level_number !== expectedLevelNumber) {
      return res.status(403).json({
        success: false,
        message: 'Accès au niveau non autorisé. Validez les niveaux dans l\'ordre.',
      });
    }

    const normalizedAnswer = answer.trim().toUpperCase().replace(/\s/g, '');
    const normalizedSolution = level.answer.trim().toUpperCase().replace(/\s/g, '');
    const isCorrect = normalizedAnswer === normalizedSolution;

    const [attempts] = await pool.execute(
      `SELECT COUNT(*) AS count FROM player_answers
       WHERE participation_id = ? AND level_id = ?`,
      [participationId, level_id]
    );
    const attemptNumber = attempts[0].count + 1;

    await pool.execute(
      `INSERT INTO player_answers (participation_id, level_id, answer_given, is_correct, attempt_number)
       VALUES (?, ?, ?, ?, ?)`,
      [participationId, level_id, normalizedAnswer, isCorrect ? 1 : 0, attemptNumber]
    );

    if (!isCorrect) {
      return res.json({
        success: true,
        correct: false,
        completed: false,
        message: 'Réponse incorrecte. Réessayez !',
      });
    }

    const newCompletedLevels = participation.completed_levels + 1;
    const totalLevels = await getTotalLevels(participation.session_id);
    const isGameCompleted = newCompletedLevels >= totalLevels;

    if (isGameCompleted) {
      const finishedAt = new Date();
      const startedAt = new Date(participation.started_at);
      const rawTime = Math.floor((finishedAt - startedAt) / 1000);
      const totalTimeSeconds = Math.min(rawTime, GAME_TIME_LIMIT_SECONDS);

      await pool.execute(
        `UPDATE participations
         SET completed_levels = ?, status = 'completed', finished_at = ?, total_time_seconds = ?
         WHERE id = ?`,
        [newCompletedLevels, finishedAt, totalTimeSeconds, participationId]
      );

      return res.json({
        success: true,
        correct: true,
        completed: true,
        total_time_seconds: totalTimeSeconds,
        message: 'Félicitations ! Vous avez terminé tous les niveaux.',
      });
    }

    await pool.execute(
      'UPDATE participations SET completed_levels = ? WHERE id = ?',
      [newCompletedLevels, participationId]
    );

    res.json({
      success: true,
      correct: true,
      completed: false,
      nextLevel: true,
      completed_levels: newCompletedLevels,
      message: 'Bonne réponse ! Niveau suivant débloqué.',
    });
  } catch (error) {
    console.error('Erreur submitAnswer:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la validation de la réponse.',
    });
  }
}

/**
 * POST /api/game/:participationId/handle-timeout
 * Appelé par le frontend quand le compte à rebours atteint 0
 */
async function handleTimeout(req, res) {
  try {
    const participationId = parseInt(req.params.participationId, 10);
    const playerId = parseInt(req.body.player_id, 10);

    if (!playerId) {
      return res.status(400).json({ success: false, message: 'player_id requis.' });
    }

    const participation = await verifyParticipation(participationId, playerId);

    if (!participation) {
      return res.status(403).json({ success: false, message: 'Participation invalide.' });
    }

    if (participation.status === 'completed') {
      return res.json({
        success: true,
        timed_out: participation.total_time_seconds >= GAME_TIME_LIMIT_SECONDS,
        completed: true,
        total_time_seconds: participation.total_time_seconds,
        completed_levels: participation.completed_levels,
        message: 'Participation déjà finalisée.',
      });
    }

    if (participation.status !== 'in_progress') {
      return res.status(403).json({
        success: false,
        message: 'Cette participation n\'est plus en cours.',
      });
    }

    const timeoutResult = await finalizeOnTimeout(participationId, participation);

    res.json({
      success: true,
      timed_out: true,
      completed: true,
      total_time_seconds: timeoutResult.total_time_seconds,
      completed_levels: timeoutResult.completed_levels,
      message: 'Temps écoulé ! Vous figurez au classement avec 4:00.',
    });
  } catch (error) {
    console.error('Erreur handleTimeout:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la finalisation du temps.',
    });
  }
}

/**
 * POST /api/game/:participationId/save-progress
 */
async function saveProgress(req, res) {
  try {
    const participationId = parseInt(req.params.participationId, 10);
    const playerId = parseInt(req.body.player_id, 10);

    if (!playerId) {
      return res.status(400).json({ success: false, message: 'player_id requis.' });
    }

    const participation = await verifyParticipation(participationId, playerId);

    if (!participation) {
      return res.status(403).json({ success: false, message: 'Participation invalide.' });
    }

    if (participation.status === 'completed') {
      return res.json({
        success: true,
        message: 'Participation déjà terminée.',
        participation: {
          id: participation.id,
          completed_levels: participation.completed_levels,
          status: participation.status,
          total_time_seconds: participation.total_time_seconds,
        },
      });
    }

    if (participation.status !== 'in_progress') {
      return res.json({
        success: true,
        message: 'Participation clôturée.',
        participation: { id: participation.id, status: participation.status },
      });
    }

    // Si le temps est écoulé pendant une pause, finaliser pour le classement
    const timeoutResult = await checkAndHandleTimeout(participationId, participation);
    if (timeoutResult) {
      return res.json({
        success: true,
        timed_out: true,
        message: 'Temps écoulé pendant votre absence. Vous figurez au classement.',
        participation: timeoutResult,
      });
    }

    const savedAt = new Date();
    try {
      await pool.execute(
        'UPDATE participations SET last_saved_at = ? WHERE id = ?',
        [savedAt, participationId]
      );
    } catch (dbError) {
      if (dbError.code !== 'ER_BAD_FIELD_ERROR') throw dbError;
    }

    const totalLevels = await getTotalLevels(participation.session_id);
    const elapsed = getElapsedSeconds(participation.started_at);

    res.json({
      success: true,
      message: 'Progression sauvegardée. Vous pourrez reprendre plus tard.',
      participation: {
        id: participation.id,
        completed_levels: participation.completed_levels,
        current_level: participation.completed_levels + 1,
        total_levels: totalLevels,
        status: participation.status,
        started_at: participation.started_at,
        last_saved_at: savedAt,
        remaining_seconds: GAME_TIME_LIMIT_SECONDS - elapsed,
      },
    });
  } catch (error) {
    console.error('Erreur saveProgress:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la sauvegarde de la progression.',
    });
  }
}

module.exports = {
  getCurrentLevel,
  submitAnswer,
  saveProgress,
  handleTimeout,
};
