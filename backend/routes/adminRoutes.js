/**
 * Routes administrateur (protégées par JWT sauf login)
 */

const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authAdminMiddleware = require('../middleware/authAdminMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Connexion admin (publique)
router.post('/login', adminController.login);

// --- Routes protégées ---
router.use(authAdminMiddleware);

// Gestion des sessions
router.post('/sessions', adminController.createSession);
router.get('/sessions', adminController.getSessions);
router.put('/sessions/:id/status', adminController.updateSessionStatus);
router.put('/sessions/:id/ranking-visibility', adminController.updateRankingVisibility);
router.get('/sessions/:sessionId/levels', adminController.getLevels);

// Gestion des niveaux
router.post('/levels', adminController.createLevel);
router.put('/levels/:id', adminController.updateLevel);
router.delete('/levels/:id', adminController.deleteLevel);
router.post('/levels/:id/images', upload.array('images', 4), adminController.uploadLevelImages);
router.post('/levels/:id/letters', adminController.saveLevelLetters);

// Résultats et export
router.get('/results/:sessionId', adminController.getResults);
router.get('/results/:sessionId/export', adminController.exportResultsExcel);

// Gestion des joueurs
router.delete('/players/:id', adminController.deletePlayer);

// Modération des participations
router.put('/participations/:id/cancel', adminController.cancelParticipation);

module.exports = router;
