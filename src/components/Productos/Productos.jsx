import React, { useState, useEffect } from 'react';
import './Productos.css';

const ProductosModule = ({ productos, setProductos, showNotification }) => {
  const [form, setForm] = useState({ id: '', codigo: '', nombre: '', marca: '', precio: '', tamano: '', unidad: '', descuento: '', cantDesc: '' });
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState('');
  const [filtered, setFiltered] = useState(productos || []);

  useEffect(() => {
    setFiltered(
      productos.filter(p =>
        query.trim() === '' ||
        p.nombre.toLowerCase().includes(query.toLowerCase()) ||
        (p.codigo && p.codigo.includes(query))
      )
    );
  }, [productos, query]);

  useEffect(() => {
    // ensure form id auto increments
    if (!form.id) {
      const maxId = productos.reduce((m, p) => Math.max(m, p.id || 0), 0);
      setForm(f => ({ ...f, id: maxId + 1 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const agregarProducto = () => {
    const nombre = (form.nombre || '').trim();
    if (!nombre) {
      showNotification('Ingrese el nombre del producto', 'warning');
      return;
    }
    const nuevo = {
      id: Number(form.id) || (productos.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1),
      codigo: form.codigo || '',
      nombre: nombre,
      marca: form.marca || '',
      precio: Number(form.precio) || 0,
      tamano: form.tamano || '',
      unidad: form.unidad || '',
      descuento: Number(form.descuento) || 0,
      cantDesc: Number(form.cantDesc) || 0,
    };
    const nuevos = [...productos, nuevo];
    setProductos(nuevos);
    localStorage.setItem('productos', JSON.stringify(nuevos));
    showNotification('Producto agregado', 'success');
    setForm({ id: nuevos.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1, codigo: '', nombre: '', marca: '', precio: '', tamano: '', unidad: '', descuento: '', cantDesc: '' });
  };

  const seleccionarProducto = (p) => {
    setSelectedId(p.id);
    setForm({
      id: p.id,
      codigo: p.codigo || '',
      nombre: p.nombre || '',
      marca: p.marca || '',
      precio: p.precio || '',
      tamano: p.tamano || '',
      unidad: p.unidad || '',
      descuento: p.descuento || '',
      cantDesc: p.cantDesc || ''
    });
  };

  const modificarProducto = () => {
    if (selectedId == null) {
      showNotification('Seleccione un producto para modificar', 'warning');
      return;
    }
    const nuevos = productos.map(p => p.id === selectedId ? {
      ...p,
      codigo: form.codigo,
      nombre: form.nombre,
      marca: form.marca,
      precio: Number(form.precio) || 0,
      tamano: form.tamano,
      unidad: form.unidad,
      descuento: Number(form.descuento) || 0,
      cantDesc: Number(form.cantDesc) || 0,
    } : p);
    setProductos(nuevos);
    localStorage.setItem('productos', JSON.stringify(nuevos));
    showNotification('Producto modificado', 'success');
  };

  const eliminarProducto = () => {
    if (selectedId == null) {
      showNotification('Seleccione un producto para eliminar', 'warning');
      return;
    }
    if (!window.confirm('¿Eliminar el producto seleccionado?')) return;
    const nuevos = productos.filter(p => p.id !== selectedId);
    setProductos(nuevos);
    localStorage.setItem('productos', JSON.stringify(nuevos));
    showNotification('Producto eliminado', 'warning');
    setSelectedId(null);
    setForm({ id: nuevos.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1, codigo: '', nombre: '', marca: '', precio: '', tamano: '', unidad: '', descuento: '', cantDesc: '' });
  };

  return (
    <div style={{ background: 'white', borderRadius: 8, padding: 16 }}>
      <h2 style={{ marginTop: 0 }}>Productos</h2>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
        <input name="codigo" value={form.codigo} onChange={handleChange} placeholder="Código de barras (opcional)" />
        <input name="nombre" value={form.nombre} onChange={handleChange} placeholder="Nombre del producto" />
        <input name="marca" value={form.marca} onChange={handleChange} placeholder="Marca del producto" />
        <input name="precio" value={form.precio} onChange={handleChange} placeholder="Precio (ej. 1200.50)" />

        <input name="tamano" value={form.tamano} onChange={handleChange} placeholder="Tamaño (ej. 500, 1.5)" />
        <input name="unidad" value={form.unidad} onChange={handleChange} placeholder="Unidad (ej. ml, kg, unidades)" />
        <input name="descuento" value={form.descuento} onChange={handleChange} placeholder="Porcentaje Descuento (ej. 10)" />
        <input name="cantDesc" value={form.cantDesc} onChange={handleChange} placeholder="Unidades para Descuento" />
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button onClick={agregarProducto} style={{ flex: 1, background: '#0ea5e9', color: 'white', padding: '8px 12px', border: 'none', borderRadius: 6 }}>Agregar Producto</button>
        <button onClick={modificarProducto} style={{ flex: 1, background: '#3b82f6', color: 'white', padding: '8px 12px', border: 'none', borderRadius: 6 }}>Modificar Producto Seleccionado</button>
        <button onClick={eliminarProducto} style={{ flex: 1, background: '#ef4444', color: 'white', padding: '8px 12px', border: 'none', borderRadius: 6 }}>Eliminar Producto Seleccionado</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <input style={{ flex: 1, padding: 8 }} placeholder="Buscar producto por nombre o código de barras..." value={query} onChange={e => setQuery(e.target.value)} />
        <button onClick={() => setQuery('')} style={{ padding: '8px 12px' }}>Buscar</button>
      </div>

      <div style={{ maxHeight: '60vh', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 4 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ position: 'sticky', top: 0, background: '#f8fafc' }}>
            <tr>
              <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>ID</th>
              <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>Código Barras</th>
              <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>Nombre</th>
              <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>Marca</th>
              <th style={{ textAlign: 'right', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>Precio</th>
              <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>Tamaño</th>
              <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>Unidad</th>
              <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ddd' }}>Descuento</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id} onClick={() => seleccionarProducto(p)} style={{ background: selectedId === p.id ? '#eef2ff' : 'transparent', cursor: 'pointer' }}>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{p.id}</td>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{p.codigo}</td>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{p.nombre}</td>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{p.marca}</td>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', textAlign: 'right' }}>${(p.precio || 0).toFixed(2)}</td>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{p.tamano || ''}</td>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{p.unidad || ''}</td>
                <td style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>{p.descuento || p.descuento === 0 ? `${p.descuento}% / ${p.cantDesc || 0}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductosModule;
