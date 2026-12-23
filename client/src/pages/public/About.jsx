import { Link } from 'react-router-dom';
import { Ship, Target, Lightbulb, Users, Award, TrendingUp } from 'lucide-react';

const About = () => {
  const values = [
    { icon: Target, title: 'Mission', desc: 'Revolutionize steel logistics through AI-powered optimization and predictive analytics' },
    { icon: Lightbulb, title: 'Innovation', desc: 'Leverage cutting-edge machine learning to solve complex supply chain challenges' },
    { icon: Users, title: 'Partnership', desc: 'Work closely with steel manufacturers to deliver measurable business value' },
  ];

  const achievements = [
    { icon: Award, value: '85%', label: 'Average Cost Reduction' },
    { icon: TrendingUp, value: '94%', label: 'Prediction Accuracy' },
    { icon: Users, value: '200+', label: 'Active Users' },
  ];

  const techStack = [
    { category: 'AI & ML', items: ['Predictive Analytics', 'Optimization Algorithms', 'Real-time Forecasting'] },
    { category: 'Integration', items: ['SAP Connectivity', 'Excel Import/Export', 'REST APIs'] },
    { category: 'Infrastructure', items: ['Cloud-Native', 'High Availability', 'Enterprise Security'] },
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <Ship className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-semibold text-gray-900">LogisticsAI</span>
          </Link>
          <div className="flex items-center gap-6">
            <Link to="/" className="text-gray-600 hover:text-gray-900 text-sm">Home</Link>
            <Link to="/login" className="text-gray-600 hover:text-gray-900 text-sm">Login</Link>
            <Link to="/register" className="bg-primary hover:bg-primary-dark text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors">
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-50 to-indigo-50 py-20">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-6">About LogisticsAI</h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            We're transforming steel plant logistics through AI-powered optimization, 
            helping manufacturers reduce costs and improve operational efficiency.
          </p>
        </div>
      </section>

      {/* Mission & Values */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Our Mission & Values</h2>
            <p className="text-gray-600">Driven by innovation, focused on results</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {values.map((value, idx) => {
              const Icon = value.icon;
              return (
                <div key={idx} className="text-center">
                  <div className="w-16 h-16 bg-gradient-to-br from-primary to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Icon className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-3">{value.title}</h3>
                  <p className="text-gray-600">{value.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Achievements */}
      <section className="bg-gray-50 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Our Impact</h2>
            <p className="text-gray-600">Delivering measurable results for our clients</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {achievements.map((achievement, idx) => {
              const Icon = achievement.icon;
              return (
                <div key={idx} className="bg-white p-8 rounded-2xl border border-gray-100 text-center">
                  <Icon className="w-12 h-12 text-primary mx-auto mb-4" />
                  <p className="text-4xl font-bold text-gray-900 mb-2">{achievement.value}</p>
                  <p className="text-gray-600">{achievement.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Technology Stack */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Technology Stack</h2>
            <p className="text-gray-600">Built with modern, enterprise-grade technologies</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {techStack.map((tech, idx) => (
              <div key={idx} className="bg-gradient-to-br from-gray-50 to-gray-100 p-8 rounded-2xl">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">{tech.category}</h3>
                <ul className="space-y-3">
                  {tech.items.map((item, i) => (
                    <li key={i} className="flex items-center gap-2 text-gray-700">
                      <div className="w-1.5 h-1.5 bg-primary rounded-full"></div>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="bg-gray-900 text-white py-20">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold mb-4">Built by Logistics Experts</h2>
          <p className="text-gray-400 max-w-2xl mx-auto mb-8">
            Our team combines deep expertise in supply chain management, AI/ML engineering, 
            and steel industry operations to deliver a solution that truly understands your needs.
          </p>
          <Link to="/register" className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-8 py-4 rounded-lg font-medium transition-colors">
            Join Our Platform
            <span>→</span>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-8">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-primary rounded-lg flex items-center justify-center">
                <Ship className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm text-gray-600">© 2024 Steel Logistics Optimization System</span>
            </div>
            <div className="flex gap-6">
              <Link to="/" className="text-sm text-gray-600 hover:text-gray-900">Home</Link>
              <Link to="/login" className="text-sm text-gray-600 hover:text-gray-900">Login</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default About;
