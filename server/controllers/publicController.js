// Endpoints anyone can call without signing in.
import Message from '../models/Message.js'
import Settings from '../models/Settings.js'
import Subscriber from '../models/Subscriber.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { text, lengthOf, isEmail } from '../utils/validators.js'

// POST /api/contact  { name, email, topic, message }
export async function submitContactMessage(req, res) {
  const { name, email, topic, message } = req.body
  const errors = {}
  if (lengthOf(name) < 2) errors.name = 'Enter your name.'
  if (!isEmail(email)) errors.email = 'Enter a valid email address.'
  if (lengthOf(message) < 20) errors.message = 'Write at least 20 characters.'
  else if (lengthOf(message) > 2000) errors.message = 'Keep the message under 2000 characters.'
  throwIfErrors(errors)

  await Message.create({ name: text(name), email: text(email), topic: text(topic) || 'general', message: text(message) })
  res.status(201).json({ message: 'Message sent.' })
}

// GET /api/settings/public — only what the public site needs (maintenance banner, partner sign-ups)
export async function getPublicSettings(req, res) {
  const settings = await Settings.getSingleton()
  res.json({ data: { maintenanceMode: settings.maintenanceMode, allowPartnerSignups: settings.allowPartnerSignups } })
}

// POST /api/newsletter  { email } — subscribing twice is not an error
export async function subscribeNewsletter(req, res) {
  if (!isEmail(req.body.email)) throw httpError(400, 'Enter a valid email address.', { email: 'Enter a valid email address.' })
  const email = text(req.body.email).toLowerCase()
  await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true })
  res.status(201).json({ message: 'Subscribed.' })
}
