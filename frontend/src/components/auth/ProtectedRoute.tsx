import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../config/routes';
import { Loader2 } from 'lucide-react';

export interface ProtectedRouteProps {
  children: React.ReactElement;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, isAuthenticated, isLoading, profileError, retryProfile, isRecovering } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-wisteria" />
        <p className="text-xs text-wisteria font-medium">Verifying aspirant session...</p>
      </div>
    );
  }

  if (isRecovering) return <Navigate to={ROUTES.FORGOT_PASSWORD} replace />;

  if (profileError) {
    return (
      <div className="py-16 text-center">
        <p>We could not load your profile.</p>
        <button type="button" className="mt-3 underline" onClick={retryProfile}>Try again</button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  if (!user?.isOnboarded && location.pathname === ROUTES.DASHBOARD) {
    return <Navigate to={ROUTES.ONBOARDING} replace />;
  }
  return children;
};
