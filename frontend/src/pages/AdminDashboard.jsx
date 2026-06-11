/**
 * Tableau de bord administrateur
 * Point d'entrée vers la gestion des sessions, niveaux et résultats
 */

import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function AdminDashboard() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) navigate('/admin');
  }, [navigate]);

  function handleLogout() {
    localStorage.removeItem('adminToken');
    navigate('/admin');
  }

  return (
    <div className="page admin-page">
      <header className="admin-header">
        <div>
          <Link to="/" className="admin-back">← Retour au jeu</Link>
          <h1>Tableau de bord Admin</h1>
        </div>
        <button type="button" className="btn btn--outline btn--small" onClick={handleLogout}>
          Déconnexion
        </button>
      </header>

      <main className="container">
        <div className="admin-grid">
          <Link to="/admin/sessions" className="admin-card card">
            <span className="admin-card__icon">📅</span>
            <h3>Sessions de jeu</h3>
            <p>Créer, ouvrir, clôturer et publier les sessions</p>
          </Link>

          <Link to="/admin/sessions" className="admin-card card">
            <span className="admin-card__icon">🎯</span>
            <h3>Niveaux</h3>
            <p>Configurer images, lettres et réponses par session</p>
          </Link>

          <Link to="/admin/sessions" className="admin-card card">
            <span className="admin-card__icon">📊</span>
            <h3>Résultats</h3>
            <p>Consulter participations, supprimer joueurs, export Excel</p>
          </Link>
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
