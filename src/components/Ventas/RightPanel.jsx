import React from 'react';

const RightPanel = ({ calcularTotal, metodoPago, seleccionarMetodoPago, abrirModalCliente, confirmarVenta, clienteSeleccionado }) => {
  return (
    <div style={{
      background: 'white',
      borderRadius: '0.375rem',
      padding: '0.75rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem',
      boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)'
    }}>
      <div style={{ marginBottom: '0.5rem' }}>
        <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.25rem' }}>Total a Pagar</div>
        <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981' }}>${calcularTotal().toFixed(2)}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
        {['Efectivo', 'Tarjeta', 'Transferencia', 'Fiado'].map(metodo => (
          <button 
            key={metodo} 
            onClick={() => {
              if (metodo === 'Fiado') {
                abrirModalCliente();
              } else {
                seleccionarMetodoPago(metodo);
              }
            }}
            style={{ 
              padding: '0.75rem', 
              background: metodoPago === metodo ? '#eff6ff' : 'white', 
              border: `1px solid ${metodoPago === metodo ? '#3b82f6' : '#e2e8f0'}`, 
              borderRadius: '0.375rem', 
              color: metodoPago === metodo ? '#3b82f6' : '#64748b', 
              fontSize: '0.875rem', 
              fontWeight: 600, 
              cursor: 'pointer', 
              textAlign: 'center' 
            }}
          >
            {metodo}
          </button>
        ))}
      </div>

      {clienteSeleccionado && (
        <div style={{ padding: '0.5rem', background: '#fffbeb', borderRadius: '0.375rem', border: '1px solid #fde68a', fontSize: '0.75rem' }}>
          <span style={{ color: '#92400e' }}>Cliente: </span>
          <span style={{ color: '#78350f', fontWeight: 600 }}>{clienteSeleccionado.nombre}</span>
        </div>
      )}

      <button className="confirm-btn" onClick={confirmarVenta} style={{ marginTop: 'auto', padding: '0.75rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: 600, cursor: 'pointer' }}>Confirmar Venta</button>
    </div>
  );
};

export default RightPanel;
