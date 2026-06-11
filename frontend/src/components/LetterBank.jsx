/**
 * Banque de lettres cliquables
 * Le joueur sélectionne les lettres pour composer sa réponse
 */

/**
 * @param {object} props
 * @param {Array} props.letters - Lettres disponibles { id, letter, letter_order }
 * @param {Array} props.usedLetterIds - IDs des lettres déjà utilisées dans la réponse
 * @param {function} props.onLetterClick - Callback quand une lettre est cliquée
 */
function LetterBank({ letters = [], usedLetterIds = [], onLetterClick }) {
  return (
    <div className="letter-bank">
      <p className="letter-bank__label">Lettres disponibles</p>
      <div className="letter-bank__tiles">
        {letters.map((letterObj) => {
          const isUsed = usedLetterIds.includes(letterObj.id);

          return (
            <button
              key={letterObj.id}
              type="button"
              className={`letter-bank__tile ${isUsed ? 'letter-bank__tile--used' : ''}`}
              onClick={() => !isUsed && onLetterClick(letterObj)}
              disabled={isUsed}
              aria-label={`Lettre ${letterObj.letter}`}
            >
              {letterObj.letter}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default LetterBank;
