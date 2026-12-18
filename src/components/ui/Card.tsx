import { Card as AstryxCard, type CardProps as AstryxCardProps } from '@astryxdesign/core/Card';

export type CardProps = AstryxCardProps;

/** A paper surface resting on the page with a soft shadow. */
export function Card({ elevation = 'low', padding = 6, ...rest }: CardProps) {
  return <AstryxCard elevation={elevation} padding={padding} {...rest} />;
}
