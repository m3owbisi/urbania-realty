import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen, fireEvent } from '@testing-library/react';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import FloorPlanScene from '@/components/FloorPlanScene';

describe('floor plans', () => {
  it('opens on Typical / Type 1 with 4 unit hotspots', () => {
    render(<FloorPlanScene />);
    expect(screen.getByRole('button', { name: 'Type 1' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Typical' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('button', { name: /^Unit 0\d/ })).toHaveLength(4);
  });
  it('type toggle swaps units; other tabs have no type toggle or hotspots', () => {
    render(<FloorPlanScene />);
    fireEvent.click(screen.getByRole('button', { name: 'Type 2' }));
    expect(screen.getByRole('button', { name: /Unit 01 · 1806/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Podium' }));
    expect(screen.queryByRole('button', { name: 'Type 1' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^Unit/ })).toHaveLength(0);
  });
  it('hotspot opens the unit plan; Escape returns to the typical plan', () => {
    render(<FloorPlanScene />);
    fireEvent.click(screen.getByRole('button', { name: /Unit 02 · 1862/ }));
    expect(screen.getByAltText(/Unit 02 · 1862 sq.ft. floor plan/)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getAllByRole('button', { name: /^Unit 0\d/ })).toHaveLength(4);
  });
  it('unit plan has a Back button that returns to the Type it was opened from', () => {
    render(<FloorPlanScene />);
    fireEvent.click(screen.getByRole('button', { name: 'Type 2' }));
    fireEvent.click(screen.getByRole('button', { name: /Unit 01 · 1806/ }));
    expect(screen.queryByRole('button', { name: 'Type 2' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Typical Type 2' }));
    expect(screen.getByRole('button', { name: 'Type 2' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('button', { name: /^Unit 0\d/ })).toHaveLength(4);
  });
  it('zooming stays inside the plan box: no Minimize, no overlay until Expand is pressed', () => {
    const { container } = render(<FloorPlanScene />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Zoom in' })[0]);
    expect(screen.queryByRole('button', { name: 'Minimize' })).toBeNull();
    expect(container.querySelector('.zoom.big')).toBeNull();
  });
  it('Expand shows the overlay with Minimize; Minimize returns without touching browser fullscreen', () => {
    const exit = vi.fn(), req = vi.fn();
    document.exitFullscreen = exit;
    document.documentElement.requestFullscreen = req;
    const { container } = render(<FloorPlanScene />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Expand floor plan' })[0]);
    expect(container.querySelector('.zoom.big')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Minimize' }));
    expect(container.querySelector('.zoom.big')).toBeNull();
    expect(exit).not.toHaveBeenCalled();
    expect(req).not.toHaveBeenCalled();
  });
  it('Escape minimizes the expanded plan only, not the unit view underneath', () => {
    const { container } = render(<FloorPlanScene />);
    fireEvent.click(screen.getByRole('button', { name: /Unit 02 · 1862/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Expand floor plan' })[0]);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('.zoom.big')).toBeNull();
    expect(screen.getByAltText(/Unit 02 · 1862 sq.ft. floor plan/)).toBeTruthy();
  });
  it('controls are one column: out, in, expand only; Back is never inside it, only beside it in a unit plan', () => {
    const { container } = render(<FloorPlanScene />);
    const names = () => [...container.querySelectorAll('.fp-stage .zoom-ctl button')].map((b) => b.getAttribute('aria-label'));
    const back = () => container.querySelectorAll('.fp-stage .zoom > .zoom-back');
    expect(names()).toEqual(['Zoom out', 'Zoom in', 'Expand floor plan']);
    expect(back()).toHaveLength(0);
    expect(container.querySelector('.fp-card.foot')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Unit 02 · 1862/ }));
    expect(names()).toEqual(['Zoom out', 'Zoom in', 'Expand floor plan']);
    expect(back()).toHaveLength(1);
    expect(back()[0].textContent).toBe('Back');
    fireEvent.click(screen.getAllByRole('button', { name: 'Expand floor plan' })[0]);
    expect(names()).toEqual(['Zoom out', 'Zoom in', 'Minimize']);
    expect(container.querySelectorAll('.zoom.big > .zoom-back')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^Back to/ })).toHaveLength(1);
  });
  it('Back from an expanded unit plan returns to the same Type; Type 1 works too', () => {
    const { container } = render(<FloorPlanScene />);
    fireEvent.click(screen.getByRole('button', { name: /Unit 02 · 1862/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to Typical Type 1' }));
    expect(screen.getByRole('button', { name: 'Type 1' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Type 2' }));
    fireEvent.click(screen.getByRole('button', { name: /Unit 01 · 1806/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Expand floor plan' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Typical Type 2' }));
    expect(container.querySelector('.zoom-back')).toBeNull();
    expect(screen.getByRole('button', { name: 'Type 2' }).getAttribute('aria-pressed')).toBe('true');
  });
  it('other tabs show neither a Type selector nor a Back control', () => {
    const { container } = render(<FloorPlanScene />);
    fireEvent.click(screen.getByRole('button', { name: 'Podium' }));
    expect(container.querySelector('.seg')).toBeNull();
    expect(container.querySelector('.zoom-back')).toBeNull();
  });
  it('hotspots ripple only on hover / focus, never idle, and not with reduced motion', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    const rules = css.split('\n').filter((l) => l.includes('.hotspot-dot::after'));
    const idle = rules.find((l) => l.startsWith('.hotspot-dot::after'))!;
    expect(idle).not.toContain('animation');
    const on = rules.find((l) => l.includes('animation: hs-pulse'))!;
    expect(on).toContain('.hotspot:hover');
    expect(on).toContain('.hotspot:focus-visible');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.hotspot:hover[^}]*animation: none/);
  });
  it('hotspot click still opens the unit (pointer down does not start a pan)', () => {
    render(<FloorPlanScene />);
    const h = screen.getByRole('button', { name: /Unit 02 · 1862/ });
    fireEvent.pointerDown(h);
    fireEvent.click(h);
    expect(screen.getByAltText(/Unit 02 · 1862 sq.ft. floor plan/)).toBeTruthy();
  });
  it('opening a unit while in fullscreen mode keeps the unit plan in fullscreen', () => {
    const { container } = render(<FloorPlanScene />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Expand floor plan' })[0]);
    expect(container.querySelector('.zoom.big')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Unit 02 · 1862/ }));
    expect(container.querySelector('.zoom.big')).toBeTruthy();
    expect(screen.getByAltText(/Unit 02 · 1862 sq.ft. floor plan/)).toBeTruthy();
  });
  it('eye view (hiddenView) keeps type toggle and fullscreen button visible', () => {
    const { container } = render(<FloorPlanScene />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide interface' }));
    expect(container.querySelector('.fp-full .seg')).toBeTruthy();
    expect(container.querySelector('.fp-full .zoom-fs')).toBeTruthy();
  });
});
