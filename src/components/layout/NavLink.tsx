'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentProps } from 'react';

export type NavLinkProps = Omit<ComponentProps<typeof Link>, 'href'> & { href: string };

/** A link that marks itself with aria-current when its section is open. */
export function NavLink({ href, ...rest }: NavLinkProps) {
  const pathname = usePathname();
  const current = pathname === href || pathname.startsWith(`${href}/`);
  return <Link href={href} aria-current={current ? 'page' : undefined} {...rest} />;
}
