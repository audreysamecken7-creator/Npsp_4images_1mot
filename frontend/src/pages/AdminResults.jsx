/**
 * Consultation des résultats, export Excel et suppression de joueurs (admin)
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAdminResults, exportResultsExcel, deletePlayer } from '../api';
import { formatTime } from '../components/Timer';

function AdminResults() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) { navigate('/admin'); return; }
    loadResults();
  }, [sessionId, navigate]);

  async function loadResults() {
    try {
      const data = await getAdminResults(sessionId);
      setResults(data.results);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleExport() {
    try {
      await exportResultsExcel(sessionId);
      setMessage('Export Excel téléchargé.');
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function handleDeletePlayer(playerId, playerName) {
    if (!window.confirm(`Supprimer le joueur "${playerName}" et toutes ses données ?`)) return;

    try {
      const data = await deletePlayer(playerId);
      setMessage(data.message);
      loadResults();
    } catch (err) {
      setMessage(err.message);
    }
  }

  const statusLabels = {
    in_progress: 'En cours',
    completed: 'Terminée',
    expired: 'Expirée',
    cancelled: 'Annulée',
  };

  return (
    <div className="page admin-page">
      <header className="admin-header">
        <div>
          <Link to="/admin/sessions" className="admin-back">← Sessions</Link>
          <h1>Résultats — Session #{sessionId}</h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={handleExport}>
          Export Excel
        </button>
      </header>

      <main className="container">
        {message && <p className="message message--info">{message}</p>}

        {loading ? (
          <p>Chargement...</p>
        ) : results.length === 0 ? (
          <p className="message message--warning">Aucune participation enregistrée.</p>
        ) : (
          <div className="admin-results-table">
            <div className="admin-results-table__header">
              <span>Joueur</span>
              <span>Service</span>
              <span>Niveaux</span>
              <span>Temps</span>
              <span>Statut</span>
              <span>Actions</span>
            </div>
            {results.map((r) => (
              <div key={r.participation_id} className="admin-results-table__row">
                <span>
                  <strong>{r.full_name}</strong>
                  <small>{r.player_code}</small>
                </span>
                <span>{r.service}</span>
                <span>{r.completed_levels}</span>
                <span>{r.total_time_seconds ? formatTime(r.total_time_seconds) : '—'}</span>
                <span className={`badge badge--${r.status}`}>{statusLabels[r.status]}</span>
                <span className="admin-results-table__actions">
                  <button
                    type="button"
                    className="btn btn--small btn--danger"
                    onClick={() => handleDeletePlayer(r.player_id, r.full_name)}
                    title="Supprimer ce joueur"
                  >
                    Supprimer
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default AdminResults;
