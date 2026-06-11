/**
 * Page de jeu — limite de 4 minutes par participant
 * À 4:00 le jeu s'arrête et le joueur figure au classement
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import ImageGrid from '../components/ImageGrid';
import LetterBank from '../components/LetterBank';
import AnswerSlots from '../components/AnswerSlots';
import Timer from '../components/Timer';
import { GAME_TIME_LIMIT_SECONDS } from '../constants';
import {
  getCurrentLevel,
  submitAnswer,
  saveProgress,
  handleTimeExpired,
} from '../api';

function Game() {
  const navigate = useNavigate();

  const participationId = localStorage.getItem('participationId');
  const playerId = localStorage.getItem('playerId');
  const startedAt = localStorage.getItem('participationStartedAt');

  const [level, setLevel] = useState(null);
  const [participation, setParticipation] = useState(null);
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [usedLetterIds, setUsedLetterIds] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [feedbackType, setFeedbackType] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [timeLimit, setTimeLimit] = useState(GAME_TIME_LIMIT_SECONDS);

  const isLeavingRef = useRef(false);
  const timeoutHandledRef = useRef(false);

  const goToResult = useCallback((participationData, timedOut = false) => {
    localStorage.setItem('finalTime', participationData.total_time_seconds);
    localStorage.setItem('resultTimedOut', timedOut ? 'true' : 'false');
    localStorage.setItem('resultCompletedLevels', String(participationData.completed_levels ?? ''));
    navigate('/resultat');
  }, [navigate]);

  const onTimeUp = useCallback(async () => {
    if (timeoutHandledRef.current || isLeavingRef.current || !participationId || !playerId) return;
    timeoutHandledRef.current = true;
    setSubmitting(true);

    try {
      const data = await handleTimeExpired(participationId, parseInt(playerId, 10));
      goToResult(
        {
          total_time_seconds: data.total_time_seconds,
          completed_levels: data.completed_levels,
        },
        true
      );
    } catch (err) {
      setError(err.message);
      timeoutHandledRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }, [participationId, playerId, goToResult]);

  const persistProgress = useCallback(async (options = {}) => {
    if (!participationId || !playerId || isLeavingRef.current) return null;
    try {
      if (!options.silent) setSaving(true);
      const data = await saveProgress(participationId, parseInt(playerId, 10));
      if (data.timed_out) {
        goToResult(data.participation, true);
        return data;
      }
      return data;
    } catch (err) {
      if (!options.silent) console.error('Erreur sauvegarde:', err);
      return null;
    } finally {
      if (!options.silent) setSaving(false);
    }
  }, [participationId, playerId, goToResult]);

  const loadLevel = useCallback(async () => {
    if (!participationId || !playerId) {
      navigate('/inscription');
      return;
    }

    try {
      setLoading(true);
      const data = await getCurrentLevel(participationId, playerId);

      if (data.timed_out || (data.completed && data.participation?.timed_out)) {
        goToResult(data.participation, true);
        return;
      }

      if (data.completed) {
        goToResult(data.participation, false);
        return;
      }

      if (data.participation?.time_limit_seconds) {
        setTimeLimit(data.participation.time_limit_seconds);
      }

      setLevel(data.level);
      setParticipation(data.participation);
      setSelectedLetters([]);
      setUsedLetterIds([]);
      setFeedback('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [participationId, playerId, navigate, goToResult]);

  useEffect(() => {
    loadLevel();
  }, [loadLevel]);

  async function handleSubmit(answer) {
    if (timeoutHandledRef.current) return;
    setSubmitting(true);
    setFeedback('');

    try {
      const data = await submitAnswer(participationId, playerId, level.id, answer);

      if (data.timed_out) {
        goToResult(
          { total_time_seconds: data.total_time_seconds, completed_levels: data.completed_levels },
          true
        );
        return;
      }

      if (!data.correct) {
        setFeedbackType('error');
        setFeedback(data.message || 'Réponse incorrecte. Réessayez !');
        setTimeout(() => {
          setSelectedLetters([]);
          setUsedLetterIds([]);
        }, 800);
        return;
      }

      setFeedbackType('success');
      setFeedback(data.message);

      if (data.completed) {
        localStorage.setItem('resultTimedOut', 'false');
        setTimeout(() => goToResult({ total_time_seconds: data.total_time_seconds }, false), 1500);
      } else {
        setTimeout(() => loadLevel(), 1200);
      }
    } catch (err) {
      setFeedbackType('error');
      setFeedback(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!level || submitting || timeoutHandledRef.current) return;
    if (selectedLetters.length !== level.word_length) return;
    const answer = selectedLetters.map((l) => l.letter).join('');
    handleSubmit(answer);
  }, [selectedLetters]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleLetterClick(letterObj) {
    if (!level || selectedLetters.length >= level.word_length) return;
    setSelectedLetters([...selectedLetters, letterObj]);
    setUsedLetterIds([...usedLetterIds, letterObj.id]);
    setFeedback('');
  }

  function handleSlotClick(index) {
    const letterToRemove = selectedLetters[index];
    if (!letterToRemove) return;
    const newSelected = [...selectedLetters];
    newSelected.splice(index, 1);
    setSelectedLetters(newSelected);
    setUsedLetterIds(usedLetterIds.filter((id) => id !== letterToRemove.id));
    setFeedback('');
  }

  function handleReset() {
    setSelectedLetters([]);
    setUsedLetterIds([]);
    setFeedback('');
  }

  function handleBackspace() {
    if (selectedLetters.length === 0) return;
    const lastLetter = selectedLetters[selectedLetters.length - 1];
    setSelectedLetters(selectedLetters.slice(0, -1));
    setUsedLetterIds(usedLetterIds.filter((id) => id !== lastLetter.id));
    setFeedback('');
  }

  async function handleQuitGame() {
    if (!window.confirm('Quitter le jeu ? Votre progression sera sauvegardée (temps en cours).')) return;
    isLeavingRef.current = true;
    setSaving(true);
    try {
      await persistProgress();
      navigate('/');
    } catch {
      navigate('/');
    }
  }

  if (loading) {
    return (
      <div className="page game-page">
        <Header showNav={false} />
        <main className="container">
          <p className="message message--info">Chargement du niveau...</p>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page game-page">
        <Header showNav={false} />
        <main className="container">
          <p className="message message--error">{error}</p>
        </main>
      </div>
    );
  }

  return (
    <div className="page game-page">
      <Header showNav={false} subtitle="4 Images + 1 Mot" />

      <main className="container">
        <div className="game-header">
          <div className="game-header__level">
            Niveau {level.level_number}
            {participation && (
              <span className="game-header__progress">/ {participation.total_levels}</span>
            )}
          </div>
          <Timer
            startedAt={startedAt}
            isRunning={!timeoutHandledRef.current}
            timeLimit={timeLimit}
            onTimeUp={onTimeUp}
            countdown
          />
        </div>

        <p className="game-time-rule">
          ⏱ 4 minutes maximum — le plus rapide est premier au classement
        </p>

        {level.hint && <p className="game-hint">💡 Indice : {level.hint}</p>}

        <ImageGrid images={level.images} />

        <AnswerSlots
          wordLength={level.word_length}
          selectedLetters={selectedLetters}
          onSlotClick={handleSlotClick}
        />

        {feedback && <p className={`message message--${feedbackType}`}>{feedback}</p>}

        <LetterBank
          letters={level.letters}
          usedLetterIds={usedLetterIds}
          onLetterClick={handleLetterClick}
        />

        <div className="game-actions">
          <button type="button" className="btn btn--outline" onClick={handleBackspace} disabled={selectedLetters.length === 0 || submitting}>
            Effacer
          </button>
          <button type="button" className="btn btn--outline" onClick={handleReset} disabled={selectedLetters.length === 0 || submitting}>
            Réinitialiser
          </button>
          <button type="button" className="btn btn--outline btn--quit" onClick={handleQuitGame} disabled={saving || submitting}>
            {saving ? 'Sauvegarde...' : 'Quitter'}
          </button>
        </div>

        {submitting && <p className="message message--info">Vérification en cours...</p>}
      </main>
    </div>
  );
}

export default Game;
