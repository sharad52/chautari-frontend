import type { ComponentProps } from 'react';
import { buttonStyles, type ButtonSize, type ButtonVariant } from './buttonStyles';

export type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

/** An action. For navigation use ButtonLink instead. */
export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className,
  ...rest
}: ButtonProps) {
  return <button type={type} className={buttonStyles(variant, size, className)} {...rest} />;
}
