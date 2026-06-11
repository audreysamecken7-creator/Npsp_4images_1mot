/**
 * Gestion des niveaux d'une session (admin)
 * Création, modification, import images (4 emplacements) et lettres
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  getAdminLevels,
  createLevel,
  updateLevel,
  deleteLevel,
  uploadLevelImages,
  saveLevelLetters,
} from '../api';

function AdminLevels() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [newLevel, setNewLevel] = useState({ level_number: '', answer: '', hint: '' });
  const [editingLevel, setEditingLevel] = useState(null);
  const [lettersByLevel, setLettersByLevel] = useState({});
  // Fichiers sélectionnés pour l'import groupé (4 images d'un coup)
  const [bulkFilesByLevel, setBulkFilesByLevel] = useState({});
  const [uploadingSlot, setUploadingSlot] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) { navigate('/admin'); return; }
    loadLevels();
  }, [sessionId, navigate]);

  async function loadLevels() {
    try {
      const data = await getAdminLevels(sessionId);
      setLevels(data.levels);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateLevel(e) {
    e.preventDefault();
    try {
      await createLevel({
        session_id: parseInt(sessionId, 10),
        level_number: parseInt(newLevel.level_number, 10),
        answer: newLevel.answer,
        hint: newLevel.hint,
      });
      setShowForm(false);
      setNewLevel({ level_number: '', answer: '', hint: '' });
      setMessage('Niveau créé.');
      loadLevels();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function handleUpdateAnswer(levelId, answer, hint) {
    try {
      await updateLevel(levelId, { answer, hint });
      setMessage('Réponse mise à jour.');
      setEditingLevel(null);
      loadLevels();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function handleDelete(levelId) {
    if (!window.confirm('Supprimer ce niveau ?')) return;
    try {
      await deleteLevel(levelId);
      setMessage('Niveau supprimé.');
      loadLevels();
    } catch (err) {
      setMessage(err.message);
    }
  }

  /**
   * Import d'une image sur un emplacement précis (1 à 4)
   */
  async function handleUploadSlot(levelId, imageOrder, file) {
    if (!file) return;

    setUploadingSlot(`${levelId}-${imageOrder}`);
    try {
      await uploadLevelImages(levelId, [file], { imageOrder });
      setMessage(`Image ${imageOrder} importée avec succès.`);
      loadLevels();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setUploadingSlot(null);
    }
  }

  /**
   * Import groupé de jusqu'à 4 images en une fois
   */
  async function handleBulkUpload(levelId) {
    const files = bulkFilesByLevel[levelId] || [];

    if (files.length === 0) {
      setMessage('Sélectionnez entre 1 et 4 images.');
      return;
    }

    setUploadingSlot(`${levelId}-bulk`);
    try {
      const options = files.length === 4 ? { replaceAll: true } : {};
      const data = await uploadLevelImages(levelId, files, options);
      setMessage(data.message);
      setBulkFilesByLevel({ ...bulkFilesByLevel, [levelId]: [] });
      loadLevels();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setUploadingSlot(null);
    }
  }

  async function handleSaveLetters(levelId) {
    const input = lettersByLevel[levelId] || '';
    const letters = input.split('').filter((c) => c.trim());
    if (letters.length === 0) {
      setMessage('Saisissez les lettres (ex: ENGAEMENTTXR).');
      return;
    }
    try {
      await saveLevelLetters(levelId, letters);
      setMessage('Lettres enregistrées.');
      setLettersByLevel({ ...lettersByLevel, [levelId]: '' });
      loadLevels();
    } catch (err) {
      setMessage(err.message);
    }
  }

  /**
   * Retourne l'image existante pour un emplacement donné
   */
  function getImageAtSlot(level, order) {
    return (level.images || []).find((img) => img.image_order === order);
  }

  return (
    <div className="page admin-page">
      <header className="admin-header">
        <div>
          <Link to="/admin/sessions" className="admin-back">← Sessions</Link>
          <h1>Niveaux — Session #{sessionId}</h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Annuler' : '+ Nouveau niveau'}
        </button>
      </header>

      <main className="container">
        {message && <p className="message message--info">{message}</p>}

        {showForm && (
          <form onSubmit={handleCreateLevel} className="card form admin-form">
            <h3>Créer un niveau</h3>
            <div className="form-row">
              <div className="form-group">
                <label>Numéro *</label>
                <input type="number" min="1" value={newLevel.level_number}
                  onChange={(e) => setNewLevel({ ...newLevel, level_number: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Réponse *</label>
                <input value={newLevel.answer}
                  onChange={(e) => setNewLevel({ ...newLevel, answer: e.target.value.toUpperCase() })} required />
              </div>
            </div>
            <div className="form-group">
              <label>Indice</label>
              <input value={newLevel.hint}
                onChange={(e) => setNewLevel({ ...newLevel, hint: e.target.value })} />
            </div>
            <button type="submit" className="btn btn--primary">Créer</button>
          </form>
        )}

        {loading ? (
          <p>Chargement...</p>
        ) : levels.length === 0 ? (
          <p className="message message--warning">Aucun niveau. Créez le premier niveau.</p>
        ) : (
          <div className="admin-list">
            {levels.map((level) => (
              <div key={level.id} className="card admin-level-card">
                <div className="admin-level-card__header">
                  <h3>Niveau {level.level_number}</h3>
                  <button type="button" className="btn btn--small btn--danger" onClick={() => handleDelete(level.id)}>
                    Supprimer
                  </button>
                </div>

                {editingLevel === level.id ? (
                  <div className="form-row">
                    <input
                      defaultValue={level.answer}
                      id={`answer-${level.id}`}
                      placeholder="Réponse"
                    />
                    <input
                      defaultValue={level.hint || ''}
                      id={`hint-${level.id}`}
                      placeholder="Indice"
                    />
                    <button
                      type="button"
                      className="btn btn--small btn--primary"
                      onClick={() => {
                        const answer = document.getElementById(`answer-${level.id}`).value;
                        const hint = document.getElementById(`hint-${level.id}`).value;
                        handleUpdateAnswer(level.id, answer, hint);
                      }}
                    >
                      Sauvegarder
                    </button>
                  </div>
                ) : (
                  <p>
                    <strong>Réponse :</strong> {level.answer} | <strong>Indice :</strong> {level.hint || '—'}
                    <button type="button" className="btn btn--small btn--outline" onClick={() => setEditingLevel(level.id)}>
                      Modifier
                    </button>
                  </p>
                )}

                <p><strong>Images :</strong> {level.image_count}/4 | <strong>Lettres :</strong> {level.letter_count}</p>

                {/* 4 emplacements d'images individuels */}
                <div className="admin-level-section">
                  <label>Images du niveau (4 emplacements)</label>
                  <p className="admin-level-hint">
                    Importez une image par emplacement, ou sélectionnez jusqu'à 4 images ci-dessous.
                  </p>

                  <div className="admin-image-slots">
                    {[1, 2, 3, 4].map((slot) => {
                      const existingImage = getImageAtSlot(level, slot);
                      const isUploading = uploadingSlot === `${level.id}-${slot}`;

                      return (
                        <div key={slot} className="admin-image-slot">
                          <span className="admin-image-slot__label">Image {slot}</span>
                          {existingImage ? (
                            <img
                              src={existingImage.image_url}
                              alt={`Niveau ${level.level_number} - image ${slot}`}
                              className="admin-image-slot__preview"
                            />
                          ) : (
                            <div className="admin-image-slot__empty">Vide</div>
                          )}
                          <label className="btn btn--small btn--outline admin-image-slot__btn">
                            {isUploading ? 'Import...' : existingImage ? 'Remplacer' : 'Choisir'}
                            <input
                              type="file"
                              accept="image/*"
                              className="admin-image-slot__input"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadSlot(level.id, slot, file);
                                e.target.value = '';
                              }}
                              disabled={!!isUploading}
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Import groupé optionnel */}
                <div className="admin-level-section">
                  <label>Import groupé (1 à 4 images)</label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []).slice(0, 4);
                      setBulkFilesByLevel({ ...bulkFilesByLevel, [level.id]: files });
                    }}
                  />
                  {(bulkFilesByLevel[level.id]?.length > 0) && (
                    <p className="admin-level-hint">
                      {bulkFilesByLevel[level.id].length} image(s) sélectionnée(s)
                    </p>
                  )}
                  <button
                    type="button"
                    className="btn btn--small btn--secondary"
                    onClick={() => handleBulkUpload(level.id)}
                    disabled={uploadingSlot === `${level.id}-bulk`}
                  >
                    {uploadingSlot === `${level.id}-bulk` ? 'Import en cours...' : 'Importer la sélection'}
                  </button>
                </div>

                {/* Lettres proposées */}
                <div className="admin-level-section">
                  <label>Lettres proposées (sans espace)</label>
                  <input
                    type="text"
                    placeholder="Ex: ENGAEMENTTXR"
                    value={lettersByLevel[level.id] || ''}
                    onChange={(e) => setLettersByLevel({
                      ...lettersByLevel,
                      [level.id]: e.target.value.toUpperCase(),
                    })}
                  />
                  <button type="button" className="btn btn--small btn--secondary" onClick={() => handleSaveLetters(level.id)}>
                    Enregistrer lettres
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default AdminLevels;
