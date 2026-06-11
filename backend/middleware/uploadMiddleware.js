/**
 * Middleware Multer pour l'upload des images de niveau
 * Accepte jusqu'à 4 images par requête (format image uniquement)
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Création du dossier uploads s'il n'existe pas
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configuration du stockage des fichiers sur disque
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Nom unique par fichier (évite les collisions lors d'uploads multiples simultanés)
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}-${Math.round(Math.random() * 1e6)}`;
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `niveau-${req.params.id || 'new'}-${uniqueSuffix}${ext}`);
  },
});

// Filtre : n'accepte que les fichiers image
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Seuls les fichiers image (JPEG, PNG, WebP, GIF) sont autorisés.'), false);
  }
};

// Instance Multer configurée pour 4 images maximum
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 Mo max par image
    files: 4,
  },
});

module.exports = upload;
