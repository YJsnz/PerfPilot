import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger'
export type ButtonSize = 'compact' | 'regular'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  leadingIcon?: ReactNode
  loading?: boolean
}

export default function Button({
  variant = 'secondary',
  size = 'regular',
  leadingIcon,
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const classes = ['pp-button', `pp-button--${variant}`, `pp-button--${size}`, className]
    .filter(Boolean)
    .join(' ')

  return <button {...props} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined}>
    {(loading || leadingIcon) && <span className="pp-button-icon" aria-hidden="true">{loading ? <LoaderCircle className="pp-button-spinner" size={14}/> : leadingIcon}</span>}
    <span className="pp-button-content">{children}</span>
  </button>
}

export function IconButton({
  label,
  icon,
  variant = 'quiet',
  size = 'compact',
  className = '',
  title,
  ...props
}: Omit<ButtonProps, 'children' | 'leadingIcon'> & { label: string; icon: ReactNode }) {
  return <Button
    {...props}
    variant={variant}
    size={size}
    aria-label={label}
    title={title || label}
    className={`pp-button--icon ${className}`.trim()}
  >{icon}</Button>
}
