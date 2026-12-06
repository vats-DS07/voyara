import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

/** Header band used at the top of inner public pages. */
export default function PageHeader({ title, body, crumbs = [], children }) {
  return (
    <header className="border-b border-ivory-200 bg-ivory-100 pt-[72px]">
      <div className="container-page py-12 md:py-16">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex flex-wrap items-center gap-1 text-sm text-mist">
              <li>
                <Link to="/" className="hover:text-navy-900">
                  Home
                </Link>
              </li>
              {crumbs.map((c) => (
                <li key={c.label} className="flex items-center gap-1">
                  <ChevronRight className="size-3.5" aria-hidden />
                  {c.to ? (
                    <Link to={c.to} className="hover:text-navy-900">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="text-graphite">
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="max-w-3xl text-[clamp(2.2rem,5vw,3.75rem)] leading-[1.02] font-semibold tracking-[-0.035em]">{title}</h1>
        {body && <p className="mt-4 max-w-2xl text-[17px] leading-7 text-graphite">{body}</p>}
        {children}
      </div>
    </header>
  )
}
