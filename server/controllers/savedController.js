// Saved destinations and packages (the heart button).
import mongoose from 'mongoose'
import SavedItem from '../models/SavedItem.js'
import Destination from '../models/Destination.js'
import Package from '../models/Package.js'
import httpError from '../utils/httpError.js'
import { destinationStats, presentDestination, PACKAGE_POPULATE, presentPackage } from '../utils/presenters.js'

const TYPES = ['destination', 'package']

/** Check that itemType is valid and the item exists. */
async function checkItem(itemType, itemId) {
  if (!TYPES.includes(itemType)) throw httpError(400, 'Choose a destination or a package.')
  // Only a real id may reach a query: a JSON object such as {"$ne": null} would otherwise act as a filter.
  if (!mongoose.isValidObjectId(itemId)) throw httpError(404, 'That item no longer exists.')
  const Model = itemType === 'destination' ? Destination : Package
  if (!(await Model.exists({ _id: itemId }))) throw httpError(404, 'That item no longer exists.')
}

// GET /api/saved — { destinations, packages, ids: ['destination:<id>', 'package:<id>'] }
export async function listSaved(req, res) {
  const saved = await SavedItem.find({ user: req.user._id }).sort({ createdAt: -1 })
  const idsOf = (type) => saved.filter((s) => s.itemType === type).map((s) => s.item)

  const destinationDocs = await Destination.find({ _id: { $in: idsOf('destination') }, isActive: true })
  const stats = await destinationStats(destinationDocs.map((d) => d._id))
  const packageDocs = await Package.find({ _id: { $in: idsOf('package') }, status: 'published' }).populate(PACKAGE_POPULATE)

  res.json({
    data: {
      destinations: destinationDocs.map((d) => presentDestination(d, stats)),
      packages: packageDocs.map(presentPackage),
      ids: saved.map((s) => `${s.itemType}:${s.item}`),
    },
  })
}

// POST /api/saved/toggle  { itemType, itemId } → { saved: true | false }
export async function toggleSaved(req, res) {
  const { itemType, itemId } = req.body
  await checkItem(itemType, itemId)
  const removed = await SavedItem.findOneAndDelete({ user: req.user._id, itemType, item: itemId })
  if (removed) return res.json({ saved: false })
  await SavedItem.create({ user: req.user._id, itemType, item: itemId })
  res.json({ saved: true })
}

// POST /api/saved  { itemType, itemId } — idempotent: saving twice is not an error
export async function saveItem(req, res) {
  const { itemType, itemId } = req.body
  await checkItem(itemType, itemId)
  await SavedItem.updateOne({ user: req.user._id, itemType, item: itemId }, { $setOnInsert: { user: req.user._id, itemType, item: itemId } }, { upsert: true })
  res.status(201).json({ saved: true })
}

// DELETE /api/saved/:itemType/:itemId
export async function removeSaved(req, res) {
  await SavedItem.deleteOne({ user: req.user._id, itemType: req.params.itemType, item: req.params.itemId })
  res.json({ saved: false })
}
