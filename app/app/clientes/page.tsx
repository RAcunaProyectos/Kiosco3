import { CustomerPage } from '@/components/customer-page';
import { getCloudCustomers } from '@/lib/cloud-store';
import { getTenantContext } from '@/lib/tenant';
import { getCustomers } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

export default async function ClientesPage() { const tenant = await getTenantContext(); const rows = tenant ? await getCloudCustomers(tenant) : getCustomers(); return <CustomerPage initialRows={rows.map((customer: any) => ({ id: customer.id, name: customer.name, balance: Number(customer.balance || 0) }))} />; }
