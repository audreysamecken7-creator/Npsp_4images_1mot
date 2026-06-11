/**
 * Middleware d'authentification administrateur via JWT
 * Vérifie la présence et la validité du token sur les routes protégées
 */

const jwt = require('jsonwebtoken');

/**
 * Vérifie le token JWT dans l'en-tête Authorization
 * @param {import('express').Request} req - Requête Express
 * @param {import('express').Response} res - Réponse Express
 * @param {import('express').NextFunction} next - Fonction suivante
 */
function authAdminMiddleware(req, res, next) {
  // Récupération du token depuis l'en-tête Bearer
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Accès refusé. Token administrateur requis.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    // Vérification et décodage du token JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Token invalide ou expiré. Veuillez vous reconnecter.',
    });
  }
}

module.exports = authAdminMiddleware;
