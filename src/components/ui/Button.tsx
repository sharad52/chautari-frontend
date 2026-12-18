import {
  Button as AstryxButton,
  type ButtonProps as AstryxButtonProps,
} from '@astryxdesign/core/Button';

export type ButtonProps = Omit<AstryxButtonProps, 'href' | 'as'>;

/** An action. For navigation use ButtonLink instead. Colors and shape come from src/themes. */
export function Button({ variant = 'primary', ...rest }: ButtonProps) {
  return <AstryxButton variant={variant} {...rest} />;
}
