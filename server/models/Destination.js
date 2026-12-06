import mongoose from 'mongoose'
import { CATEGORIES, CONTINENTS } from '../utils/constants.js'

const destinationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    country: { type: String, required: true, trim: true },
    continent: { type: String, required: true, enum: CONTINENTS },
    categories: { type: [{ type: String, enum: CATEGORIES }], validate: [(v) => v.length > 0, 'Choose at least one category.'] },
    tagline: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 50, maxlength: 2000 },
    highlights: [{ type: String, trim: true }],
    bestSeason: { type: String, required: true, trim: true },
    bestMonths: [{ type: Number, min: 1, max: 12 }],
    idealDuration: { type: String, trim: true, default: '' },
    startingPrice: { type: Number, min: 0, default: null }, // used when no package is published yet
    images: { type: [String], validate: [(v) => v.length > 0, 'Choose at least one photo.'] },
    coordinates: {
      lat: { type: Number, required: true, min: -90, max: 90 },
      lng: { type: Number, required: true, min: -180, max: 180 },
    },
    language: { type: String, trim: true, default: '' },
    currency: { type: String, trim: true, default: '' },
    featured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true }, // inactive destinations are hidden from the public
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

destinationSchema.index({ categories: 1 })
destinationSchema.index({ continent: 1 })
destinationSchema.index({ featured: 1 })

export default mongoose.model('Destination', destinationSchema)
