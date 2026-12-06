import { Router } from 'express'
import {
  listTrips,
  getTrip,
  createTrip,
  updateTrip,
  deleteTrip,
  createTripFromBooking,
  listItems,
  addItem,
  updateItem,
  deleteItem,
  reorderItems,
  listExpenses,
  addExpense,
  updateExpense,
  deleteExpense,
} from '../controllers/tripController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

const router = Router()

router.use(protect, authorize('traveller')) // the planner is for travellers only

router.route('/').get(listTrips).post(createTrip)
router.post('/from-booking/:bookingId', createTripFromBooking)
router.route('/:id').get(getTrip).patch(updateTrip).delete(deleteTrip)

// Itinerary — "reorder" is registered before "/:itemId" so it is not read as an id.
router.route('/:tripId/items').get(listItems).post(addItem)
router.put('/:tripId/items/reorder', reorderItems)
router.route('/:tripId/items/:itemId').patch(updateItem).delete(deleteItem)

// Expenses
router.route('/:tripId/expenses').get(listExpenses).post(addExpense)
router.route('/:tripId/expenses/:expenseId').patch(updateExpense).delete(deleteExpense)

export default router
