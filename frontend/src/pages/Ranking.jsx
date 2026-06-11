/**
 * Page du classement public
 * Affiche les participants ayant terminé le jeu, triés par temps
 */

import { useEffect, useState } from 'react';
import Header from '../components/Header';
import RankingTable from '../components/RankingTable';
import { getRanking, getActiveSession } from '../api';

function Ranking() {
  const [ranking, setRanking] = useState([]);
  const [sessionTitle, setSessionTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadRanking() {
      try {
        // Récupération de l'ID de session (localStorage ou API)
        let sessionId = localStorage.getItem('activeSessionId');

        if (!sessionId) {
          const sessionData = await getActiveSession();
          sessionId = sessionData.session.id;
        }

        const data = await getRanking(sessionId);
        setRanking(data.ranking);
        setSessionTitle(data.session.title);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadRanking();
  }, []);

  return (
    <div className="page ranking-page">
      <Header subtitle="Classement officiel" />

      <main className="container">
        <div className="page-header">
          <h2 className="page-title">Classement</h2>
          {sessionTitle && <p className="page-subtitle">{sessionTitle}</p>}
        </div>

        {error && (
          <p className="message message--warning">{error}</p>
        )}

        <RankingTable ranking={ranking} loading={loading} />

        <p className="ranking-note">
          Classement par temps le plus court. À 4 minutes, la partie s'arrête et vous figurez
          au classement avec vos niveaux validés. En cas d'égalité de temps, le nombre de
          niveaux validés est prioritaire.
        </p>
      </main>
    </div>
  );
}

export default Ranking;
