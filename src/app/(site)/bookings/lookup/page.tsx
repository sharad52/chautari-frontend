import { permanentRedirect } from 'next/navigation';

/** The old browser-only booking lookup. Bookings now live in the visitor's account. */
export default function OldLookupPage(): never {
  permanentRedirect('/account/bookings');
}
