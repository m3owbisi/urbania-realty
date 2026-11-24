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
      panel={<SideMenu active="/brochure" />}
    />
  );
}
