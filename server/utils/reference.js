import crypto from 'crypto'

// Booking references look like VYR-27K4-9QXT.
// The alphabet leaves out look-alike characters (0/O, 1/I) so people can read them out.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

const block = () => Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('')

/** Generate a reference that is not used yet by any booking. */
export default async function generateReference(BookingModel) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const reference = `VYR-${block()}-${block()}`
    const taken = await BookingModel.exists({ reference })
    if (!taken) return reference
  }
  throw new Error('Could not generate a unique booking reference.')
}
