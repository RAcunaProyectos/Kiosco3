import { TablePage } from '@/components/table-page';

export const dynamic = 'force-dynamic';

export default function AdminPage() { return <TablePage title="Administración de plataforma" subtitle="Solo superadmins · organizaciones, planes y eventos de facturación" action="Nuevo plan" columns={[{ key: 'name', label: 'Organización' }, { key: 'owner', label: 'Owner' }, { key: 'plan', label: 'Plan' }, { key: 'status', label: 'Suscripción' }, { key: 'users', label: 'Usuarios' }, { key: 'created', label: 'Alta' }]} rows={[]} empty="No hay organizaciones para mostrar. Esta vista no usa datos de ejemplo." />; }
