/**
 * Routes du jeu
 * Gère la récupération des niveaux et la soumission des réponses
 */

const express = require('express');
const router = express.Router();
const gameController = require('../controllers/gameController');

// Récupération du niveau courant (sans la bonne réponse)
router.get('/:participationId/current-level', gameController.getCurrentLevel);

// Soumission et validation d'une réponse
router.post('/:participationId/submit-answer', gameController.submitAnswer);

// Sauvegarde de la progression (quitter le jeu)
router.post('/:participationId/save-progress', gameController.saveProgress);

// Finalisation quand les 4 minutes sont écoulées
router.post('/:participationId/handle-timeout', gameController.handleTimeout);

module.exports = router;
