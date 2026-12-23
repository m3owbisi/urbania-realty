'use client';
import { useEffect, useRef, useState } from 'react';
import SceneFrame from './SceneFrame';
import SideMenu from './SideMenu';
import RenderPanel from './RenderPanel';
import PanoViewer from './PanoViewer';
import { useProject } from '@/hooks/useProject';

// Same layout as the Renders screen; no swipe, because dragging looks around the panorama.
export default function AmenityScene() {
  const { items } = useProject().amenities;
  const [id, setId] = useState(items[0].id);
  const i = Math.max(0, items.findIndex((a) => a.id === id));
  const go = (d: -1 | 1) => setId(items[(i + d + items.length) % items.length].id);
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') goRef.current(1); else if (e.key === 'ArrowLeft') goRef.current(-1); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <SceneFrame shade
      bgNode={<PanoViewer sceneId={id} persist={false} label={`360 degree view of the ${items[i].label}. Drag to look around.`} />}
      panel={<><SideMenu active="/amenities" /><RenderPanel current={id} onChange={setId} items={items} label="Amenities" /></>}>
      <p className="render-count" aria-label={`Amenity ${i + 1} of ${items.length}`}>{i + 1} / {items.length}</p>
    </SceneFrame>
  );
}
