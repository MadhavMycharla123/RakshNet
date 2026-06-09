// src/App.tsx — RakshNet
import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ThreatBadge';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ScanPage } from './pages/ScanPage';
import { HistoryPage } from './pages/HistoryPage';
import { ReportPage } from './pages/ReportPage';
import { AlgorithmPage } from './pages/AlgorithmPage';

// Lazy load heavy/role-specific pages
const AnalystPage = lazy(() => import('./pages/AnalystPage').then(m => ({ default: m.AnalystPage })));
const AdminPage   = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })));

const PageLoader = () => (
  <div className="flex items-center justify-center h-64">
    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
  </div>
);

function AppLayout() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main>
        <Outlet />
      </main>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/dashboard"  element={<DashboardPage />} />
            <Route path="/scan"       element={<ScanPage />} />
            <Route path="/algorithms" element={<AlgorithmPage />} />
            <Route path="/history"    element={<HistoryPage />} />
            <Route path="/report"     element={<ReportPage />} />
            <Route path="/analyst"    element={
              <ProtectedRoute requiredRole="analyst">
                <Suspense fallback={<PageLoader />}><AnalystPage /></Suspense>
              </ProtectedRoute>
            } />
            <Route path="/admin"      element={
              <ProtectedRoute requiredRole="admin">
                <Suspense fallback={<PageLoader />}><AdminPage /></Suspense>
              </ProtectedRoute>
            } />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
