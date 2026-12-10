import React from 'react';
import { ShoppingCart, Trash2, Plus, Minus } from 'lucide-react';
import './Carrito.css';

const Carrito = ({ carrito, onEditarCantidad, onEliminar }) => {
  const calcularPrecioAplicado = (item) => {
    let precioUnitario = item.precioBase;
    if (item.porcentajeDescuento > 0 && item.cantidadMinimaDescuento > 0 && item.cantidad >= item.cantidadMinimaDescuento) {
      precioUnitario = item.precioBase * (1 - item.porcentajeDescuento / 100);
    }
    return precioUnitario;
  };

  return (
    <div className="carrito-container glass-card">
      <h3 className="carrito-title">
        <ShoppingCart size={24} />
        Carrito de Compras
      </h3>
      
      {carrito.length === 0 ? (
        <div className="carrito-empty">
          <ShoppingCart size={64} className="empty-icon" />
          <p className="empty-text">El carrito está vacío</p>
          <p className="empty-subtext">Agregue productos para comenzar</p>
        </div>
      ) : (
        <div className="carrito-items">
          {carrito.map(item => {
            const precioUnitario = calcularPrecioAplicado(item);
            const subtotal = precioUnitario * item.cantidad;
            const tieneDescuento = item.porcentajeDescuento > 0 && item.cantidadMinimaDescuento > 0 && item.cantidad >= item.cantidadMinimaDescuento;

            return (
              <div key={item.id} className="carrito-item">
                <div className="item-info">
                  <h4 className="item-name">{item.nombre}</h4>
                  {tieneDescuento && (
                    <span className="item-discount-badge">
                      🎉 {item.porcentajeDescuento}% Descuento Aplicado
                    </span>
                  )}
                </div>

                <div className="item-actions">
                  <div className="quantity-controls">
                    <button onClick={() => onEditarCantidad(item.id, item.cantidad - 1)} className="qty-btn">
                      <Minus size={16} />
                    </button>
                    <span className="qty-value">{item.cantidad}</span>
                    <button onClick={() => onEditarCantidad(item.id, item.cantidad + 1)} className="qty-btn">
                      <Plus size={16} />
                    </button>
                  </div>

                  <div className="item-pricing">
                    <p className="item-unit-price">${precioUnitario.toFixed(2)} c/u</p>
                    <p className="item-subtotal">${subtotal.toFixed(2)}</p>
                  </div>

                  <button onClick={() => onEliminar(item.id)} className="btn-delete">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Carrito;