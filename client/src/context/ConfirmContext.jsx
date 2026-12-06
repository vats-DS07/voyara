import { createContext, useCallback, useContext, useRef, useState } from 'react'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'

// Promise-based confirmation dialog for destructive or important actions:
//   const confirm = useConfirm()
//   if (await confirm({ title: 'Delete trip?', body: '…', confirmLabel: 'Delete trip', tone: 'danger' })) …

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [opts, setOpts] = useState(null)
  const resolver = useRef(null)

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        resolver.current = resolve
        setOpts(options)
      }),
    [],
  )

  const close = useCallback((answer) => {
    resolver.current?.(answer)
    resolver.current = null
    setOpts(null)
  }, [])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(opts)}
        onClose={() => close(false)}
        title={opts?.title}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => close(false)}>
              {opts?.cancelLabel || 'Keep it'}
            </Button>
            <Button variant={opts?.tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)}>
              {opts?.confirmLabel || 'Confirm'}
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-7 text-graphite">{opts?.body}</p>
      </Modal>
    </ConfirmContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useConfirm = () => useContext(ConfirmContext)
