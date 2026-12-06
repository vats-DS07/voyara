import { useState } from 'react'
import { Heart } from 'lucide-react'
import { PageTitle, Tabs, LoadingState, Empty } from '../../components/dashboard/kit'
import DestinationCard from '../../components/cards/DestinationCard'
import PackageCard from '../../components/cards/PackageCard'
import Button from '../../components/ui/Button'
import { useSaved } from '../../context/SavedContext'

export default function Saved() {
  const { saved } = useSaved()
  const [tab, setTab] = useState('destination')
  if (!saved) return <LoadingState />
  const list = tab === 'destination' ? saved.destinations : saved.packages

  return (
    <>
      <PageTitle title="Saved" body="Places and packages you have hearted. Tap the heart again to remove one." />
      <Tabs
        label="Saved items"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'destination', label: 'Destinations', count: saved.destinations.length },
          { value: 'package', label: 'Packages', count: saved.packages.length },
        ]}
      />
      <div className="mt-6">
        {list.length ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {tab === 'destination' ? list.map((d) => <DestinationCard key={d._id} destination={d} />) : list.map((p) => <PackageCard key={p._id} pkg={p} />)}
          </div>
        ) : (
          <Empty
            icon={Heart}
            title={tab === 'destination' ? 'No saved destinations' : 'No saved packages'}
            body="Use the heart on any destination or package to keep it here."
            action={<Button to={tab === 'destination' ? '/destinations' : '/packages'}>{tab === 'destination' ? 'Explore destinations' : 'Browse packages'}</Button>}
          />
        )}
      </div>
    </>
  )
}
