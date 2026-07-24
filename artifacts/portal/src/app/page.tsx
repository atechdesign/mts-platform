import HomePageClient from "./HomePageClient";

// set SEO metadata (server-side — kept outside the client component so
// Next.js can inject it into the document head on first response).
export const metadata = {
  title: "Mineral Tracking System",
  description: "Mineral Tracking System — ລະບົບຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ",
  keywords: "MTS, Mineral Tracking System, Lao Mineral, ແຮ່ທາດ",
  applicationName: "Mineral Tracking System",
  robots: {
    index: true,
    follow: true,
  },
};

// The actual UI lives in HomePageClient — it decides at runtime whether
// to render the public landing or the admin portal based on `?module=`
// in the URL. See HomePageClient.tsx for the full rationale.
export default function HomePage() {
  return <HomePageClient />;
}
