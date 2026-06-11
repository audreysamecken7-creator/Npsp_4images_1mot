/**
 * Tableau du classement — tri par temps le plus court
 */

import { formatTime } from './Timer';
import { GAME_TIME_LIMIT_SECONDS } from '../constants';

function RankingTable({ ranking = [], loading = false }) {
  if (loading) {
    return <div className="ranking-table__loading">Chargement du classement...</div>;
  }

  if (ranking.length === 0) {
    return (
      <div className="ranking-table__empty">
        <p>Aucun participant n'a encore figuré au classement.</p>
      </div>
    );
  }

  return (
    <div className="ranking-table">
      <div className="ranking-table__header">
        <span>Rang</span>
        <span>Nom</span>
        <span>Service</span>
        <span>Niveaux</span>
        <span>Temps</span>
      </div>

      {ranking.map((entry) => {
        const isMaxTime = entry.total_time_seconds >= GAME_TIME_LIMIT_SECONDS;

        return (
          <div
            key={`${entry.rank}-${entry.full_name}`}
            className={`ranking-table__row ${entry.rank <= 3 ? `ranking-table__row--top${entry.rank}` : ''}`}
          >
            <span className="ranking-table__rank">
              {entry.rank <= 3 ? ['🥇', '🥈', '🥉'][entry.rank - 1] : entry.rank}
            </span>
            <span className="ranking-table__name">{entry.full_name}</span>
            <span className="ranking-table__service">{entry.service}</span>
            <span className="ranking-table__levels">{entry.completed_levels}</span>
            <span className={`ranking-table__time ${isMaxTime ? 'ranking-table__time--max' : ''}`}>
              {formatTime(entry.total_time_seconds)}
              {isMaxTime && <small> (max)</small>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default RankingTable;
