import { useRef, type RefObject } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { TriangleAlert } from 'lucide-react'

type Props = {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
  fallbackFocusSelector?: string
}

export default function DestructiveConfirmationDialog({
  open, title, description, confirmLabel, onCancel, onConfirm,
  returnFocusRef, fallbackFocusSelector,
}: Props) {
  const internalReturnFocusRef = useRef<HTMLElement | null>(null)

  return <Dialog.Root open={open} onOpenChange={nextOpen => { if (!nextOpen) onCancel() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="confirmation-dialog-overlay"/>
      <Dialog.Content className="confirmation-dialog" onOpenAutoFocus={() => {
        if (!returnFocusRef) internalReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      }} onCloseAutoFocus={event => {
        event.preventDefault()
        requestAnimationFrame(() => {
          const original = returnFocusRef?.current || internalReturnFocusRef.current
          if (original?.isConnected) original.focus()
          else if (fallbackFocusSelector) document.querySelector<HTMLElement>(fallbackFocusSelector)?.focus()
        })
      }}>
        <div className="confirmation-dialog-icon"><TriangleAlert size={20}/></div>
        <Dialog.Title className="confirmation-dialog-title">{title}</Dialog.Title>
        <Dialog.Description className="confirmation-dialog-description">{description}</Dialog.Description>
        <div className="confirmation-dialog-actions">
          <Dialog.Close asChild><button className="quiet-button">取消</button></Dialog.Close>
          <button className="confirmation-dialog-danger" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
