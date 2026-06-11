/**
 * Page d'accueil
 * Présente le jeu, propose la reprise d'une partie en cours
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { getActiveSession, getResumeParticipation } from '../api';

function Home() {
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [resumeInfo, setResumeInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadSession() {
      try {
        const data = await getActiveSession();
        setSession(data.session);
        localStorage.setItem('activeSessionId', data.session.id);

        // Vérifier si une partie en cours peut être reprise
        const playerId = localStorage.getItem('playerId');
        if (playerId) {
          try {
            const resumeData = await getResumeParticipation(playerId, data.session.id);
            if (resumeData.can_resume) {
              setResumeInfo(resumeData.participation);
              localStorage.setItem('participationId', resumeData.participation.id);
              localStorage.setItem('participationStartedAt', resumeData.participation.started_at);
              localStorage.setItem('playerName', resumeData.participation.player_name);
            }
          } catch {
            // Pas de participation à reprendre
          }
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadSession();
  }, []);

  function handleResume() {
    navigate('/jeu');
  }

  return (
    <div className="page home-page">
      <Header subtitle="Mois de la Responsabilité" />

      <main className="container">
        <section className="hero">
          <div className="hero__badge">NPSP-CI</div>
          <h2 className="hero__title">Découvrez la valeur du mois</h2>
          <p className="hero__value">La Responsabilité</p>
          <p className="hero__description">
            Analysez 4 images, composez le mot avec les lettres proposées.
            Vous disposez de <strong>4 minutes</strong> — le plus rapide est premier au classement !
          </p>
        </section>

        {loading && <p className="message message--info">Chargement de la session...</p>}
        {error && <p className="message message--warning">{error}</p>}

        {session && (
          <div className="session-info card">
            <h3>{session.title}</h3>
            <p>{session.description}</p>
          </div>
        )}

        {/* Reprise d'une partie en cours */}
        {resumeInfo && (
          <div className="resume-card card">
            <h3>Partie en cours</h3>
            <p>
              Bonjour <strong>{resumeInfo.player_name}</strong>, vous avez une partie sauvegardée.
            </p>
            <p className="resume-card__progress">
              Niveau {resumeInfo.current_level} / {resumeInfo.total_levels}
              {resumeInfo.last_saved_at && (
                <span className="resume-card__saved">
                  — Sauvegardée le {new Date(resumeInfo.last_saved_at).toLocaleString('fr-FR')}
                </span>
              )}
            </p>
            <button
              type="button"
              className="btn btn--primary btn--large btn--full"
              onClick={handleResume}
            >
              Reprendre ma partie
            </button>
          </div>
        )}

        <div className="home-actions">
          {!resumeInfo && (
            <Link to="/inscription" className="btn btn--primary btn--large">
              Participer
            </Link>
          )}
          <Link to="/classement" className="btn btn--secondary btn--large">
            Voir le classement
          </Link>
        </div>

        <section className="how-to-play card">
          <h3>Comment jouer ?</h3>
          <ol>
            <li>Inscrivez-vous avec vos informations professionnelles</li>
            <li>Observez les 4 images affichées</li>
            <li>Composez le mot avec les lettres proposées</li>
            <li>Validez tous les niveaux le plus rapidement possible</li>
          </ol>
        </section>
      </main>
    </div>
  );
}

export default Home;
