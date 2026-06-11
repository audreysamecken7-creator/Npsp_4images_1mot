/**
 * Routes des joueurs et participations
 * Gère l'inscription, la session active et le démarrage de partie
 */

const express = require('express');
const router = express.Router();
const playerController = require('../controllers/playerController');

// Inscription d'un nouveau joueur — POST /api/players/register
router.post('/register', playerController.registerPlayer);

module.exports = router;
