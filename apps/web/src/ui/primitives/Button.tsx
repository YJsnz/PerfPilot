import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger'
export type ButtonSize = 'compact' | 'regular'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  leadingIcon?: ReactNode
}

export default function Button({
  variant = 'secondary',
  size = 'regular',
  leadingIcon,
  className = '',
  type = 'button',
  children,
  ...props
}: Props) {
  const classes = ['pp-button', `pp-button--${variant}`, `pp-button--${size}`, className]
    .filter(Boolean)
    .join(' ')

  return <button {...props} type={type} className={classes}>
    {leadingIcon && <span className="pp-button-icon" aria-hidden="true">{leadingIcon}</span>}
    <span className="pp-button-content">{children}</span>
  </button>
}
