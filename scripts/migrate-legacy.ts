import fs from 'node:fs'; import path from 'node:path'; import process from 'node:process';
import Database from 'better-sqlite3';

type Options={db:string;organization:string;location:string;dryRun:boolean};
function options():Options{const args=process.argv.slice(2);const get=(key:string, fallback:string)=>args.find(a=>a.startsWith(`--${key}=`))?.split('=').slice(1).join('=')||fallback;return{db:get('db',path.resolve(process.cwd(),'..','kiosco.db')),organization:get('organization',''),location:get('location',''),dryRun:args.includes('--dry-run')}}
function main(){const opts=options();if(!opts.organization||!opts.location){console.error('Uso: npm run migrate:legacy -- --organization=<uuid> --location=<uuid> [--dry-run]');process.exit(2)}if(!fs.existsSync(opts.db)){console.error(`No existe ${opts.db}`);process.exit(2)}const db=new Database(opts.db,{readonly:true});const tables=['productos','comerciante','clientes','pagos','movimientos','stock','pagos_fiado'];const counts=Object.fromEntries(tables.map(t=>[t,(db.prepare(`select count(*) as count from ${t}`).get() as {count:number}).count]));console.log(JSON.stringify({source:opts.db,organization:opts.organization,location:opts.location,dryRun:opts.dryRun,counts,policy:'Nunca se modifica kiosco.db; reanudar usando legacy_id + organization_id'} ,null,2));db.close()}
main();
