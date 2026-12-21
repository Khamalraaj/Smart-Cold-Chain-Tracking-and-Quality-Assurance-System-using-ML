import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import ShipmentDetails from './pages/ShipmentDetails';
import CreateShipment from './pages/CreateShipment';
import Login from './pages/Login';
import MediatorHandoff from './pages/MediatorHandoff';
import ManagerSignoff from './pages/ManagerSignoff';
import ConsumerSearch from './pages/ConsumerSearch';
import DriverScan from './pages/DriverScan';
import TruthTrail from './pages/TruthTrail';
import HomePage from './pages/HomePage';
import CryoSyncAboutPage from './pages/CryoSyncAboutPage';
import PublicShipmentSearch from './pages/PublicShipmentSearch';
import CryoSyncAppLoader from './components/CryoSyncAppLoader';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import './App.css';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/" />;
  return children;
};

function AppRoutes() {
  const { user } = useAuth();
  const location = useLocation();
  const previousPath = useRef(location.pathname);

  useEffect(() => {
    if (location.hash) {
      const targetId = decodeURIComponent(location.hash.slice(1));
      let frame = 0;
      let attempts = 0;
      const scrollToTarget = () => {
        const target = document.getElementById(targetId);
        if (target) {
          const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          return;
        }
        if (attempts++ < 20) frame = window.requestAnimationFrame(scrollToTarget);
      };
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(scrollToTarget);
      });
      previousPath.current = location.pathname;
      return () => window.cancelAnimationFrame(frame);
    }

    if (previousPath.current !== location.pathname) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
    previousPath.current = location.pathname;
  }, [location.pathname, location.hash, location.key]);

  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/dashboard" /> : <HomePage />} />
      <Route path="/home" element={<HomePage />} />
      <Route path="/about" element={<CryoSyncAboutPage />} />
      <Route path="/track" element={<PublicShipmentSearch />} />
      <Route path="/login" element={<Login />} />
      <Route path="/driver-scan" element={<DriverScan />} />
      <Route path="/trail/:id" element={<TruthTrail />} />

      <Route path="/*" element={
        <>
          <Navbar />
          <div className="layout-container">
            <ErrorBoundary>
              <Routes>
                {/* Publicly Accessible Consumer Tracking and Live Map */}
                <Route path="/search" element={<ConsumerSearch />} />
                <Route path="/consumer" element={<Navigate to="/search" />} />

                <Route path="/shipment/:id" element={
                  <ProtectedRoute>
                    <ShipmentDetails />
                  </ProtectedRoute>
                } />
                <Route path="/dashboard" element={
                  <ProtectedRoute>
                    {user?.role === 'mediator' ? <Navigate to="/handoff" /> :
                     (user?.role === 'consumer' || user?.role === 'customer') ? <Navigate to="/search" /> : <Dashboard />}
                  </ProtectedRoute>
                } />

                <Route path="/create" element={
                  <ProtectedRoute allowedRoles={['manager', 'senior_manager']}>
                    <CreateShipment />
                  </ProtectedRoute>
                } />
                <Route path="/signoff" element={
                  <ProtectedRoute allowedRoles={['manager', 'senior_manager']}>
                    <ManagerSignoff />
                  </ProtectedRoute>
                } />
                <Route path="/handoff" element={<MediatorHandoff />} />
              </Routes>
            </ErrorBoundary>
          </div>
        </>
      } />
    </Routes>
  );
}

function App() {
  return (
    <>
      <CryoSyncAppLoader />
      <BrowserRouter>
        <AuthProvider>
          <ErrorBoundary>
            <AppRoutes />
          </ErrorBoundary>
        </AuthProvider>
      </BrowserRouter>
    </>
  );
}

export default App;
