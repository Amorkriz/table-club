import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {createPool,transaction,one} from './db.mjs'
import catalog from '../dist/games.js'

export async function migrate(pool) {
  const dir=new URL('../migrations/',import.meta.url)
  await transaction(pool,async db=>{
    await db.query('SELECT pg_advisory_xact_lock(74283162)')
    await db.query('CREATE TABLE IF NOT EXISTS club_migrations (name text PRIMARY KEY, digest text NOT NULL)')
    for(const file of (await readdir(dir)).filter(f=>/^\d+[-\w]+\.sql$/.test(f)).sort()) {
      const sql=await readFile(new URL(file,dir),'utf8')
      const digest=createHash('sha256').update(sql).digest('hex')
      const record=await one(db,'SELECT digest FROM club_migrations WHERE name=$1',[file])
      if(record && record.digest!==digest) throw Error('Migration changed: '+file)
      if(!record) {
        await db.query(sql)
        await db.query('INSERT INTO club_migrations(name,digest) VALUES($1,$2)',[file,digest])
      }
    }
    for(const g of catalog.library) await db.query(`INSERT INTO games(id,slug,counts,join_at)
      VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET slug=$2,counts=$3,join_at=$4`,
      [g.id,g.slug,g.players,g.joinAt||'match'])
  })
}
if(pathToFileURL(process.argv[1]).href===import.meta.url) {
  const pool=createPool()
  try{await migrate(pool);console.log('Table Club schema ready')}finally{await pool.end()}
}
