/**
 * Chronomètre du jeu — compte à rebours de 4 minutes
 * Affiche le temps restant ; le plus court temps l'emporte au classement
 */

import { useState, useEffect, useRef } from 'react';
import { GAME_TIME_LIMIT_SECONDS } from '../constants';

/**
 * Formate des secondes en MM:SS
 */
function formatTime(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * @param {object} props
 * @param {string} props.startedAt - Date ISO de début
 * @param {boolean} props.isRunning - Chronomètre actif
 * @param {number} props.frozenSeconds - Temps final figé (page résultat)
 * @param {number} props.timeLimit - Limite en secondes (défaut 240)
 * @param {function} props.onTimeUp - Callback quand le temps atteint 0
 * @param {boolean} props.countdown - true = afficher le temps restant
 */
function Timer({
  startedAt,
  isRunning = true,
  frozenSeconds = null,
  timeLimit = GAME_TIME_LIMIT_SECONDS,
  onTimeUp,
  countdown = true,
}) {
  const [elapsed, setElapsed] = useState(0);
  const [remaining, setRemaining] = useState(timeLimit);
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;
  }, [startedAt]);

  useEffect(() => {
    if (frozenSeconds !== null) {
      setElapsed(frozenSeconds);
      setRemaining(Math.max(0, timeLimit - frozenSeconds));
      return;
    }

    if (!startedAt || !isRunning) return;

    const startTime = new Date(startedAt).getTime();

    const tick = () => {
      const elapsedSec = Math.floor((Date.now() - startTime) / 1000);
      const remainSec = Math.max(0, timeLimit - elapsedSec);
      setElapsed(elapsedSec);
      setRemaining(remainSec);

      if (remainSec === 0 && onTimeUp && !firedRef.current) {
        firedRef.current = true;
        onTimeUp();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [startedAt, isRunning, frozenSeconds, timeLimit, onTimeUp]);

  const displayValue = countdown ? remaining : elapsed;
  const isWarning = countdown && remaining <= 60 && remaining > 0;
  const isCritical = countdown && remaining <= 15 && remaining > 0;
  const isExpired = countdown && remaining === 0 && frozenSeconds === null;

  return (
    <div
      className={`timer ${isWarning ? 'timer--warning' : ''} ${isCritical ? 'timer--critical' : ''} ${isExpired ? 'timer--expired' : ''}`}
      title={countdown ? 'Temps restant (4 min max)' : 'Temps écoulé'}
    >
      <span className="timer__icon">{countdown ? '⏳' : '⏱'}</span>
      <span className="timer__value">{formatTime(displayValue)}</span>
      {countdown && isRunning && frozenSeconds === null && (
        <span className="timer__label">restant</span>
      )}
    </div>
  );
}

export default Timer;
export { formatTime };
