import pg from 'pg'
export function createPool() {
  const pool = new pg.Pool({
    connectionString:process.env.DATABASE_URL || undefined,
    application_name:'table-club', max:6, idleTimeoutMillis:12000,
    connectionTimeoutMillis:4000, statement_timeout:8000, idle_in_transaction_session_timeout:10000
  })
  pool.on('error', err => console.error('DB connection lost', err.code))
  return pool
}
export async function transaction(pool, fn, {readSnapshot=false}={}) {
  const client=await pool.connect()
  try {
    await client.query(readSnapshot?'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY':'BEGIN')
    const result=await fn(client)
    await client.query('COMMIT')
    return result
  } catch(err) {
    await client.query('ROLLBACK').catch(()=>{})
    throw err
  } finally { client.release() }
}
export async function rows(db, sql, params=[]) {
  return (await db.query(sql,params)).rows
}
export async function one(db, sql, params=[]) {
  return (await rows(db,sql,params))[0]
}
