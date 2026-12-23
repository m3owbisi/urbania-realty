import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { existsSync } from 'fs';
import project from '@/data/project.json';
import panos from '@/data/panos.json';
import AmenityScene from '@/components/AmenityScene';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/PanoViewer', () => ({ default: ({ sceneId }: { sceneId: string }) => <div data-testid="pano">{sceneId}</div> }));
afterEach(cleanup);
class IO { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal('IntersectionObserver', IO);
vi.stubGlobal('ResizeObserver', IO);

describe('amenities panoramas', () => {
  it('every tile of every amenity exists as WebP', () => {
    for (const { id } of project.amenities.items) {
      const scene = panos.scenes[id as keyof typeof panos.scenes] as unknown as { levels: { size: number; tileSize: number; fallbackOnly?: boolean }[] };
      expect(existsSync(`public/panos/${id}/preview.webp`)).toBe(true);
      scene.levels.filter((l) => !l.fallbackOnly).forEach((l, z) => {
        const n = l.size / l.tileSize;
        for (const f of 'bdflru') for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
          expect(existsSync(`public/panos/${id}/${z + 1}/${f}/${y}/${x}.webp`)).toBe(true);
      });
    }
  });
  it('pills, arrows and arrow keys switch the panorama and the counter', () => {
    render(<AmenityScene />);
    const pano = () => screen.getByTestId('pano').textContent;
    expect(pano()).toBe('2-lobby_01');
    fireEvent.click(screen.getByRole('button', { name: 'Gym' }));
    expect(pano()).toBe('1-gym_01');
    expect(screen.getByText('3 / 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /next amenities/i }));
    expect(pano()).toBe('2-lobby_01');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(pano()).toBe('1-gym_01');
  });
});
