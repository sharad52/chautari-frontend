import {
  Button as AstryxButton,
  type ButtonProps as AstryxButtonProps,
} from '@astryxdesign/core/Button';

export type ButtonLinkProps = Omit<AstryxButtonProps, 'href' | 'type'> & { href: string };

/** Navigation that looks like a button. Renders a real link (Next's Link, set in Providers). */
export function ButtonLink({ variant = 'primary', ...rest }: ButtonLinkProps) {
  return <AstryxButton variant={variant} {...rest} />;
}
