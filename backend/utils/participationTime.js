/**
 * Utilitaires de gestion du temps de jeu (limite 4 minutes)
 */

const { pool } = require('../config/db');
const { GAME_TIME_LIMIT_SECONDS } = require('../config/game');

function getElapsedSeconds(startedAt) {
  return Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
}

function isTimeLimitReached(startedAt) {
  return getElapsedSeconds(startedAt) >= GAME_TIME_LIMIT_SECONDS;
}

async function finalizeOnTimeout(participationId, participation) {
  const startedAt = new Date(participation.started_at);
  const finishedAt = new Date(startedAt.getTime() + GAME_TIME_LIMIT_SECONDS * 1000);

  await pool.execute(
    `UPDATE participations
     SET status = 'completed', finished_at = ?, total_time_seconds = ?
     WHERE id = ? AND status = 'in_progress'`,
    [finishedAt, GAME_TIME_LIMIT_SECONDS, participationId]
  );

  try {
    await pool.execute(
      'UPDATE participations SET last_saved_at = ? WHERE id = ?',
      [finishedAt, participationId]
    );
  } catch (dbError) {
    if (dbError.code !== 'ER_BAD_FIELD_ERROR') throw dbError;
  }

  return {
    timed_out: true,
    total_time_seconds: GAME_TIME_LIMIT_SECONDS,
    completed_levels: participation.completed_levels,
    finished_at: finishedAt,
  };
}

async function checkAndHandleTimeout(participationId, participation) {
  if (participation.status !== 'in_progress') return null;
  if (!isTimeLimitReached(participation.started_at)) return null;
  return finalizeOnTimeout(participationId, participation);
}

module.exports = {
  getElapsedSeconds,
  isTimeLimitReached,
  finalizeOnTimeout,
  checkAndHandleTimeout,
  GAME_TIME_LIMIT_SECONDS,
};
