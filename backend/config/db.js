/**
 * Configuration de la connexion à la base de données MySQL
 * Utilise un pool de connexions pour de meilleures performances
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

// Pool de connexions MySQL avec requêtes préparées activées
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'npsp_4_images_1_mot',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
});

/**
 * Teste la connexion à la base de données au démarrage
 * @returns {Promise<boolean>} true si la connexion réussit
 */
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Connexion MySQL établie avec succès');
    connection.release();
    return true;
  } catch (error) {
    console.error('❌ Erreur de connexion MySQL :', error.message);
    return false;
  }
}

module.exports = { pool, testConnection };
