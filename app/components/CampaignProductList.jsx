/* eslint-disable react/prop-types */

// The products attached to a campaign, as tiles with a remove button each and
// an "Add product" tile that opens the picker.
export function CampaignProductList({ products, onRemove, onAdd }) {
  return (
    <div className="spe-tiles">
      {products.map((product) => {
        const label = product.title || product.handle;

        return (
          <div className="spe-tile" key={product.id}>
            <button
              type="button"
              className="spe-tile-x"
              aria-label={`Remove ${label}`}
              onClick={() => onRemove(product.id)}
            >
              ×
            </button>
            {product.image ? (
              <img src={product.image} alt="" />
            ) : (
              <div className="spe-tile-ph" aria-hidden="true">🛍️</div>
            )}
            <div className="spe-tile-name">{label}</div>
          </div>
        );
      })}
      <button type="button" className="spe-tile spe-tile-add" onClick={onAdd}>
        <span aria-hidden="true">＋</span>
        Add product
      </button>
    </div>
  );
}
