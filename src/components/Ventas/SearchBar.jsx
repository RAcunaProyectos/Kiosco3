import React from 'react';

const SearchBar = ({ productos, agregarProducto, showNotification }) => {
  return (
    <div style={{ marginBottom: '0.75rem' }}>
      <input
        type="text"
        placeholder="Escanear código de barras o buscar producto..."
        style={{
          padding: '0.75rem',
          border: '1px solid #e2e8f0',
          borderRadius: '0.375rem',
          width: '100%',
          fontSize: '0.875rem',
          background: 'white',
          boxShadow: 'none'
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            const producto = productos.find(p =>
              p.codigo === e.target.value ||
              p.nombre.toLowerCase().includes(e.target.value.toLowerCase())
            );
            if (producto) {
              agregarProducto(producto);
              e.target.value = '';
            } else {
              showNotification('Producto no encontrado', 'warning');
            }
          }
        }}
      />
    </div>
  );
};

export default SearchBar;
