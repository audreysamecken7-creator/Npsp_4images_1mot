/**
 * Grille 2x2 des 4 images d'un niveau
 * Affiche des placeholders si les images ne sont pas encore uploadées
 */

/**
 * @param {object} props
 * @param {Array} props.images - Tableau des images { image_url, image_order }
 */
function ImageGrid({ images = [] }) {
  // Création de 4 emplacements (images ou placeholders)
  const slots = [1, 2, 3, 4].map((order) => {
    const image = images.find((img) => img.image_order === order);
    return { order, image };
  });

  return (
    <div className="image-grid">
      {slots.map(({ order, image }) => (
        <div key={order} className="image-grid__item">
          {image ? (
            <img
              src={image.image_url}
              alt={`Indice image ${order}`}
              className="image-grid__img"
              loading="lazy"
            />
          ) : (
            <div className="image-grid__placeholder">
              <span>Image {order}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default ImageGrid;
