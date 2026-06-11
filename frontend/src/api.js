/**
 * Module API - Communication avec le backend Express
 * Centralise tous les appels REST de l'application
 */

const API_BASE = '/api';

/**
 * Effectue une requête fetch avec gestion d'erreur standardisée
 * @param {string} url - URL de l'endpoint
 * @param {object} options - Options fetch (method, body, headers...)
 * @returns {Promise<object>} Réponse JSON parsée
 */
async function request(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Erreur HTTP ${response.status}`);
  }

  return data;
}

/**
 * Effectue une requête authentifiée admin avec token JWT
 * @param {string} url - URL de l'endpoint admin
 * @param {object} options - Options fetch
 */
async function adminRequest(url, options = {}) {
  const token = localStorage.getItem('adminToken');

  return request(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
}

// ============================================================
// API Joueur
// ============================================================

/** Inscription d'un nouveau joueur */
export async function registerPlayer(playerData) {
  return request('/players/register', {
    method: 'POST',
    body: JSON.stringify(playerData),
  });
}

/** Récupère la session de jeu active */
export async function getActiveSession() {
  return request('/sessions/active');
}

/** Démarre une participation */
export async function startParticipation(playerId, sessionId) {
  return request('/participations/start', {
    method: 'POST',
    body: JSON.stringify({ player_id: playerId, session_id: sessionId }),
  });
}

/** Récupère le niveau courant */
export async function getCurrentLevel(participationId, playerId) {
  return request(`/game/${participationId}/current-level?player_id=${playerId}`);
}

/** Finalise la partie quand les 4 minutes sont écoulées */
export async function handleTimeExpired(participationId, playerId) {
  return request(`/game/${participationId}/handle-timeout`, {
    method: 'POST',
    body: JSON.stringify({ player_id: playerId }),
  });
}

/** Sauvegarde la progression (quitter le jeu) */
export async function saveProgress(participationId, playerId) {
  return request(`/game/${participationId}/save-progress`, {
    method: 'POST',
    body: JSON.stringify({ player_id: playerId }),
  });
}

/** Vérifie si une participation en cours peut être reprise */
export async function getResumeParticipation(playerId, sessionId) {
  return request(`/participations/resume?player_id=${playerId}&session_id=${sessionId}`);
}

/** Soumet une réponse pour validation serveur */
export async function submitAnswer(participationId, playerId, levelId, answer) {
  return request(`/game/${participationId}/submit-answer`, {
    method: 'POST',
    body: JSON.stringify({
      player_id: playerId,
      level_id: levelId,
      answer,
    }),
  });
}

/** Récupère le classement d'une session */
export async function getRanking(sessionId) {
  return request(`/ranking/${sessionId}`);
}

// ============================================================
// API Administrateur
// ============================================================

/** Connexion administrateur */
export async function adminLogin(username, password) {
  return request('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

/** Liste des sessions */
export async function getAdminSessions() {
  return adminRequest('/admin/sessions');
}

/** Crée une session */
export async function createSession(sessionData) {
  return adminRequest('/admin/sessions', {
    method: 'POST',
    body: JSON.stringify(sessionData),
  });
}

/** Met à jour le statut d'une session */
export async function updateSessionStatus(sessionId, status) {
  return adminRequest(`/admin/sessions/${sessionId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}

/** Publie ou masque le classement */
export async function updateRankingVisibility(sessionId, rankingVisible) {
  return adminRequest(`/admin/sessions/${sessionId}/ranking-visibility`, {
    method: 'PUT',
    body: JSON.stringify({ ranking_visible: rankingVisible }),
  });
}

/** Liste les niveaux d'une session */
export async function getAdminLevels(sessionId) {
  return adminRequest(`/admin/sessions/${sessionId}/levels`);
}

/** Crée un niveau */
export async function createLevel(levelData) {
  return adminRequest('/admin/levels', {
    method: 'POST',
    body: JSON.stringify(levelData),
  });
}

/** Met à jour un niveau */
export async function updateLevel(levelId, levelData) {
  return adminRequest(`/admin/levels/${levelId}`, {
    method: 'PUT',
    body: JSON.stringify(levelData),
  });
}

/** Supprime un niveau */
export async function deleteLevel(levelId) {
  return adminRequest(`/admin/levels/${levelId}`, { method: 'DELETE' });
}

/**
 * Upload des images d'un niveau
 * @param {number} levelId - ID du niveau
 * @param {File[]} files - Fichiers image
 * @param {object} options - imageOrder (1-4) ou replaceAll (boolean)
 */
export async function uploadLevelImages(levelId, files, options = {}) {
  const token = localStorage.getItem('adminToken');
  const formData = new FormData();

  for (const file of files) {
    formData.append('images', file);
  }

  if (options.imageOrder) {
    formData.append('image_order', String(options.imageOrder));
  }

  if (options.replaceAll) {
    formData.append('replace_all', 'true');
  }

  const response = await fetch(`${API_BASE}/admin/levels/${levelId}/images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Erreur upload');
  return data;
}

/** Enregistre les lettres d'un niveau */
export async function saveLevelLetters(levelId, letters) {
  return adminRequest(`/admin/levels/${levelId}/letters`, {
    method: 'POST',
    body: JSON.stringify({ letters }),
  });
}

/** Récupère les résultats d'une session */
export async function getAdminResults(sessionId) {
  return adminRequest(`/admin/results/${sessionId}`);
}

/** Supprime un joueur et toutes ses données */
export async function deletePlayer(playerId) {
  return adminRequest(`/admin/players/${playerId}`, { method: 'DELETE' });
}

/** Télécharge l'export Excel du classement */
export async function exportResultsExcel(sessionId) {
  const token = localStorage.getItem('adminToken');
  const response = await fetch(`${API_BASE}/admin/results/${sessionId}/export`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error('Erreur lors de l\'export Excel');

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `classement-session-${sessionId}.xlsx`;
  link.click();
  window.URL.revokeObjectURL(url);
}
