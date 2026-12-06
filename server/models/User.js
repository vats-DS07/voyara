import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { ROLES, CATEGORIES } from '../utils/constants.js'

// People a traveller often books with (offered at checkout).
const savedTravellerSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  age: { type: Number, required: true, min: 0, max: 120 },
})

// Extra details only travel partners have.
const partnerProfileSchema = new mongoose.Schema(
  {
    businessName: { type: String, trim: true, maxlength: 100 },
    city: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '', maxlength: 1000 },
    website: { type: String, trim: true, default: '' },
    since: { type: Number },
    verified: { type: Boolean, default: false },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Enter your name.'], trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Enter your email.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address.'],
    },
    // Always a bcrypt hash. select:false keeps it out of every query unless asked for.
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'traveller' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    phone: { type: String, trim: true, default: '' },
    avatarUrl: { type: String, trim: true, default: '' },
    interests: [{ type: String, enum: CATEGORIES }],
    savedTravellers: [savedTravellerSchema],
    partnerProfile: { type: partnerProfileSchema, default: undefined },
    // Only a SHA-256 hash of the reset token is stored, never the token itself.
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    lastLoginAt: { type: Date },
    // Set whenever the password changes. Tokens issued before this moment are rejected (see protect).
    passwordChangedAt: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (doc, ret) => {
        delete ret.password
        delete ret.passwordResetToken
        delete ret.passwordResetExpires
        delete ret.passwordChangedAt
        return ret
      },
    },
  },
)

userSchema.index({ role: 1, status: 1 })

// Hash the password whenever it is set or changed (register, change, reset).
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 12)
  // On a change (not on registration) remember when it happened, so older login tokens stop working.
  // One second earlier, because a JWT's "issued at" time is rounded down to whole seconds.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000)
})

/** True when the password was changed after the given JWT "issued at" time (seconds). */
userSchema.methods.changedPasswordAfter = function (issuedAtSeconds) {
  if (!this.passwordChangedAt) return false
  return issuedAtSeconds * 1000 < this.passwordChangedAt.getTime()
}

// Compare a plain password with the stored hash. Needs the password field selected.
userSchema.methods.matchPassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password)
}

/** Display name for partners: business name if set. */
userSchema.methods.partnerSummary = function () {
  return {
    _id: this._id,
    name: this.partnerProfile?.businessName || this.name,
    city: this.partnerProfile?.city || '',
    since: this.partnerProfile?.since,
    verified: Boolean(this.partnerProfile?.verified),
  }
}

export default mongoose.model('User', userSchema)
