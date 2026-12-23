import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';

const PrivateRoute = ({ children, allowedRoles = [] }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const hasShownToast = useRef(false);

  // Check if user is authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If no specific roles are required, allow access
  if (allowedRoles.length === 0) {
    return children;
  }

  // Check if user has one of the allowed roles
  const userRole = user?.role;
  const hasAccess = allowedRoles.includes(userRole) ||
    userRole === 'super-admin' ||
    userRole === 'admin';

  // Show toast in useEffect to avoid setState during render
  useEffect(() => {
    if (!hasAccess && !hasShownToast.current) {
      toast.error('You do not have permission to access this page');
      hasShownToast.current = true;
    }
  }, [hasAccess]);

  if (!hasAccess) {
    // Redirect to appropriate dashboard based on role
    const dashboardMap = {
      'central-logistics-planner': '/planner/dashboard',
      'port-operations-manager': '/port/dashboard',
      'rail-movement-controller': '/rail/dashboard',
      'plant-material-planner': '/plant/dashboard',
      'field-operations': '/operations/dashboard',
      'admin': '/admin/org-dashboard',
      'super-admin': '/admin/dashboard'
    };

    const redirectPath = dashboardMap[userRole] || '/login';
    return <Navigate to={redirectPath} replace />;
  }

  return children;
};

export default PrivateRoute;
