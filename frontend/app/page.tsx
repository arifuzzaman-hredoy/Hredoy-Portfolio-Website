import { Suspense } from "react";

// ISR: serve the cached page instantly and revalidate in the background
// every 60s (data fetches use the same 60s window + cms-content tag).
// Admin saves expire the tag immediately via /api/revalidate, so edits
// still appear within seconds — but a sleeping backend (Render free
// cold start) no longer fails first visits with a server error.
export const revalidate = 60;
import ScriptLoader from "@/components/public/ScriptLoader";
import HomeContent from "@/components/public/HomeContent";
import SiteInteractions from "@/components/public/SiteInteractions";
import CertificatesController from "@/components/public/CertificatesController";
import {
  getCertificateCategories,
  getCertificates,
  getContent,
  getContentItems,
  getProjects,
  getSiteImagesBundle,
  getSiteSettings,
} from "@/lib/cms";

async function HomeData() {
  const [content, projects, lists, siteImages, identity, certificates, categories] =
    await Promise.all([
      getContent(),
      getProjects(),
      getContentItems(),
      getSiteImagesBundle(),
      getSiteSettings(),
      getCertificates(),
      getCertificateCategories(),
    ]);

  return (
    <>
      <ScriptLoader />
      <HomeContent
        content={content.values}
        defaults={content.defaults}
        projects={projects}
        lists={lists}
        images={siteImages.urls}
        imageAlts={siteImages.alts}
        mobileImages={siteImages.mobiles}
        identity={identity}
        certificates={certificates}
        categories={categories}
      />
      <CertificatesController />
      <SiteInteractions contactEmail={identity.email ?? ""} />
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeData />
    </Suspense>
  );
}
