import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { DATABASE_URL } from './client.ts'

/** Standalone migration runner: `npm run db:migrate`. */
const client = postgres(DATABASE_URL, { max: 1 })

await migrate(drizzle(client), { migrationsFolder: './drizzle' })
await client.end()

console.log('Migrations applied.')
