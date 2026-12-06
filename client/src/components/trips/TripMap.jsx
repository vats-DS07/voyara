import { useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin } from 'lucide-react'

// Interactive itinerary map (OpenStreetMap tiles via Leaflet).
// Items appear when they have latitude and longitude.

const pin = (label) =>
  L.divIcon({
    className: '',
    html: `<span style="display:grid;place-items:center;width:30px;height:30px;border-radius:999px;background:#0f1a2c;color:#f8f6f1;border:2px solid #c2a36b;font:600 12px Manrope Variable,system-ui;box-shadow:0 4px 10px rgba(10,19,34,.35)">${label}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  })

export default function TripMap({ trip }) {
  const points = useMemo(
    () =>
      trip.items
        .filter((i) => i.location && Number.isFinite(i.location.lat) && Number.isFinite(i.location.lng))
        .sort((a, b) => a.day - b.day || a.order - b.order),
    [trip.items],
  )
  const center = points[0] ? [points[0].location.lat, points[0].location.lng] : [trip.destinationInfo?.coordinates?.lat ?? 20, trip.destinationInfo?.coordinates?.lng ?? 78]
  const bounds = points.length > 1 ? L.latLngBounds(points.map((p) => [p.location.lat, p.location.lng])).pad(0.2) : null

  return (
    <div>
      <div className="relative isolate z-0 h-[460px] overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-ivory-100">
        <MapContainer center={center} zoom={points.length ? 12 : 9} bounds={bounds || undefined} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {points.length > 1 && <Polyline positions={points.map((p) => [p.location.lat, p.location.lng])} pathOptions={{ color: '#3f7a78', weight: 2, dashArray: '6 6' }} />}
          {points.map((p) => (
            <Marker key={p._id} position={[p.location.lat, p.location.lng]} icon={pin(`D${p.day}`)}>
              <Popup>
                <strong>
                  Day {p.day}: {p.title}
                </strong>
                <br />
                {p.location.name}
                {p.startTime ? ` · ${p.startTime}` : ''}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      <p className="mt-3 flex items-start gap-2 text-sm text-graphite">
        <MapPin className="mt-0.5 size-4 shrink-0 text-teal-500" aria-hidden />
        {points.length
          ? `${points.length} of ${trip.items.length} itinerary items are on the map, joined in visiting order. Add latitude and longitude to an item to place it.`
          : 'No items have a map position yet. Edit an itinerary item and add its latitude and longitude to place it here.'}
      </p>
    </div>
  )
}
