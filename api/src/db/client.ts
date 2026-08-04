import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema.ts'

export const DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://trekie:trekie@localhost:5434/trekie'

const client = postgres(DATABASE_URL)

export const db = drizzle(client, { schema })
export { schema }
