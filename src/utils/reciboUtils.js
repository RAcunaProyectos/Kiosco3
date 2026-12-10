export const generarRecibo = (venta) => {
  const {
    carrito,
    metodoPago,
    clienteSeleccionado,
    totalFinal,
  } = venta;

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
    if (item.porcentajeDescuento > 0 && 
        item.cantidadMinimaDescuento > 0 && 
        item.cantidad >= item.cantidadMinimaDescuento) {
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
  
  return recibo;
};