import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import Logo from '../ui/Logo'
import { photo } from '../../lib/format'

/** Split-screen frame for sign in, registration and password reset. */
export default function AuthLayout({ title, body, image = '1501785888041-af3ef285b470', caption, children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="relative hidden overflow-hidden bg-navy-950 lg:block">
        <img src={photo(image, 1600)} alt="" className="img-cover opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/20 to-navy-950/40" />
        <div className="absolute top-8 left-10">
          <Logo tone="light" />
        </div>
        <div className="absolute right-10 bottom-10 left-10 text-ivory-50">
          <p className="max-w-md font-display text-3xl leading-tight font-semibold">Plan beautifully. Travel freely.</p>
          {caption && <p className="mt-3 text-sm text-ivory-200">{caption}</p>}
        </div>
      </div>

      <div className="flex flex-col bg-ivory-50">
        <div className="flex items-center justify-between px-6 pt-6 sm:px-10">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link to="/" className="ml-auto inline-flex items-center gap-1 text-sm text-graphite hover:text-navy-900">
            <ChevronLeft className="size-4" /> Back to Voyara
          </Link>
        </div>
        <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
          <div className="w-full max-w-[420px]">
            <h1 className="text-[2.1rem] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
            {body && <p className="text-body mt-2">{body}</p>}
            <div className="mt-8">{children}</div>
          </div>
        </main>
      </div>
    </div>
  )
}
