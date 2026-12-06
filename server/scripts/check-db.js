// Quick database check: connects with MONGODB_URI, shows which user/database is used (never the password),
// the user's roles, and proves it can write by inserting and deleting one test document.
// Run with: npm run db:check
import 'dotenv/config'
import mongoose from 'mongoose'
import { connectToMongo } from '../config/db.js'

try {
  const conn = await connectToMongo(process.env.MONGODB_URI)
  const db = conn.connection.db
  const user = decodeURIComponent((process.env.MONGODB_URI.match(/\/\/([^:@/]+)/) || [])[1] || '?')
  console.log(`Connected to database "${db.databaseName}" as user "${user}"`)

  const status = await db.command({ connectionStatus: 1, showPrivileges: false })
  const roles = status.authInfo?.authenticatedUserRoles?.map((r) => `${r.role}@${r.db}`) || []
  console.log(`Roles: ${roles.join(', ') || '(none reported)'}`)

  const probe = db.collection('_voyara_write_check')
  const { insertedId } = await probe.insertOne({ at: new Date() })
  await probe.deleteOne({ _id: insertedId })
  await probe.drop().catch(() => {})
  console.log('Read/write check: OK')
} catch (err) {
  console.error('Database check FAILED:', err.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
