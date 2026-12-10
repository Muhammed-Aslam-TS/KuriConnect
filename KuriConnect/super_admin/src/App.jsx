import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuditLogsPage } from './pages/AuditLogsPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { DrawsAndCancellationsPage } from './pages/DrawsAndCancellationsPage.jsx';
import { HostsPage } from './pages/HostsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { PaymentsPage } from './pages/PaymentsPage.jsx';
import { PremiumPlansPage } from './pages/PremiumPlansPage.jsx';
import { RulesAndTemplatesPage } from './pages/RulesAndTemplatesPage.jsx';
import { SchemesCompliancePage } from './pages/SchemesCompliancePage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-sm font-semibold"
        style={{ backgroundColor: 'var(--kc-background)', color: 'var(--kc-primary-green)' }}
      >
        Verifying Super Admin session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="plans" element={<PremiumPlansPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="hosts" element={<HostsPage />} />
              <Route path="schemes" element={<SchemesCompliancePage />} />
              <Route path="draws" element={<DrawsAndCancellationsPage />} />
              <Route path="rules" element={<RulesAndTemplatesPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
