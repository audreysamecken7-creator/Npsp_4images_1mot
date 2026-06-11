/**
 * Page de résultat — victoire ou temps écoulé (4 min)
 */

import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Timer from '../components/Timer';

function Result() {
  const playerName = localStorage.getItem('playerName') || 'Joueur';
  const finalTime = parseInt(localStorage.getItem('finalTime') || '0', 10);
  const timedOut = localStorage.getItem('resultTimedOut') === 'true';
  const completedLevels = localStorage.getItem('resultCompletedLevels');
  const startedAt = localStorage.getItem('participationStartedAt');

  return (
    <div className="page result-page">
      <Header showNav={false} />

      <main className="container container--narrow">
        <div className="result-card card">
          <div className="result-card__icon">{timedOut ? '⏱' : '🎉'}</div>
          <h2 className="result-card__title">
            {timedOut ? 'Temps écoulé !' : 'Félicitations !'}
          </h2>
          <p className="result-card__name">{playerName}</p>

          {timedOut ? (
            <p className="result-card__message">
              Votre temps de <strong>4 minutes</strong> est terminé.
              {completedLevels && (
                <> Vous avez validé <strong>{completedLevels}</strong> niveau(x).</>
              )}
              <br />
              Vous figurez dans le classement officiel.
            </p>
          ) : (
            <p className="result-card__message">
              Vous avez terminé tous les niveaux du jeu !
            </p>
          )}

          <div className="result-card__time">
            <p>{timedOut ? 'Temps enregistré' : 'Temps total'}</p>
            <Timer
              startedAt={startedAt}
              isRunning={false}
              frozenSeconds={finalTime}
              countdown={false}
            />
          </div>

          <Link to="/classement" className="btn btn--primary btn--large btn--full">
            Voir le classement
          </Link>

          <Link to="/" className="btn btn--secondary btn--full">
            Retour à l'accueil
          </Link>
        </div>
      </main>
    </div>
  );
}

export default Result;
