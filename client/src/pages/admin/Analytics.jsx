import React from 'react';
import { BarChart3, TrendingUp, DollarSign, Clock } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useVessels } from '../../hooks/useVessels';
import LoadingSpinner from '../../components/LoadingSpinner';

const Analytics = () => {
  const { vessels, loading } = useVessels();

  // Generate performance data from real vessel data - must be before early returns
  const performanceData = React.useMemo(() => {
    if (!vessels || vessels.length === 0) return [];

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    return months.map((month, index) => {
      // Simulate monthly data based on current vessels
      const monthVessels = Math.floor(vessels.length * (0.8 + Math.random() * 0.4));
      const onTime = Math.floor(monthVessels * (0.85 + Math.random() * 0.1));
      const delayed = monthVessels - onTime;
      const coalDelivered = monthVessels * 60; // Avg 60K MT per vessel

      return { month, vessels: monthVessels, onTime, delayed, coalDelivered };
    });
  }, [vessels]);

  // Generate cost trends from vessel data
  const costTrends = React.useMemo(() => {
    if (!vessels || vessels.length === 0) return [];

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    return months.map((month) => {
      // Simulate cost trends with variation
      return {
        month,
        port: Math.floor(80 + Math.random() * 20),
        rail: Math.floor(115 + Math.random() * 15),
        demurrage: Math.floor(12 + Math.random() * 15),
        ocean: Math.floor(420 + Math.random() * 80)
      };
    });
  }, [vessels]);

  if (loading) return <LoadingSpinner message="Loading analytics..." />;

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Analytics & Insights</h1>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <span className="text-sm text-gray-600">Coking Coal Delivered</span>
          </div>
          <p className="text-3xl font-bold">9.73k MT</p>
          <p className="text-sm text-green-600 mt-1">+8% from last 6 months</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <TrendingUp className="w-5 h-5 text-green-600" />
            <span className="text-sm text-gray-600">Cost per Ton Steel</span>
          </div>
          <p className="text-3xl font-bold">₹8,450</p>
          <p className="text-sm text-green-600 mt-1">-5% reduction</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <DollarSign className="w-5 h-5 text-purple-600" />
            <span className="text-sm text-gray-600">Demurrage % of Cargo</span>
          </div>
          <p className="text-3xl font-bold">1.2%</p>
          <p className="text-sm text-green-600 mt-1">-0.8% improvement</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <Clock className="w-5 h-5 text-orange-600" />
            <span className="text-sm text-gray-600">Rail Rake Efficiency</span>
          </div>
          <p className="text-3xl font-bold">87%</p>
          <p className="text-sm text-green-600 mt-1">+4% improvement</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">Vessel Performance Trends</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={performanceData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="onTime" fill="#10b981" name="On Time" />
              <Bar dataKey="delayed" fill="#ef4444" name="Delayed" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold mb-4">Cost Breakdown Trends ($K)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={costTrends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="port" stroke="#3b82f6" name="Port Charges" />
              <Line type="monotone" dataKey="rail" stroke="#8b5cf6" name="Rail Freight" />
              <Line type="monotone" dataKey="demurrage" stroke="#ef4444" name="Demurrage" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Insights */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Key Insights - Steel Plant Logistics</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-green-50 rounded-lg">
            <h4 className="font-semibold text-green-900 mb-2">✓ Coking Coal Quality Compliance</h4>
            <p className="text-sm text-green-700">
              92% of shipments met GCV and ash content specifications, improving blast furnace efficiency
            </p>
          </div>
          <div className="p-4 bg-blue-50 rounded-lg">
            <h4 className="font-semibold text-blue-900 mb-2">✓ Demurrage Reduction</h4>
            <p className="text-sm text-blue-700">
              Demurrage costs reduced by 45% through optimized port-plant allocation and rake scheduling
            </p>
          </div>
          <div className="p-4 bg-purple-50 rounded-lg">
            <h4 className="font-semibold text-purple-900 mb-2">✓ Railway Efficiency</h4>
            <p className="text-sm text-purple-700">
              Rail rake turnaround time improved to 68 hours, saving ₹1.8Cr in freight costs
            </p>
          </div>
          <div className="p-4 bg-orange-50 rounded-lg">
            <h4 className="font-semibold text-orange-900 mb-2">⚠ Monsoon Impact</h4>
            <p className="text-sm text-orange-700">
              Paradip port discharge delays expected during monsoon - plan buffer stocks for eastern plants
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
