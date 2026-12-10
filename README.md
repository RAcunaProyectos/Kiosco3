# KioscoOS Web SaaS

Nueva aplicación web para operar kioscos, construida con Next.js App Router, TypeScript y Supabase.

## Desarrollo local

```bash
cp .env.example .env.local
npm install
npm run dev
```

Sin credenciales Supabase, el flujo de login/registro funciona en modo local con una cookie de sesión de desarrollo. En producción se requiere Supabase: nunca se debe usar el fallback local.

## Base de datos

Aplicar `supabase/migrations/0001_initial.sql` con Supabase CLI. La migración agrega tenants explícitos, memberships, roles, RLS, entidades operativas, auditoría y la función `record_sale`, que registra venta, ítems, cobro, deuda e inventario en una transacción con idempotencia.

## Migración legacy

El script es de solo lectura y no modifica `../kiosco.db`:

```bash
npm run migrate:legacy -- --organization=<uuid> --location=<uuid> --dry-run
```

La siguiente iteración conecta el reporte de conflictos y la escritura a Supabase con `legacy_id` para reanudar sin duplicados.

## Verificaciones

```bash
npm run typecheck
npm test
npm run build
```
