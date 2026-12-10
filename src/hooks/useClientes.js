import { useState, useEffect } from 'react';

export const useClientes = () => {
  const [clientes, setClientes] = useState([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const clientesGuardados = localStorage.getItem('clientes');
    
    if (clientesGuardados) {
      setClientes(JSON.parse(clientesGuardados));
    } else {
      const clientesEjemplo = [
        { id: 1, nombre: 'Juan Pérez', saldo: 0 },
        { id: 2, nombre: 'María García', saldo: 1500 },
        { id: 3, nombre: 'Carlos López', saldo: 500 },
      ];
      setClientes(clientesEjemplo);
      localStorage.setItem('clientes', JSON.stringify(clientesEjemplo));
    }
  }, []);

  const actualizarSaldoCliente = (clienteId, monto) => {
    const clientesActualizados = clientes.map(c => {
      if (c.id === clienteId) {
        return { ...c, saldo: c.saldo + monto };
      }
      return c;
    });
    setClientes(clientesActualizados);
    localStorage.setItem('clientes', JSON.stringify(clientesActualizados));
  };

  const abrirModalCliente = (carritoVacio, onMetodoPagoChange) => {
    if (carritoVacio) {
      return false;
    }
    onMetodoPagoChange('Fiado');
    setShowModal(true);
    return true;
  };

  const cerrarModalCliente = () => {
    setShowModal(false);
  };

  const confirmarClienteFiado = (cliente, showNotification) => {
    setClienteSeleccionado(cliente);
    cerrarModalCliente();
    showNotification(`Fiado para: ${cliente.nombre}`, 'success');
  };

  return {
    // Estados
    clientes,
    setClientes,
    clienteSeleccionado,
    setClienteSeleccionado,
    showModal,
    // Funciones
    actualizarSaldoCliente,
    abrirModalCliente,
    cerrarModalCliente,
    confirmarClienteFiado,
  };
};