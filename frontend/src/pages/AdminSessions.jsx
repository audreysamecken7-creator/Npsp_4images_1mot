/**
 * Gestion des sessions de jeu (admin)
 * Création, ouverture, clôture et publication du classement
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getAdminSessions,
  createSession,
  updateSessionStatus,
  updateRankingVisibility,
} from '../api';

function AdminSessions() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    month_value: 'Responsabilité',
    description: '',
    start_date: '',
    end_date: '',
  });
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) { navigate('/admin'); return; }
    loadSessions();
  }, [navigate]);

  async function loadSessions() {
    try {
      const data = await getAdminSessions();
      setSessions(data.sessions);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await createSession(form);
      setShowForm(false);
      setForm({ title: '', month_value: 'Responsabilité', description: '', start_date: '', end_date: '' });
      setMessage('Session créée avec succès.');
      loadSessions();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function handleStatusChange(sessionId, status) {
    try {
      await updateSessionStatus(sessionId, status);
      setMessage(`Statut mis à jour : ${status}`);
      loadSessions();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function handleRankingToggle(sessionId, visible) {
    try {
      await updateRankingVisibility(sessionId, visible);
      setMessage(visible ? 'Classement publié.' : 'Classement masqué.');
      loadSessions();
    } catch (err) {
      setMessage(err.message);
    }
  }

  const statusLabels = {
    draft: 'Brouillon',
    open: 'Ouverte',
    closed: 'Clôturée',
    published: 'Publiée',
  };

  return (
    <div className="page admin-page">
      <header className="admin-header">
        <div>
          <Link to="/admin/dashboard" className="admin-back">← Tableau de bord</Link>
          <h1>Sessions de jeu</h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Annuler' : '+ Nouvelle session'}
        </button>
      </header>

      <main className="container">
        {message && <p className="message message--info">{message}</p>}

        {showForm && (
          <form onSubmit={handleCreate} className="card form admin-form">
            <h3>Créer une session</h3>
            <div className="form-group">
              <label>Titre *</label>
              <input name="title" value={form.title} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Valeur du mois</label>
              <input name="month_value" value={form.month_value} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea name="description" value={form.description} onChange={handleChange} rows={3} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Date de début *</label>
                <input type="datetime-local" name="start_date" value={form.start_date} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Date de fin *</label>
                <input type="datetime-local" name="end_date" value={form.end_date} onChange={handleChange} required />
              </div>
            </div>
            <button type="submit" className="btn btn--primary">Créer la session</button>
          </form>
        )}

        {loading ? (
          <p>Chargement...</p>
        ) : (
          <div className="admin-list">
            {sessions.map((session) => (
              <div key={session.id} className="card admin-session-card">
                <div className="admin-session-card__header">
                  <h3>{session.title}</h3>
                  <span className={`badge badge--${session.status}`}>
                    {statusLabels[session.status]}
                  </span>
                </div>
                <p><strong>Valeur :</strong> {session.month_value}</p>
                <p><strong>Période :</strong> {new Date(session.start_date).toLocaleString('fr-FR')} → {new Date(session.end_date).toLocaleString('fr-FR')}</p>
                <p><strong>Classement :</strong> {session.ranking_visible ? 'Visible' : 'Masqué'}</p>

                <div className="admin-session-card__actions">
                  {session.status === 'draft' && (
                    <button type="button" className="btn btn--small btn--primary" onClick={() => handleStatusChange(session.id, 'open')}>
                      Ouvrir
                    </button>
                  )}
                  {session.status === 'open' && (
                    <>
                      <button type="button" className="btn btn--small btn--outline" onClick={() => handleStatusChange(session.id, 'closed')}>
                        Clôturer
                      </button>
                      <button type="button" className="btn btn--small btn--secondary" onClick={() => handleStatusChange(session.id, 'published')}>
                        Publier
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn btn--small btn--outline"
                    onClick={() => handleRankingToggle(session.id, !session.ranking_visible)}
                  >
                    {session.ranking_visible ? 'Masquer classement' : 'Publier classement'}
                  </button>
                  <Link to={`/admin/niveaux/${session.id}`} className="btn btn--small btn--secondary">
                    Niveaux
                  </Link>
                  <Link to={`/admin/resultats/${session.id}`} className="btn btn--small btn--outline">
                    Résultats
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default AdminSessions;
