import { CollectionPage } from '@/components/collection-page';
export default async function Page({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  const { year } = await params;
  if (!/^\d{4}$/.test(year))
    return (
      <CollectionPage title="Recap" description="Choose a year to revisit." />
    );
  return (
    <CollectionPage
      title={`${year} recap`}
      description="Our year together, gathered in one place. The recap will appear when it is published."
    />
  );
}
