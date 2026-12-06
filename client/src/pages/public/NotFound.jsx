import { Compass } from 'lucide-react'
import Button from '../../components/ui/Button'
import { photo } from '../../lib/format'

export default function NotFound() {
  return (
    <section className="relative isolate flex min-h-[88svh] items-center overflow-hidden bg-navy-950 pt-[72px] text-ivory-50">
      <img src={photo('1519681393784-d120267933ba', 1800)} alt="" className="absolute inset-0 -z-10 img-cover opacity-45" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/80 to-navy-950/30" />
      <div className="container-page py-20">
        <p className="font-display text-sm font-semibold text-gold-300">Error 404</p>
        <h1 className="mt-3 max-w-xl text-[clamp(2.5rem,6vw,4.5rem)] leading-[1] font-semibold tracking-[-0.04em]">This page is off the map</h1>
        <p className="mt-5 max-w-md text-[17px] leading-7 text-ivory-200">
          The link may be broken or the page may have moved. Head back home or pick up where most journeys start.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Button to="/" variant="gold" size="lg">
            Back to home
          </Button>
          <Button to="/destinations" variant="outline-light" size="lg">
            <Compass className="size-4" /> Explore destinations
          </Button>
        </div>
      </div>
    </section>
  )
}
