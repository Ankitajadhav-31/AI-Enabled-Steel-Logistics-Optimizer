import { Link } from 'react-router-dom';
import { Ship, TrendingDown, BarChart3, Brain, CheckCircle, Shield, Zap } from 'lucide-react';

const Home = () => {
  const capabilities = [
    {
      icon: Brain,
      title: 'AI Delay Prediction',
      desc: 'Predict vessel delays with 89% accuracy based on historical data and real-time conditions',
      features: ['Port congestion analysis', 'Weather impact modeling', 'Real-time ETA updates'],
    },
    {
      icon: TrendingDown,
      title: 'Cost Optimization Engine',
      desc: 'Minimize port charges, rail freight, and demurrage costs through intelligent routing and plant allocation',
      features: ['Multi-objective optimization', 'Constraint-based routing', 'What-if scenario analysis'],
    },
    {
      icon: BarChart3,
      title: 'SAP/Excel Integration',
      desc: 'Seamlessly integrate with existing SAP systems and Excel-based workflows for smooth data exchange',
      features: ['Bulk data upload', 'Real-time sync', 'Automated reporting'],
    },
  ];

  const stats = [
    { value: '85%', label: 'Cost Reduction' },
    { value: '2.5h', label: 'Avg Time Saved' },
    { value: '100%', label: 'ROI Improvement' },
  ];

  const security = [
    'Role-based access (Admin & Planner)',
    'Enterprise-level encryption',
    'SOC 2 compliant infrastructure',
    'Encrypted data at rest and in transit',
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
              <Ship className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg sm:text-xl font-semibold text-gray-900">LogisticsAI</span>
          </div>
          <div className="flex items-center gap-3 sm:gap-6">
            <Link to="/about" className="text-gray-600 hover:text-gray-900 text-sm hidden sm:inline">About</Link>
            <Link to="/login" className="text-gray-600 hover:text-gray-900 text-sm">Login</Link>
            <Link to="/register" className="bg-primary hover:bg-primary-dark text-white px-3 sm:px-5 py-2 rounded-lg text-sm font-medium transition-colors">
              <span className="hidden xs:inline">Get Started</span>
              <span className="xs:hidden">Start</span>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 lg:py-20">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 bg-blue-50 text-primary px-3 py-1 rounded-full text-xs sm:text-sm mb-4 sm:mb-6">
              <Zap className="w-3 h-3 sm:w-4 sm:h-4" />
              Powered by AI & Optimization
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6 leading-tight">
              AI-Driven Port–Plant Logistics Optimization
            </h1>
            <p className="text-base sm:text-lg text-gray-600 mb-6 sm:mb-8">
              Predict delays, minimize cost, and optimize dispatch for steel plant supply chains.
            </p>
            <div className="flex flex-col xs:flex-row gap-3 sm:gap-4">
              <Link to="/register" className="bg-primary hover:bg-primary-dark text-white px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg font-medium transition-colors text-center text-sm sm:text-base">
                Get Started
              </Link>
              <button className="border border-gray-300 hover:border-gray-400 text-gray-700 px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg font-medium transition-colors text-sm sm:text-base">
                Learn More
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 sm:gap-8 mt-8 sm:mt-12">
              {stats.map((stat, idx) => (
                <div key={idx}>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-primary">{stat.value}</p>
                  <p className="text-xs sm:text-sm text-gray-600 mt-1">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Side - Feature Cards */}
          <div className="space-y-3 sm:space-y-4 mt-6 lg:mt-0">
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-blue-100">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Ship className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 text-sm sm:text-base">MV Pacific Star</p>
                  <p className="text-xs sm:text-sm text-gray-600">ETA: 2 hours</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-green-100">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-green-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 text-sm sm:text-base">Cost Optimized</p>
                  <p className="text-xs sm:text-sm text-gray-600">$45K Saved</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-purple-100">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-purple-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Brain className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 text-sm sm:text-base">AI Prediction</p>
                  <p className="text-xs sm:text-sm text-gray-600">94% Accuracy</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="bg-gray-50 py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2 sm:mb-3">Core Capabilities</h2>
            <p className="text-sm sm:text-base text-gray-600">End-to-end logistics optimization for steel supply chains</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
            {capabilities.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <div key={idx} className="bg-white p-5 sm:p-6 lg:p-8 rounded-xl sm:rounded-2xl border border-gray-100 hover:shadow-lg transition-shadow">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-primary to-blue-600 rounded-lg sm:rounded-xl flex items-center justify-center mb-3 sm:mb-4">
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2 sm:mb-3">{cap.title}</h3>
                  <p className="text-sm sm:text-base text-gray-600 mb-3 sm:mb-4">{cap.desc}</p>
                  <ul className="space-y-1.5 sm:space-y-2">
                    {cap.features.map((feature, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
                        <CheckCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section className="bg-gray-900 text-white py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            <div>
              <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                <Shield className="w-6 h-6 sm:w-8 sm:h-8 text-blue-400 flex-shrink-0" />
                <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold">Enterprise-Grade Security</h2>
              </div>
              <p className="text-sm sm:text-base text-gray-400 mb-6 sm:mb-8">
                Your data is protected with bank-level security, audit logs, and secure data handling. Trusted by leading steel plants across the region.
              </p>
              <div className="grid grid-cols-3 gap-4 sm:gap-8">
                <div>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-blue-400">5+</p>
                  <p className="text-xs sm:text-sm text-gray-400 mt-1">Years Uptime</p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-blue-400">200+</p>
                  <p className="text-xs sm:text-sm text-gray-400 mt-1">Active Users</p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-blue-400">99.9%+</p>
                  <p className="text-xs sm:text-sm text-gray-400 mt-1">Availability</p>
                </div>
              </div>
            </div>
            <div className="space-y-2 sm:space-y-3 mt-4 lg:mt-0">
              {security.map((item, idx) => (
                <div key={idx} className="bg-gray-800 p-3 sm:p-4 rounded-lg border border-gray-700">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-400 flex-shrink-0" />
                    <p className="text-sm sm:text-base text-gray-300">{item}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-3 sm:mb-4">Ready to Optimize Your Logistics?</h2>
          <p className="text-sm sm:text-base lg:text-lg text-gray-600 mb-6 sm:mb-8">
            Join leading steel manufacturers in reducing costs and improving efficiency.
          </p>
          <Link to="/register" className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-6 sm:px-8 py-3 sm:py-4 rounded-lg font-medium text-sm sm:text-base lg:text-lg transition-colors">
            Get Started Today
            <span>→</span>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-6 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 sm:gap-0">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
                <Ship className="w-4 h-4 text-white" />
              </div>
              <span className="text-xs sm:text-sm text-gray-600">© 2024 Steel Logistics</span>
            </div>
            <div className="flex gap-4 sm:gap-6">
              <Link to="/about" className="text-xs sm:text-sm text-gray-600 hover:text-gray-900">About</Link>
              <Link to="/login" className="text-xs sm:text-sm text-gray-600 hover:text-gray-900">Login</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
