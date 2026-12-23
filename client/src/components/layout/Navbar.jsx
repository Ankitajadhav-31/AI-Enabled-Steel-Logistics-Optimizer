import { Bell, User, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

const Navbar = ({ onMenuClick, isMobile }) => {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const handleNotificationClick = () => {
    if (user?.role === 'admin') {
      navigate('/admin/alerts');
    } else {
      navigate('/planner/alerts');
    }
  };

  return (
    <header className="bg-white border-b border-gray-200 px-3 sm:px-4 md:px-6 py-3 sm:py-4">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        {/* Left side - Menu button and title */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
          {/* Mobile menu button */}
          <button
            onClick={onMenuClick}
            className="p-2 hover:bg-gray-100 rounded-lg lg:hidden flex-shrink-0"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6 text-gray-600" />
          </button>

          <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-800 truncate">
            Welcome, {user?.firstName || 'User'}
          </h2>
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
          {/* Notification button */}
          <button
            onClick={handleNotificationClick}
            className="p-2 hover:bg-gray-100 rounded-lg relative"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5 text-gray-600" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>

          {/* User info - hidden on very small screens */}
          <div className="hidden xs:flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-1.5 sm:py-2 bg-gray-50 rounded-lg">
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            </div>
            <div className="hidden sm:block min-w-0">
              <p className="text-xs sm:text-sm font-medium text-gray-900 truncate max-w-[100px] md:max-w-[150px]">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-gray-500 truncate max-w-[100px] md:max-w-[150px]">
                {user?.role?.replace(/-/g, ' ')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
