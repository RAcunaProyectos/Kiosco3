import { useState, useEffect } from 'react';

export const useVentas = () => {
  // Estados principales
  const [productos, setProductos] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [metodoPago, setMetodoPago] = useState(null);
  const [notification, setNotification] = useState({ show: false, message: '', type: '' });

  // Cargar datos iniciales
  useEffect(() => {
    const productosGuardados = localStorage.getItem('productos');
    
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
      showNotification('Venta cancelada', 'warning');
      return true;
    }
    return false;
  };

  const seleccionarMetodoPago = (metodo) => {
    setMetodoPago(metodo);
    showNotification(`Método de pago: ${metodo}`, 'success');
  };

  return {
    // Estados
    productos,
    carrito,
    metodoPago,
    notification,
    // Funciones carrito
    agregarProducto,
    editarCantidadProducto,
    eliminarProducto,
    // Funciones venta
    calcularTotal,
    cancelarVenta,
    seleccionarMetodoPago,
    // Utilidades
    showNotification,
  };
};