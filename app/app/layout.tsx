import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { getAccountInfo } from '@/lib/account';
import { TenantError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  let account;
  try { account = await getAccountInfo(); } catch (error) {
    if (error instanceof TenantError && error.status === 401) redirect('/login');
    throw error;
  }
  return <AppShell account={account}>{children}</AppShell>;
}
