// src/App.tsx — RakshNet
import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Workspace from './Workspace';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ThreatBadge';
import { LoginPage } from './pages/LoginPage';

// Lazy load heavy/role-specific pages
const AnalystPage = lazy(() => import('./pages/AnalystPage').then(m => ({ default: m.AnalystPage })));
const AdminPage   = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })));

const PageLoader = () => (
  <div className="flex items-center justify-center h-64">
    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
  </div>
);

function AppLayout() {
  const { currentUser } = useAuth();
  return currentUser ? <Workspace key={currentUser.uid} uid={currentUser.uid}><Outlet /></Workspace> : null;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/dashboard"  element={null} />
            <Route path="/scan"       element={null} />
            <Route path="/algorithms" element={null} />
            <Route path="/history"    element={null} />
            <Route path="/report"     element={null} />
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
