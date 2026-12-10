import React, { useState, useEffect } from 'react';
import SearchBar from './components/Ventas/SearchBar';
import Carrito from './components/Ventas/Carrito';
import RightPanel from './components/Ventas/RightPanel';
import ModalCliente from './components/Ventas/ModalCliente';
import ProductosModule from './components/Productos/Productos';
import './App.css';

const App = () => {
  // Estados principales
  const [productos, setProductos] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [metodoPago, setMetodoPago] = useState(null);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [notification, setNotification] = useState({ show: false, message: '', type: '' });
  const [showModal, setShowModal] = useState(false);
  const [module, setModule] = useState('Ventas'); // 'Ventas' | 'Productos' | 'Stock' | ...
  // start closed so Ventas occupies full width by default
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Cargar datos iniciales
  useEffect(() => {
    const productosGuardados = localStorage.getItem('productos');
    const clientesGuardados = localStorage.getItem('clientes');
    
    if (productosGuardados) {
      setProductos(JSON.parse(productosGuardados));
    } else {
      const productosEjemplo = [
        { id: 1, codigo: '7790001001001', nombre: 'Coca Cola 500ml', precio: 500, marca: 'Coca Cola', descuento: 0, cantDesc: 0 },
        { id: 2, codigo: '7790002002002', nombre: 'Alfajor Havanna', precio: 350, marca: 'Havanna', descuento: 10, cantDesc: 6 },
        { id: 3, codigo: '7790003003003', nombre: 'Agua Mineral 1.5L', precio: 200, marca: 'Villavicencio', descuento: 0, cantDesc: 0 },
        { id: 4, codigo: '7790004004004', nombre: 'Papas Fritas 150g', precio: 450, marca: 'Lays', descuento: 15, cantDesc: 4 },
        { id: 5, codigo: '7790005005005', nombre: 'Chocolate Milka 100g', precio: 800, marca: 'Milka', descuento: 0, cantDesc: 0 },
      ];
      setProductos(productosEjemplo);
      localStorage.setItem('productos', JSON.stringify(productosEjemplo));
    }
    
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

  // Funciones auxiliares
  const showNotification = (message, type = 'success') => {
    setNotification({ show: true, message, type });
    setTimeout(() => setNotification({ show: false, message: '', type: '' }), 3000);
  };

  const calcularTotal = () => {
    return carrito.reduce((total, item) => {
      let precioUnitario = item.precioBase;
      if (item.porcentajeDescuento > 0 && item.cantidadMinimaDescuento > 0 && item.cantidad >= item.cantidadMinimaDescuento) {
        precioUnitario = item.precioBase * (1 - item.porcentajeDescuento / 100);
      }
      return total + (precioUnitario * item.cantidad);
    }, 0);
  };

  // Funciones de carrito
  const agregarProducto = (producto) => {
    const encontrado = carrito.find(item => item.id === producto.id);
    
    if (encontrado) {
      setCarrito(carrito.map(item => 
        item.id === producto.id 
          ? { ...item, cantidad: item.cantidad + 1 }
          : item
      ));
    } else {
      const nuevoItem = {
        id: producto.id,
        nombre: producto.nombre,
        precioBase: producto.precio,
        porcentajeDescuento: producto.descuento || 0,
        cantidadMinimaDescuento: producto.cantDesc || 0,
        cantidad: 1,
      };
      setCarrito([...carrito, nuevoItem]);
    }
    
    showNotification(`${producto.nombre} agregado`, 'success');
  };

  const editarCantidadProducto = (id, nuevaCantidad) => {
    if (nuevaCantidad <= 0) {
      eliminarProducto(id);
      return;
    }
    
    setCarrito(carrito.map(item => 
      item.id === id ? { ...item, cantidad: nuevaCantidad } : item
    ));
  };

  const eliminarProducto = (id) => {
    setCarrito(carrito.filter(item => item.id !== id));
    showNotification('Producto eliminado', 'warning');
  };

  // Funciones de venta
  const cancelarVenta = () => {
    if (carrito.length > 0 && window.confirm('¿Cancelar la venta actual?')) {
      setCarrito([]);
      setMetodoPago(null);
      setClienteSeleccionado(null);
      showNotification('Venta cancelada', 'warning');
    }
  };

  const handleMetodoPagoChange = (metodo) => {
    setMetodoPago(metodo);
    if (metodo !== 'Fiado') {
      setClienteSeleccionado(null);
      showNotification(`Método de pago: ${metodo}`, 'success');
    }
  };

  const eliminarCliente = (clienteId) => {
    const nuevosClientes = clientes.filter(c => c.id !== clienteId);
    setClientes(nuevosClientes);
    localStorage.setItem('clientes', JSON.stringify(nuevosClientes));
    showNotification('Cliente eliminado', 'warning');
  };

  const handleAbrirModalCliente = () => {
    if (carrito.length === 0) {
      showNotification('Agregue productos antes de seleccionar Fiado', 'warning');
      setMetodoPago(null);
      return;
    }
    setMetodoPago('Fiado');
    setShowModal(true);
  };

  const confirmarClienteFiado = (cliente) => {
    setClienteSeleccionado(cliente);
    setShowModal(false);
    showNotification(`Cliente seleccionado: ${cliente.nombre}`, 'success');
  };

  // Funciones de modal cliente
  const cerrarModalCliente = () => {
    setShowModal(false);
    
    // Si no hay cliente seleccionado, limpiar el método de pago
    if (!clienteSeleccionado) {
      setMetodoPago(null);
    }
  };


  const confirmarVenta = () => {
    if (carrito.length === 0) {
      showNotification('No hay productos para vender', 'warning');
      return;
    }

    if (!metodoPago) {
      showNotification('Seleccione un método de pago', 'warning');
      return;
    }

    if (metodoPago === 'Fiado' && !clienteSeleccionado) {
      showNotification('Seleccione un cliente para venta fiada', 'warning');
      return;
    }

    const totalFinal = calcularTotal();
    
    // Generar recibo
    let recibo = '═══════════════════════════════\n';
    recibo += '       RECIBO DE VENTA\n';
    recibo += '═══════════════════════════════\n\n';
    recibo += `Fecha: ${new Date().toLocaleString()}\n`;
    recibo += `Método de Pago: ${metodoPago}`;
    if (clienteSeleccionado) {
      recibo += ` (${clienteSeleccionado.nombre})`;
    }
    recibo += '\n\n';
    recibo += '───────────────────────────────\n';
    
    carrito.forEach(item => {
      let precioUnitario = item.precioBase;
      if (item.porcentajeDescuento > 0 && item.cantidadMinimaDescuento > 0 && item.cantidad >= item.cantidadMinimaDescuento) {
        precioUnitario = item.precioBase * (1 - item.porcentajeDescuento / 100);
      }
      const subtotal = precioUnitario * item.cantidad;
      recibo += `${item.nombre}\n`;
      recibo += `  ${item.cantidad} x $${precioUnitario.toFixed(2)} = $${subtotal.toFixed(2)}\n`;
    });
    
    recibo += '───────────────────────────────\n';
    recibo += `TOTAL FINAL: $${totalFinal.toFixed(2)}\n`;
    recibo += '═══════════════════════════════\n';
    recibo += '\n  ¡Gracias por su compra!\n';
    recibo += '═══════════════════════════════';
    
    console.log(recibo);
    alert(recibo);

    // Actualizar saldo si es fiado
    if (metodoPago === 'Fiado' && clienteSeleccionado) {
      const clientesActualizados = clientes.map(c => {
        if (c.id === clienteSeleccionado.id) {
          return { ...c, saldo: c.saldo + totalFinal };
        }
        return c;
      });
      setClientes(clientesActualizados);
      localStorage.setItem('clientes', JSON.stringify(clientesActualizados));
    }

    // Resetear estado
    setCarrito([]);
    setMetodoPago(null);
    setClienteSeleccionado(null);
    showNotification('✓ Venta registrada exitosamente', 'success');
  };

  return (
    <div className="kiosk-app">
      {notification.show && (
        <div className={`notification ${notification.type}`}>
          {notification.message}
        </div>
      )}

  <div className={`main-container ${sidebarOpen ? 'sidebar-open' : ''}`} style={{ display: 'flex', gap: '1rem' }}>
        {/* Left collapsible sidebar */}
        <aside className={`left-sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
          <div className="sidebar-inner">
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="sidebar-toggle" onClick={() => setSidebarOpen(false)}>×</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingTop: 8 }}>
              {['Ventas', 'Productos', 'Stock', 'Comerciantes', 'Pagos', 'Clientes'].map((m) => (
                <button
                  key={m}
                  onClick={() => setModule(m)}
                  className={`sidebar-btn ${module === m ? 'active' : ''}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Small open button when sidebar closed */}
        {!sidebarOpen && (
          <button className="sidebar-open-btn" onClick={() => setSidebarOpen(true)}>☰</button>
        )}

  <div className="app-main" style={{ flex: 1 }}>
          {/* Header y botón cancelar */}
          <div className="header">
            <div className="header-content">
              <h1 className="title">Punto de Venta</h1>
              <button onClick={cancelarVenta} className="cancel-button">Cancelar</button>
            </div>
          </div>

          {/* Contenido principal */}
          {module === 'Ventas' ? (
            <div className="main-content">
              <div className="left-panel">
                <SearchBar productos={productos} agregarProducto={agregarProducto} showNotification={showNotification} />
                <h3 className="cart-title">Carrito</h3>
                <Carrito carrito={carrito} onEditarCantidad={editarCantidadProducto} onEliminar={eliminarProducto} />
              </div>
              <RightPanel
                calcularTotal={calcularTotal}
                metodoPago={metodoPago}
                seleccionarMetodoPago={handleMetodoPagoChange}
                abrirModalCliente={handleAbrirModalCliente}
                confirmarVenta={confirmarVenta}
                clienteSeleccionado={clienteSeleccionado}
              />
            </div>
          ) : module === 'Productos' ? (
            <ProductosModule productos={productos} setProductos={setProductos} showNotification={showNotification} />
          ) : (
            <div style={{ padding: 24, background: 'white', borderRadius: 8 }}>
              <h2>{module}</h2>
              <p>Pantalla de <strong>{module}</strong> en desarrollo.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal Clientes (componente) */}
      {showModal && (
        <ModalCliente
          clientes={clientes}
          setClientes={setClientes}
          onClose={cerrarModalCliente}
          onSeleccionar={confirmarClienteFiado}
          onEliminar={eliminarCliente}
          showNotification={showNotification}
        />
      )}
    </div>
  );
};

export default App;