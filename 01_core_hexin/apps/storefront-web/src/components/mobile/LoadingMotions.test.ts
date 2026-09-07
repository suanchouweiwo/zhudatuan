import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BreathingDots, ConnectionWave, HomeAuthSkeleton } from './LoadingMotions';

describe('storefront loading motions', () => {
  it('preserves the four-color breathing dots as a reusable visual asset', () => {
    const html = renderToStaticMarkup(React.createElement(BreathingDots));

    expect(html).toContain('data-loading-motion="breathing-dots"');
    expect(html.match(/sw-loading-dot/g)).toHaveLength(4);
    expect(html).toContain('#2563EB');
    expect(html).toContain('#06B6D4');
    expect(html).toContain('#F59E0B');
    expect(html).toContain('#10B981');
  });

  it('renders the monochrome bidirectional wave for general buffering', () => {
    const html = renderToStaticMarkup(React.createElement(ConnectionWave));

    expect(html).toContain('data-loading-motion="connection-wave"');
    expect(html.match(/sw-loading-wave-bar/g)).toHaveLength(7);
    expect(html.match(/sw-loading-wave-wing /g)).toHaveLength(2);
    expect(html).toContain('bg-[var(--sw-brand)]');
    expect(html).not.toContain('#06B6D4');
  });

  it('uses a structural skeleton instead of an abstract loader on the home page', () => {
    const html = renderToStaticMarkup(React.createElement(HomeAuthSkeleton));

    expect(html).toContain('data-loading-motion="home-auth-skeleton"');
    expect(html.match(/sw-home-auth-skeleton-piece/g)).toHaveLength(4);
    expect(html).not.toContain('connection-wave');
    expect(html).not.toContain('breathing-dots');
  });
});
