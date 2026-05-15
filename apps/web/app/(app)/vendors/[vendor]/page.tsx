// Server component - Next.js 16 made `params` async, so the dynamic segment
// is awaited here, decoded, and handed off to the client child for polling.
import VendorProfileClient from "./VendorProfileClient";

export default async function VendorProfileRoute({
  params,
}: {
  params: Promise<{ vendor: string }>;
}) {
  const { vendor } = await params;
  return <VendorProfileClient vendor={decodeURIComponent(vendor)} />;
}
