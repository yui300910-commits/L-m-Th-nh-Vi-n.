/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ErrorBoundary } from './components/ArchivalUI';
import { LayoutShell } from './components/LayoutShell';
import { AppProvider, useApp } from './context/AppContext';
import { AccountPage } from './pages/AccountPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { ArchivesPage } from './pages/ArchivesPage';
import { ConfessionPage } from './pages/ConfessionPage';
import { HomePage } from './pages/HomePage';
import { MissionsPage } from './pages/MissionsPage';
import { ProductsPage } from './pages/ProductsPage';
import { RegisterOCPage } from './pages/RegisterOCPage';
import { SocialFeedPage } from './pages/SocialFeedPage';
import { StatsRandomPage } from './pages/StatsRandomPage';
import { TaxSalaryPage } from './pages/TaxSalaryPage';
import { WaterArmyPage } from './pages/WaterArmyPage';

function PageRouter() {
  const { route } = useApp();

  switch (route) {
    case 'archives':
      return <ArchivesPage />;
    case 'register':
      return <RegisterOCPage />;
    case 'stats_random':
      return <StatsRandomPage />;
    case 'social':
      return <SocialFeedPage />;
    case 'confession':
      return <ConfessionPage />;
    case 'products':
      return <ProductsPage />;
    case 'missions':
      return <MissionsPage />;
    case 'announcements':
      return <AnnouncementsPage />;
    case 'water_army':
      return <WaterArmyPage />;
    case 'tax_salary':
      return <TaxSalaryPage />;
    case 'account':
      return <AccountPage />;
    case 'home':
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <LayoutShell>
          <PageRouter />
        </LayoutShell>
      </AppProvider>
    </ErrorBoundary>
  );
}
