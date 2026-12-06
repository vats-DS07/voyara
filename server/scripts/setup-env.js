// Prepares server/.env on this computer:
//   - creates .env from .env.example if it does not exist
//   - fills JWT_SECRET with a long random value if it is empty
//   - makes sure MONGODB_URI points at the "voyara" database
//   - with --change-db-user: swaps the database username/password inside MONGODB_URI
// It never prints secret values. Run with: npm run setup   (or: npm run db:user)
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'fs'
import crypto from 'crypto'
import readline from 'readline/promises'

// Ask a question in the terminal (only when someone is there to answer).
async function ask(question) {
  if (!process.stdin.isTTY) return ''
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(question)
  rl.close()
  return answer.trim()
}

const envPath = new URL('../.env', import.meta.url)
const examplePath = new URL('../.env.example', import.meta.url)

if (!existsSync(envPath)) {
  copyFileSync(examplePath, envPath)
  console.log('Created server/.env from .env.example')
}

const lines = readFileSync(envPath, 'utf8').split(/\r?\n/)
const valueOf = (name) => {
  const line = lines.find((l) => l.startsWith(`${name}=`))
  return line ? line.slice(name.length + 1).trim() : ''
}
const setValue = (name, value) => {
  const index = lines.findIndex((l) => l.startsWith(`${name}=`))
  if (index === -1) lines.push(`${name}=${value}`)
  else lines[index] = `${name}=${value}`
}

let problems = 0

// 1. JWT secret
if (!valueOf('JWT_SECRET')) {
  setValue('JWT_SECRET', crypto.randomBytes(48).toString('hex'))
  console.log('JWT_SECRET: generated a new random secret')
} else {
  console.log('JWT_SECRET: already set')
}
if (!valueOf('JWT_EXPIRES_IN')) setValue('JWT_EXPIRES_IN', '7d')
if (!valueOf('PORT')) setValue('PORT', '5000')
if (!valueOf('CLIENT_URL')) setValue('CLIENT_URL', 'http://localhost:5173')
if (!valueOf('NODE_ENV')) setValue('NODE_ENV', 'development')

// 2. MongoDB connection string — asked for in the terminal if it is missing
let uri = valueOf('MONGODB_URI').replace(/^["']|["']$/g, '')
let password = ''

// Optional: replace the database user inside an existing connection string.
if (process.argv.includes('--change-db-user')) {
  const match = uri.match(/^(mongodb(?:\+srv)?:\/\/)([^@/]+)@(.+)$/)
  if (!match) {
    console.log('MONGODB_URI is missing or has no user in it. Run "npm run setup" first.')
    process.exit(1)
  }
  const username = (await ask('New database username (press Enter for voyara_app): ')) || 'voyara_app'
  const newPassword = await ask(`Paste the password of ${username} and press Enter: `)
  if (!newPassword) {
    console.log('No password entered; nothing was changed.')
    process.exit(1)
  }
  uri = `${match[1]}${encodeURIComponent(username)}:${encodeURIComponent(newPassword)}@${match[3]}`
  setValue('MONGODB_URI', uri)
  console.log(`MONGODB_URI: now uses the database user "${username}" (password hidden)`)
}
if (!uri) {
  console.log('\nMONGODB_URI is empty, so two questions:')
  password = await ask('1) Paste the password of your Atlas database user and press Enter: ')
  console.log('2) In MongoDB Atlas open Connect → Drivers and click the copy icon next to the connection string.')
  uri = (await ask('   Paste the connection string here and press Enter: ')).replace(/^["']|["']$/g, '')
}
if (/<db_password>|<password>/.test(uri)) {
  if (!password) password = await ask('Paste the password of your Atlas database user and press Enter: ')
  if (password) uri = uri.replace(/<db_password>|<password>/, encodeURIComponent(password))
}
if (uri) setValue('MONGODB_URI', uri)
if (!uri) {
  problems++
  console.log('MONGODB_URI: MISSING. Paste your Atlas connection string after MONGODB_URI= in server/.env')
} else if (/<db_password>|<password>/.test(uri)) {
  problems++
  console.log('MONGODB_URI: still contains <db_password>. Replace it with your database user password.')
} else if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
  problems++
  console.log('MONGODB_URI: does not look like a MongoDB connection string (it should start with mongodb+srv://).')
} else {
  // Add the database name if the string has none: ...mongodb.net/?x=y  →  ...mongodb.net/voyara?x=y
  const match = uri.match(/^(mongodb(?:\+srv)?:\/\/[^/?]+)(\/[^?]*)?(\?.*)?$/)
  if (match) {
    const [, base, path = '', query = ''] = match
    if (path === '' || path === '/') {
      uri = `${base}/voyara${query}`
      setValue('MONGODB_URI', uri)
      console.log('MONGODB_URI: set; added the database name "voyara"')
    } else {
      console.log(`MONGODB_URI: set (database "${decodeURIComponent(path.slice(1))}")`)
    }
  } else {
    console.log('MONGODB_URI: set')
  }
}

writeFileSync(envPath, lines.join('\n'))
if (problems) {
  console.log('\nFix the line(s) above in server/.env, save, and run this again.')
  process.exit(1)
}
console.log('server/.env is ready.')
