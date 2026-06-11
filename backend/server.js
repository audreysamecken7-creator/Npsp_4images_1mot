/**
 * Serveur principal - NPSP 4 Images + 1 Mot
 * Point d'entrée de l'API REST Express
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { testConnection } = require('./config/db');

// Import des routes et contrôleurs
const playerRoutes = require('./routes/playerRoutes');
const gameRoutes = require('./routes/gameRoutes');
const rankingRoutes = require('./routes/rankingRoutes');
const adminRoutes = require('./routes/adminRoutes');
const playerController = require('./controllers/playerController');

const app = express();
const PORT = process.env.PORT || 5000;

// Création du dossier uploads s'il n'existe pas
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// --- Middlewares globaux ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir les images uploadées en statique
app.use('/uploads', express.static(uploadsDir));

// --- Montage des routes API ---
app.use('/api/players', playerRoutes);
app.get('/api/sessions/active', playerController.getActiveSession);
app.post('/api/participations/start', playerController.startParticipation);
app.get('/api/participations/resume', playerController.getResumeParticipation);

// Routes du jeu
app.use('/api/game', gameRoutes);

// Classement public
app.use('/api/ranking', rankingRoutes);

// Routes administrateur
app.use('/api/admin', adminRoutes);

// Route de santé pour vérifier que l'API fonctionne
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'API NPSP 4 Images + 1 Mot opérationnelle',
    timestamp: new Date().toISOString(),
  });
});

// Gestion des routes non trouvées
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route non trouvée.',
  });
});

// Gestion globale des erreurs
app.use((err, req, res, next) => {
  console.error('Erreur serveur:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Erreur interne du serveur.',
  });
});

// Démarrage du serveur après test de connexion MySQL
async function startServer() {
  const dbConnected = await testConnection();

  if (!dbConnected) {
    console.warn('⚠️  Le serveur démarre sans connexion MySQL. Vérifiez votre configuration .env');
  }

  app.listen(PORT, () => {
    console.log(`🚀 Serveur NPSP 4 Images + 1 Mot démarré sur http://localhost:${PORT}`);
    console.log(`📁 Images servies depuis : ${uploadsDir}`);
  });
}

startServer();
