'use client';

import { Component, type ReactNode } from 'react';

export type MapErrorBoundaryProps = { fallback: ReactNode; children: ReactNode };

/** Keeps a map that fails to load or draw from taking the rest of the page with it. */
export class MapErrorBoundary extends Component<MapErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
