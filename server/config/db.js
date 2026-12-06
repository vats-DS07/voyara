import dns from 'dns'
import mongoose from 'mongoose'

/**
 * Connect Mongoose to MongoDB Atlas.
 * Atlas "mongodb+srv://" addresses need a DNS SRV lookup. Some home/college routers refuse those lookups
 * (error "querySrv ECONNREFUSED"); in that case we retry once using public DNS servers.
 */
export async function connectToMongo(uri = process.env.MONGODB_URI) {
  try {
    return await mongoose.connect(uri)
  } catch (err) {
    if (!/querySrv|ENOTFOUND|ETIMEOUT/.test(err.message)) throw err
    console.warn('Could not look up the Atlas address with this network\'s DNS. Retrying with public DNS (1.1.1.1, 8.8.8.8)...')
    dns.setServers(['1.1.1.1', '8.8.8.8'])
    return mongoose.connect(uri)
  }
}

// Used by server.js: the API only starts listening after this succeeds.
export default async function connectDB() {
  try {
    const conn = await connectToMongo()
    console.log(`MongoDB connected: ${conn.connection.host} / ${conn.connection.name}`)
  } catch (err) {
    console.error('MongoDB connection failed:', err.message)
    console.error('Check MONGODB_URI in server/.env, your database user password and Atlas Network Access (your IP address).')
    process.exit(1)
  }
}
