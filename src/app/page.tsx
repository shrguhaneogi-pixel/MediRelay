import { SimulationProvider } from '@/context/simulation-context';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';

export default function HomePage(): React.ReactElement {
  return (
    <SimulationProvider>
      <DashboardShell />
    </SimulationProvider>
  );
}
