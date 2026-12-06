import mongoose from 'mongoose'
import { EXPENSE_CATEGORIES } from '../utils/constants.js'

const expenseSchema = new mongoose.Schema(
  {
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true },
    traveller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    category: { type: String, required: true, enum: EXPENSE_CATEGORIES },
    amount: { type: Number, required: true, min: 1 }, // whole rupees
    date: { type: String, required: true, match: [/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.'] },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

expenseSchema.index({ trip: 1, date: 1 })

export default mongoose.model('Expense', expenseSchema)
