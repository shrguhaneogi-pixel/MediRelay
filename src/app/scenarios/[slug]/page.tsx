import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getDatasetById, getScenarioBySlug } from '@/db/repository';
import { getSessionUser } from '@/lib/auth';
import { SharedScenarioView } from '@/components/dashboard/shared-scenario-view';

async function SharedScenarioLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.ReactElement> {
  const { slug } = await params;
  const scenario = await getScenarioBySlug(slug);

  if (!scenario) {
    notFound();
  }

  if (!scenario.isPublicShare) {
    const user = await getSessionUser();
    if (!user) {
      return (
        <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center p-6">
          <div className="rounded-lg border border-border bg-surface p-6 text-center">
            <h1 className="font-heading text-lg font-semibold text-foreground">
              Private Scenario Snapshot
            </h1>
            <p className="mt-2 text-xs text-muted-foreground">
              This scenario has not been enabled for public sharing. Sign in to view it.
            </p>
          </div>
        </main>
      );
    }
  }

  const dataset = scenario.datasetId
    ? await getDatasetById(scenario.datasetId)
    : null;

  return <SharedScenarioView scenario={scenario} dataset={dataset} />;
}

export default function SharedScenarioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): React.ReactElement {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-xs text-muted-foreground">
          Loading shared scenario snapshot...
        </div>
      }
    >
      <SharedScenarioLoader params={params} />
    </Suspense>
  );
}
