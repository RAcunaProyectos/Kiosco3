import React from 'react';
import { DollarSign, CreditCard, Smartphone, FileText } from '../Common/Icon';
import './MetodosPago.css';

const MetodosPago = ({ metodoPago, clienteSeleccionado, onSeleccionarMetodo, onAbrirModalCliente }) => {
  return (
    <div className="metodos-pago-container glass-card">
      <h3 className="metodos-title">Método de Pago</h3>
      <div className="metodos-grid">
        <button
          onClick={() => onSeleccionarMetodo('Efectivo')}
          className={`metodo-btn ${metodoPago === 'Efectivo' ? 'active' : ''}`}
        >
          <DollarSign size={28} />
          Efectivo
        </button>
        <button
          onClick={() => onSeleccionarMetodo('Tarjeta')}
          className={`metodo-btn ${metodoPago === 'Tarjeta' ? 'active' : ''}`}
        >
          <CreditCard size={28} />
          Tarjeta
        </button>
        <button
          onClick={() => onSeleccionarMetodo('Transferencia')}
          className={`metodo-btn ${metodoPago === 'Transferencia' ? 'active' : ''}`}
        >
          <Smartphone size={28} />
          Transferencia
        </button>
        <button
          onClick={() => onAbrirModalCliente ? onAbrirModalCliente() : onSeleccionarMetodo('Fiado')}
          className={`metodo-btn metodo-fiado ${metodoPago === 'Fiado' ? 'active' : ''}`}
        >
          <FileText size={28} />
          Fiado
        </button>
      </div>
      
      {clienteSeleccionado && (
        <div className="cliente-seleccionado">
          <p className="cliente-label">Cliente seleccionado:</p>
          <p className="cliente-nombre">{clienteSeleccionado.nombre}</p>
        </div>
      )}
    </div>
  );
};

export default MetodosPago;