/**
 * Configuration des règles de jeu
 * Limite de temps : 4 minutes par participant
 */

const GAME_TIME_LIMIT_SECONDS = parseInt(process.env.GAME_TIME_LIMIT_SECONDS || '240', 10);

module.exports = { GAME_TIME_LIMIT_SECONDS };
