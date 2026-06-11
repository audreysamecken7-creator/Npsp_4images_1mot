/**
 * Cases de réponse du mot à deviner
 * Affiche les lettres sélectionnées par le joueur
 */

/**
 * @param {object} props
 * @param {number} props.wordLength - Nombre de cases (longueur du mot)
 * @param {Array} props.selectedLetters - Lettres placées dans l'ordre
 * @param {function} props.onSlotClick - Callback pour retirer une lettre (index)
 */
function AnswerSlots({ wordLength, selectedLetters = [], onSlotClick }) {
  // Création des cases vides ou remplies
  const slots = Array.from({ length: wordLength }, (_, index) => {
    return selectedLetters[index] || null;
  });

  return (
    <div className="answer-slots">
      <p className="answer-slots__label">Votre réponse</p>
      <div className="answer-slots__row">
        {slots.map((letterObj, index) => (
          <button
            key={index}
            type="button"
            className={`answer-slots__slot ${letterObj ? 'answer-slots__slot--filled' : ''}`}
            onClick={() => letterObj && onSlotClick(index)}
            aria-label={letterObj ? `Retirer la lettre ${letterObj.letter}` : `Case ${index + 1} vide`}
          >
            {letterObj ? letterObj.letter : ''}
          </button>
        ))}
      </div>
    </div>
  );
}

export default AnswerSlots;
