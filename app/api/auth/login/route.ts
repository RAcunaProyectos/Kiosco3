import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/supabase/server';
import { env } from '@/lib/env';
const schema = z.object({ email:z.string().email(), password:z.string().min(8) });
export async function POST(request:Request){const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:'Datos inválidos'},{status:400});const supabase=await createSupabaseServerClient();if(supabase){const {error}=await supabase.auth.signInWithPassword(parsed.data);if(error)return NextResponse.json({error:error.message},{status:401});return NextResponse.json({ok:true});}if(parsed.data.email!==env.DEV_ADMIN_EMAIL||parsed.data.password!==env.DEV_ADMIN_PASSWORD)return NextResponse.json({error:'Credenciales de desarrollo inválidas'},{status:401});const response=NextResponse.json({ok:true,mode:'local'});response.cookies.set('kiosco_session',JSON.stringify({email:parsed.data.email,role:'superadmin'}),{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:60*60*24*7});return response;}
