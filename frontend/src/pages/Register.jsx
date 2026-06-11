/**
 * Page d'inscription joueur
 * Collecte les informations, démarre ou reprend une participation
 */

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Header from '../components/Header';
import {
  registerPlayer,
  getActiveSession,
  startParticipation,
  getResumeParticipation,
} from '../api';

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    service: '',
    phone: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resumeInfo, setResumeInfo] = useState(null);

  // Vérifier si une partie en cours existe déjà pour ce navigateur
  useEffect(() => {
    async function checkExistingParticipation() {
      const playerId = localStorage.getItem('playerId');
      if (!playerId) return;

      try {
        const sessionData = await getActiveSession();
        const resumeData = await getResumeParticipation(playerId, sessionData.session.id);

        if (resumeData.can_resume) {
          setResumeInfo(resumeData.participation);
        }
      } catch {
        // Pas de reprise possible
      }
    }

    checkExistingParticipation();
  }, []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleResume() {
    if (!resumeInfo) return;

    localStorage.setItem('participationId', resumeInfo.id);
    localStorage.setItem('participationStartedAt', resumeInfo.started_at);
    localStorage.setItem('playerName', resumeInfo.player_name);
    navigate('/jeu');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const registerData = await registerPlayer(form);
      const player = registerData.player;

      localStorage.setItem('playerId', player.id);
      localStorage.setItem('playerCode', player.player_code);
      localStorage.setItem('playerName', player.full_name);

      const sessionData = await getActiveSession();
      const sessionId = sessionData.session.id;
      localStorage.setItem('activeSessionId', sessionId);

      const participationData = await startParticipation(player.id, sessionId);
      const participation = participationData.participation;

      if (participation.status === 'completed') {
        setError('Vous avez déjà terminé cette session de jeu.');
        return;
      }

      localStorage.setItem('participationId', participation.id);
      localStorage.setItem('participationStartedAt', participation.started_at);

      navigate('/jeu');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page register-page">
      <Header showNav={false} subtitle="Inscription" />

      <main className="container container--narrow">
        {resumeInfo && (
          <div className="resume-card card">
            <h3>Partie en cours détectée</h3>
            <p>
              Bonjour <strong>{resumeInfo.player_name}</strong>, reprenez au niveau{' '}
              <strong>{resumeInfo.current_level}</strong> / {resumeInfo.total_levels}.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--large btn--full"
              onClick={handleResume}
            >
              Reprendre ma partie
            </button>
            <Link to="/" className="btn btn--outline btn--full">
              Retour à l'accueil
            </Link>
          </div>
        )}

        <div className="card">
          <h2 className="page-title">Inscription au jeu</h2>
          <p className="page-subtitle">
            Réservé aux agents NPSP-CI. Une seule participation par session.
          </p>

          {error && <p className="message message--error">{error}</p>}

          <form onSubmit={handleSubmit} className="form">
            <div className="form-group">
              <label htmlFor="full_name">Nom et prénom *</label>
              <input
                type="text"
                id="full_name"
                name="full_name"
                value={form.full_name}
                onChange={handleChange}
                required
                placeholder="Ex : Kouassi Jean"
              />
            </div>

            <div className="form-group">
              <label htmlFor="service">Service *</label>
              <input
                type="text"
                id="service"
                name="service"
                value={form.service}
                onChange={handleChange}
                required
                placeholder="Ex : Direction Générale"
              />
            </div>

            <div className="form-group">
              <label htmlFor="phone">Téléphone (optionnel)</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="Ex : 07 00 00 00 00"
              />
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--large btn--full"
              disabled={loading}
            >
              {loading ? 'Inscription en cours...' : 'Commencer le jeu'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export default Register;
