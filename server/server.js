// Entry point: load settings, connect to MongoDB, then start listening.
import 'dotenv/config' // must be the first import so process.env is filled before anything reads it
import app from './app.js'
import connectDB from './config/db.js'

const PORT = process.env.PORT || 5000

// Fail fast with a clear message if a required setting is missing.
const required = ['MONGODB_URI', 'JWT_SECRET']
const missing = required.filter((name) => !process.env[name])
if (missing.length) {
  console.error(`Missing ${missing.join(', ')} in server/.env. Copy .env.example to .env and fill them in.`)
  process.exit(1)
}

await connectDB()

app.listen(PORT, () => {
  console.log(`VOYARA API running on http://localhost:${PORT}/api`)
})
