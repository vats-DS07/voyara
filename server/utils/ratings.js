import mongoose from 'mongoose'
import Review from '../models/Review.js'
import Package from '../models/Package.js'

/**
 * Recalculate a package's average rating and review count from its APPROVED reviews.
 * Called after a review is approved or hidden.
 */
export async function updatePackageRating(packageId) {
  const [result] = await Review.aggregate([
    { $match: { package: new mongoose.Types.ObjectId(String(packageId)), status: 'approved' } },
    { $group: { _id: '$package', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])
  await Package.updateOne(
    { _id: packageId },
    { rating: result ? Math.round(result.average * 10) / 10 : null, reviewCount: result ? result.count : 0 },
  )
}

/** Refund % for cancelling `daysBefore` days ahead, using the package's tiers. */
export function refundPercent(tiers = [], daysBefore) {
  const sorted = [...tiers].sort((a, b) => b.daysBefore - a.daysBefore)
  for (const tier of sorted) if (daysBefore >= tier.daysBefore) return tier.refundPercent
  return 0
}
