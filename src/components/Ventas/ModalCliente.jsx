import React, { useState } from 'react';
import { X, User } from 'lucide-react';
import Modal from '../Common/Modal';
import './ModalCliente.css';

const ModalCliente = ({ clientes, setClientes, onClose, onSeleccionar, showNotification }) => {
  const [buscarCliente, setBuscarCliente] = useState('');
  const [nuevoClienteNombre, setNuevoClienteNombre] = useState('');

  const eliminarCliente = (clienteId) => {
    const nuevosClientes = clientes.filter(c => c.id !== clienteId);
    setClientes(nuevosClientes);
    localStorage.setItem('clientes', JSON.stringify(nuevosClientes));
    showNotification('Cliente eliminado', 'warning');
  };

  const clientesFiltrados = clientes.filter(c =>
    buscarCliente === '' || c.nombre.toLowerCase().includes(buscarCliente.toLowerCase())
  );

  const crearCliente = () => {
    const nombre = nuevoClienteNombre.trim();
    
    if (!nombre) {
      showNotification('Ingrese un nombre para el nuevo cliente', 'warning');
      return;
    }

    if (clientes.find(c => c.nombre.toLowerCase() === nombre.toLowerCase())) {
      showNotification('El cliente ya existe', 'error');
      return;
    }

    const nuevoCliente = {
      id: clientes.length + 1,
      nombre,
      saldo: 0
    };

    const nuevosClientes = [...clientes, nuevoCliente];
    setClientes(nuevosClientes);
    localStorage.setItem('clientes', JSON.stringify(nuevosClientes));
    
    setNuevoClienteNombre('');
    showNotification('Cliente creado exitosamente', 'success');
  };

  return (
    <Modal isOpen={true} onClose={onClose}>
      <div className="cliente-modal-content">
        <div className="modal-header">
          <h2 className="modal-title">Seleccionar Cliente para Fiado</h2>
          <button onClick={onClose} className="modal-close">
            <X size={24} />
          </button>
        </div>

        <input
          type="text"
          value={buscarCliente}
          onChange={(e) => setBuscarCliente(e.target.value)}
          placeholder="Buscar cliente..."
          className="modal-search"
        />

        <div className="clientes-list">
          {clientesFiltrados.map(cliente => (
            <button
              key={cliente.id}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSeleccionar(cliente);
              }}
              className="cliente-item"
            >
              <div className="cliente-info">
                <User size={20} />
                <div>
                  <p className="cliente-nombre-modal">{cliente.nombre}</p>
                  <p className="cliente-id">ID: {cliente.id}</p>
                </div>
              </div>
              <div className="cliente-saldo-section">
                <p className="saldo-label">Saldo</p>
                <p className={`saldo-value ${cliente.saldo > 0 ? 'saldo-deudor' : 'saldo-ok'}`}>
                  ${cliente.saldo.toFixed(2)}
                </p>
              </div>
              <div className="cliente-acciones">
                <button 
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (cliente.saldo > 0) {
                      showNotification(`No se puede eliminar a "${cliente.nombre}" porque tiene saldo pendiente`, 'error');
                    } else if (confirm(`¿Estás seguro de eliminar a "${cliente.nombre}"?`)) {
                      eliminarCliente(cliente.id);
                    }
                  }}
                  className="btn-eliminar"
                >
                  <X size={16} />
                </button>
              </div>
            </button>
          ))}
        </div>

        <div className="crear-cliente-section">
          <input
            type="text"
            value={nuevoClienteNombre}
            onChange={(e) => setNuevoClienteNombre(e.target.value)}
            placeholder="Nombre del nuevo cliente"
            className="nuevo-cliente-input"
          />
          <button onClick={crearCliente} className="btn btn-primary crear-btn">
            + Crear Cliente
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ModalCliente;