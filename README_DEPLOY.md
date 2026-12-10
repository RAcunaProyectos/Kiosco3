# KioscoOS: preparación para producción

La aplicación web está preparada para desplegar el frontend y usar Supabase Auth + PostgreSQL como fuente de verdad. El modo SQLite que se activa cuando faltan las variables de Supabase es únicamente para desarrollo local y no debe habilitarse en una cuenta comercial.

## Antes de vender una cuenta

1. Crear un proyecto Supabase y aplicar `supabase/migrations/0001_initial.sql` y luego `supabase/seed.sql`.
2. Configurar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y las variables de Mercado Pago en el servidor.
3. Confirmar el correo de una cuenta de prueba, completar onboarding y verificar que la organización y `Sucursal principal` fueron creadas por el trigger de Auth.
4. Crear dos cuentas de prueba. Los productos, stock, clientes, ventas y caja deben ser distintos; nunca se debe aceptar `organization_id` o `location_id` enviados por el navegador.
5. Configurar backups de Supabase y retención/PITR desde el proyecto. Para el fallback local existe `npm run backup:local`, pero no es un mecanismo de backup SaaS.
6. Ejecutar `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` antes de publicar.

## Cortes de conexión

Las operaciones confirmadas en PostgreSQL quedan persistidas aunque se cierre el navegador o se corte la luz. Sin conexión, una venta no confirmada debe mostrar error y reintentarse; todavía no se debe prometer funcionamiento offline ni sincronización automática.
