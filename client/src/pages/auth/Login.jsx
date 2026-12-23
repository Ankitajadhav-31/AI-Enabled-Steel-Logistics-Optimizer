import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ship, TrendingDown, Database, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../services/auth.service';

const Login = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { setUser, setToken } = useAuthStore((state) => ({
    setUser: state.setUser,
    setToken: state.setToken
  }));
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await authService.login(formData);

      // Update store with user and token
      setUser(data.user);
      setToken(data.accessToken || data.token);

      // Debug logging
      console.log('=== LOGIN FRONTEND DEBUG ===');
      console.log('User data:', data.user);
      console.log('User role:', data.user.role);
      console.log('===========================');

      // Check if account is approved
      if (data.user.isActive === false) {
        setError('Your account is pending approval. Please wait for admin activation.');
        setLoading(false);
        return;
      }

      // Navigate based on role
      const role = data.user.role;

      // Role-based dashboard redirects
      if (role === 'super-admin' || role === 'admin') {
        navigate('/admin/dashboard');
      }
      else if (role === 'central-logistics-planner') {
        navigate('/planner/dashboard'); // Optimization Dashboard
      }
      else if (role === 'port-operations-manager') {
        navigate('/port/dashboard'); // Port Operations Dashboard
      }
      else if (role === 'rail-movement-controller') {
        navigate('/rail/dashboard'); // Rail Movement Dashboard
      }
      else if (role === 'plant-material-planner') {
        navigate('/plant/dashboard'); // Plant Planner Dashboard
      }
      else if (role === 'field-operations') {
        navigate('/operations/dashboard'); // Field Operations Panel
      }
      else if (role === 'auditor') {
        navigate('/admin/logs');
      }
      // Fallback for any other roles
      else {
        navigate('/planner/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    {
      icon: Ship,
      title: 'Vessel Tracking',
      desc: 'Real-time ETA & delay predictions',
    },
    {
      icon: TrendingDown,
      title: 'Cost Optimization',
      desc: 'Minimize demurrage & freight costs',
    },
    {
      icon: Database,
      title: 'SAP Integration',
      desc: 'Seamless data synchronization',
    },
  ];

  const stats = [
    { value: '98%', label: 'Accuracy' },
    { value: '₹50Cr+', label: 'Saved' },
    { value: '5+', label: 'Plants' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#3b82f6] flex flex-col lg:flex-row">
      {/* Left Side - Features (hidden on mobile, shown on lg+) */}
      <div className="hidden lg:flex lg:w-1/2 p-8 xl:p-12 flex-col justify-between text-white">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-white/80 hover:text-white mb-8 xl:mb-12 text-sm">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>

          {/* Logo & Title */}
          <div className="mb-8 xl:mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 xl:w-12 xl:h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center border border-white/20">
                <Ship className="w-5 h-5 xl:w-7 xl:h-7 text-white" />
              </div>
              <div>
                <h1 className="text-xl xl:text-2xl font-bold">LogisticAI</h1>
                <p className="text-xs xl:text-sm text-white/70">Steel Supply Chain Optimization</p>
              </div>
            </div>
            <h2 className="text-2xl xl:text-3xl font-semibold mb-2">AI-Driven Port–Plant Logistics System</h2>
          </div>

          {/* Feature Cards */}
          <div className="space-y-3 xl:space-y-4 mb-8 xl:mb-12">
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <div key={idx} className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl xl:rounded-2xl p-4 xl:p-5 hover:bg-white/15 transition-all">
                  <div className="flex items-start gap-3 xl:gap-4">
                    <div className="w-10 h-10 xl:w-12 xl:h-12 bg-white/10 rounded-lg xl:rounded-xl flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5 xl:w-6 xl:h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-base xl:text-lg mb-1">{feature.title}</h3>
                      <p className="text-xs xl:text-sm text-white/70">{feature.desc}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-8 xl:gap-12">
          {stats.map((stat, idx) => (
            <div key={idx}>
              <p className="text-2xl xl:text-3xl font-bold mb-1">{stat.value}</p>
              <p className="text-xs xl:text-sm text-white/70">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Header - shown only on mobile */}
      <div className="lg:hidden p-4 sm:p-6 text-white text-center">
        <Link to="/" className="inline-flex items-center gap-2 text-white/80 hover:text-white mb-4 text-sm">
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
        <div className="flex items-center justify-center gap-3 mb-2">
          <div className="w-10 h-10 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center border border-white/20">
            <Ship className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold">LogisticAI</h1>
        </div>
        <p className="text-sm text-white/70">Steel Supply Chain Optimization</p>
      </div>

      {/* Right Side - Login Form */}
      <div className="flex-1 lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 lg:p-8">
          <div className="text-center mb-6 sm:mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Welcome Back</h2>
            <p className="text-sm sm:text-base text-gray-600">Sign in to access your dashboard</p>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg sm:rounded-xl mb-4 sm:mb-6 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">Email Address</label>
              <input
                type="email"
                required
                placeholder="you@company.com"
                className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-gray-200 rounded-lg sm:rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition-all text-sm sm:text-base"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-gray-200 rounded-lg sm:rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition-all text-sm sm:text-base"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>

            <div className="flex flex-col xs:flex-row xs:items-center xs:justify-between gap-2 xs:gap-0">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                />
                <span className="text-sm text-gray-600">Remember me</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-sm text-primary hover:underline font-medium"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2.5 sm:py-3 rounded-lg sm:rounded-xl transition-colors disabled:opacity-50 text-sm sm:text-base"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="text-center mt-4 sm:mt-6 text-xs sm:text-sm text-gray-600">
            Don't have an account?{' '}
            <Link to="/register" className="text-primary hover:underline font-medium">
              Contact your administrator
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
