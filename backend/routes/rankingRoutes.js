/**
 * Routes du classement public
 */

const express = require('express');
const router = express.Router();
const rankingController = require('../controllers/rankingController');

// Classement officiel d'une session
router.get('/:sessionId', rankingController.getRanking);

module.exports = router;
