import { Link } from 'react-router-dom'
import { Receipt, Download } from 'lucide-react'
import { PageTitle, ResourceView, Empty, DataTable, StatusBadge } from '../../components/dashboard/kit'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { listPaymentHistory } from '../../services/bookingService'
import { downloadReceiptPdf } from '../../lib/pdf'
import { formatDate, formatPrice } from '../../lib/format'

export default function Payments() {
  const res = useResource(() => listPaymentHistory(), [])
  return (
    <>
      <PageTitle title="Payment history" body="Every payment in Voyara is a demo payment. No real money moves and no card details are stored." />
      <ResourceView resource={res} isEmpty={(d) => !d.length} empty={<Empty icon={Receipt} title="No payments yet" body="Completed demo payments appear here with a downloadable receipt." />}>
        {(rows) => {
          const paid = rows.reduce((s, b) => s + b.totalAmount, 0)
          const refunded = rows.reduce((s, b) => s + (b.payment.refundAmount || 0), 0)
          return (
            <>
              <p className="mb-4 text-sm text-graphite">
                {rows.length} payments · {formatPrice(paid)} paid · {formatPrice(refunded)} refunded (all demo amounts)
              </p>
              <DataTable
                caption="Payment history"
                rows={rows}
                columns={[
                  { key: 'date', label: 'Paid on', render: (b) => formatDate(b.payment.paidAt) },
                  {
                    key: 'pkg',
                    label: 'Booking',
                    render: (b) => (
                      <Link to={`/traveller/bookings/${b._id}`} className="font-medium hover:text-gold-700">
                        {b.packageInfo.title}
                        <span className="block text-xs font-normal text-mist">{b.reference}</span>
                      </Link>
                    ),
                  },
                  { key: 'tx', label: 'Demo transaction', render: (b) => <span className="text-xs text-graphite">{b.payment.transactionId}</span> },
                  { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.payment.status} /> },
                  { key: 'amount', label: 'Amount', align: 'right', render: (b) => formatPrice(b.totalAmount) },
                  {
                    key: 'receipt',
                    label: 'Receipt',
                    align: 'right',
                    render: (b) => (
                      <Button size="sm" variant="ghost" onClick={() => downloadReceiptPdf(b)} aria-label={`Download receipt for ${b.reference}`}>
                        <Download className="size-4" /> PDF
                      </Button>
                    ),
                  },
                ]}
              />
            </>
          )
        }}
      </ResourceView>
    </>
  )
}
