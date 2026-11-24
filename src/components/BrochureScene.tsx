'use client';
import SceneFrame from './SceneFrame';
import SideMenu from './SideMenu';
import { useProject } from '@/hooks/useProject';

// The brochure is the supplied flipbook (public/brochure/flipbook), shown as-is in an iframe; transparent so the blurred cover shows around the book.
export default function BrochureScene() {
  const { brochure } = useProject();
  const bg = (
    <>
      <div className="brochure-bg"><img className="brochure-blur" src={brochure.cover} alt="" aria-hidden="true" /></div>
      <div className="brochure-frame"><iframe src={`${brochure.src}?background=transparent`} title="60 Perry Cross brochure" /></div>
    </>
  );
  return (
    <SceneFrame
      bgNode={bg}
      panel={
        <>
          <SideMenu active="/brochure" />
          <div className="dock brochure-dock" role="region" aria-label="Brochure download">
            <a
              href="/brochure/60-perry-cross.pdf"
              download="60-perry-cross.pdf"
              className="chip chip-floor brochure-download-btn"
              aria-label="Download PDF Brochure"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              <span>Download PDF</span>
            </a>
          </div>
        </>
      }
    />
  );
}
