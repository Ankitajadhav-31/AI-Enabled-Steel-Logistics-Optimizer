/**
 * Optimization Engine - Enhanced Real-time Version
 * Find the least-cost vessel → port → plant allocation using mathematical optimization
 */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, LineChart, Line
} from 'recharts';
import {
  CheckCircle, TrendingDown, Ship, Anchor, Factory, FileText, Download, Shuffle,
  Train, MapPin, Package, Clock, DollarSign, Flame, AlertTriangle, Play, RefreshCw,
  Settings, Target, Zap, ArrowRight, Info, ChevronDown, ChevronUp, Truck, BarChart3,
  Layers, TrendingUp, Eye, Save, Send, X, Filter, Search, MoreHorizontal, Activity,
  Calendar, Route, Gauge, PieChart as PieChartIcon
} from 'lucide-react';
import { useOptimization } from '../../hooks/useOptimization';
import { useVessels } from '../../hooks/useVessels';
import { usePorts } from '../../hooks/usePorts';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import { savePlan, submitForApproval, PLAN_STATUS } from '../../services/optimizationPlans';

// ============ CONSTANTS ============
const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];

const OPTIMIZATION_MODES = [
  { value: 'cost', label: 'Minimize Cost', icon: DollarSign, description: 'Find lowest total logistics cost', color: 'blue' },
  { value: 'time', label: 'Minimize Time', icon: Clock, description: 'Fastest delivery to plants', color: 'orange' },
  { value: 'balanced', label: 'Balanced', icon: Target, description: 'Balance cost and time', color: 'purple' }
];

// ============ PDF REPORT GENERATOR ============
const generatePDFReport = (results, settings, inputData) => {
  const modeLabel = OPTIMIZATION_MODES.find(m => m.value === settings.mode)?.label || settings.mode;
  const timestamp = new Date().toLocaleString();

  // Create cost breakdown chart as SVG
  const costData = [
    { name: 'Ocean Freight', value: results.costBreakdown.oceanFreight, color: '#3B82F6' },
    { name: 'Port Handling', value: results.costBreakdown.portHandling, color: '#10B981' },
    { name: 'Rail Freight', value: results.costBreakdown.railFreight, color: '#F59E0B' },
    { name: 'Demurrage', value: results.costBreakdown.demurrage, color: '#EF4444' }
  ].filter(d => d.value > 0);

  const totalCostForChart = costData.reduce((s, d) => s + d.value, 0);
  let currentAngle = 0;

  const pieSlices = costData.map(d => {
    const percentage = (d.value / totalCostForChart) * 100;
    const angle = (percentage / 100) * 360;
    const startAngle = currentAngle;
    currentAngle += angle;
    const endAngle = currentAngle;

    const startRad = (startAngle - 90) * Math.PI / 180;
    const endRad = (endAngle - 90) * Math.PI / 180;
    const largeArc = angle > 180 ? 1 : 0;

    const x1 = 100 + 80 * Math.cos(startRad);
    const y1 = 100 + 80 * Math.sin(startRad);
    const x2 = 100 + 80 * Math.cos(endRad);
    const y2 = 100 + 80 * Math.sin(endRad);

    return `<path d="M100,100 L${x1},${y1} A80,80 0 ${largeArc},1 ${x2},${y2} Z" fill="${d.color}" />`;
  }).join('');

  const pieLegend = costData.map((d, i) =>
    `<div style="display:flex;align-items:center;gap:8px;margin:4px 0;">
      <div style="width:12px;height:12px;background:${d.color};border-radius:2px;"></div>
      <span>${d.name}: ₹${(d.value / 100000).toFixed(2)}L (${((d.value / totalCostForChart) * 100).toFixed(1)}%)</span>
    </div>`
  ).join('');

  // Create bar chart for port utilization
  const maxAllocation = Math.max(...results.portUtilization.map(p => p.allocated));
  const portBars = results.portUtilization.map((p, i) => {
    const barWidth = (p.allocated / maxAllocation) * 280;
    return `<div style="margin:8px 0;">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <span style="font-size:12px;">${p.name}</span>
        <span style="font-size:12px;font-weight:600;">${p.allocated.toLocaleString()} MT</span>
      </div>
      <div style="background:#e5e7eb;border-radius:4px;height:20px;width:100%;">
        <div style="background:#3B82F6;border-radius:4px;height:20px;width:${(p.allocated / maxAllocation) * 100}%;"></div>
      </div>
    </div>`;
  }).join('');

  // Create plant fulfillment section
  const plantCards = results.plantFulfillment.map(p => {
    const statusColor = p.fulfillment >= 100 ? '#10B981' : p.fulfillment >= 80 ? '#F59E0B' : '#EF4444';
    return `<div style="border:1px solid #e5e7eb;border-radius:8px;padding:12px;margin:8px 0;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-weight:600;">${p.name}</span>
        <span style="background:${statusColor}20;color:${statusColor};padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600;">${p.fulfillment.toFixed(0)}%</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
        <span>Demand: ${p.demand.toLocaleString()} MT</span>
        <span style="color:#10B981;">Allocated: ${p.received.toLocaleString()} MT</span>
      </div>
      <div style="background:#e5e7eb;border-radius:4px;height:8px;">
        <div style="background:${statusColor};border-radius:4px;height:8px;width:${Math.min(p.fulfillment, 100)}%;"></div>
      </div>
    </div>`;
  }).join('');

  // Routes table
  const routeRows = results.flows.map((f, i) => `
    <tr style="border-bottom:1px solid #e5e7eb;">
      <td style="padding:8px;text-align:center;">${i + 1}</td>
      <td style="padding:8px;">${f.vesselName || '-'}</td>
      <td style="padding:8px;">${f.portName || f.port}</td>
      <td style="padding:8px;">${f.plantName || f.plant}</td>
      <td style="padding:8px;text-align:right;">${(f.tonnes || 0).toLocaleString()}</td>
      <td style="padding:8px;text-align:right;">${f.distance || 0} km</td>
      <td style="padding:8px;text-align:right;">${Math.ceil((f.tonnes || 0) / 4000)}</td>
      <td style="padding:8px;text-align:right;">₹${((f.costs?.total || 0) / 100000).toFixed(2)}L</td>
    </tr>
  `).join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Optimization Report - ${timestamp}</title>
      <style>
        @media print {
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .page-break { page-break-before: always; }
        }
        body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 20px; color: #1f2937; }
        .header { background: linear-gradient(135deg, #3B82F6, #6366F1); color: white; padding: 30px; border-radius: 12px; margin-bottom: 24px; }
        .header h1 { margin: 0 0 8px 0; font-size: 28px; }
        .header p { margin: 0; opacity: 0.9; }
        .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px; }
        .summary-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; text-align: center; }
        .summary-card .value { font-size: 24px; font-weight: 700; color: #1f2937; }
        .summary-card .label { font-size: 12px; color: #6b7280; margin-top: 4px; }
        .section { background: white; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px; margin-bottom: 24px; }
        .section-title { font-size: 18px; font-weight: 600; margin-bottom: 16px; display: flex; align-items: center; gap: 8px; }
        .chart-container { display: flex; gap: 24px; align-items: center; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { background: #f3f4f6; padding: 10px 8px; text-align: left; font-weight: 600; }
        .cost-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        .cost-card { padding: 16px; border-radius: 8px; }
        .footer { text-align: center; color: #9ca3af; font-size: 12px; margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e7eb; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>🎯 Logistics Optimization Report</h1>
        <p>Generated: ${timestamp} | Mode: ${modeLabel}</p>
      </div>

      <div class="summary-grid">
        <div class="summary-card">
          <div class="value" style="color:#10B981;">₹${(results.totalCost / 100000).toFixed(2)}L</div>
          <div class="label">Total Optimized Cost</div>
        </div>
        <div class="summary-card">
          <div class="value">${results.totalCargo.toLocaleString()}</div>
          <div class="label">Total Cargo (MT)</div>
        </div>
        <div class="summary-card">
          <div class="value">${results.routeCount}</div>
          <div class="label">Optimized Routes</div>
        </div>
        <div class="summary-card">
          <div class="value">${results.plantsServed}</div>
          <div class="label">Plants Served</div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">📊 Cost Breakdown Analysis</div>
        <div class="chart-container">
          <svg width="200" height="200" viewBox="0 0 200 200">${pieSlices}</svg>
          <div style="flex:1;">${pieLegend}</div>
        </div>
        <div class="cost-grid" style="margin-top:16px;">
          <div class="cost-card" style="background:#EFF6FF;">
            <div style="font-size:12px;color:#3B82F6;">Ocean Freight</div>
            <div style="font-size:20px;font-weight:700;">₹${(results.costBreakdown.oceanFreight / 100000).toFixed(2)}L</div>
          </div>
          <div class="cost-card" style="background:#ECFDF5;">
            <div style="font-size:12px;color:#10B981;">Port Handling</div>
            <div style="font-size:20px;font-weight:700;">₹${(results.costBreakdown.portHandling / 100000).toFixed(2)}L</div>
          </div>
          <div class="cost-card" style="background:#FFF7ED;">
            <div style="font-size:12px;color:#F59E0B;">Rail Freight</div>
            <div style="font-size:20px;font-weight:700;">₹${(results.costBreakdown.railFreight / 100000).toFixed(2)}L</div>
          </div>
          <div class="cost-card" style="background:#FEF2F2;">
            <div style="font-size:12px;color:#EF4444;">Demurrage</div>
            <div style="font-size:20px;font-weight:700;">₹${(results.costBreakdown.demurrage / 100000).toFixed(2)}L</div>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">⚓ Port Utilization</div>
        ${portBars}
      </div>

      <div class="page-break"></div>

      <div class="section">
        <div class="section-title">🏭 Plant Fulfillment Status</div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">
          ${plantCards}
        </div>
      </div>

      <div class="section">
        <div class="section-title">🚂 Detailed Route Allocation</div>
        <table>
          <thead>
            <tr>
              <th style="text-align:center;">#</th>
              <th>Vessel</th>
              <th>Port</th>
              <th>Plant</th>
              <th style="text-align:right;">Quantity (MT)</th>
              <th style="text-align:right;">Distance</th>
              <th style="text-align:right;">Rakes</th>
              <th style="text-align:right;">Cost</th>
            </tr>
          </thead>
          <tbody>
            ${routeRows}
          </tbody>
          <tfoot>
            <tr style="background:#f3f4f6;font-weight:600;">
              <td colspan="4" style="padding:10px 8px;">Total (${results.flows.length} routes)</td>
              <td style="padding:10px 8px;text-align:right;">${results.totalCargo.toLocaleString()} MT</td>
              <td style="padding:10px 8px;text-align:right;">-</td>
              <td style="padding:10px 8px;text-align:right;">${results.flows.reduce((s, f) => s + Math.ceil((f.tonnes || 0) / 4000), 0)}</td>
              <td style="padding:10px 8px;text-align:right;">₹${(results.totalCost / 100000).toFixed(2)}L</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="section">
        <div class="section-title">📈 Key Performance Metrics</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;">
          <div style="text-align:center;padding:16px;background:#f9fafb;border-radius:8px;">
            <div style="font-size:24px;font-weight:700;color:#3B82F6;">₹${results.avgCostPerMT.toFixed(0)}</div>
            <div style="font-size:12px;color:#6b7280;">Average Cost per MT</div>
          </div>
          <div style="text-align:center;padding:16px;background:#f9fafb;border-radius:8px;">
            <div style="font-size:24px;font-weight:700;color:#10B981;">${((inputData.totalCargoAvailable / inputData.totalPlantDemand) * 100).toFixed(0)}%</div>
            <div style="font-size:12px;color:#6b7280;">Supply/Demand Ratio</div>
          </div>
          <div style="text-align:center;padding:16px;background:#f9fafb;border-radius:8px;">
            <div style="font-size:24px;font-weight:700;color:#8B5CF6;">${results.flows.reduce((s, f) => s + Math.ceil((f.tonnes || 0) / 4000), 0)}</div>
            <div style="font-size:12px;color:#6b7280;">Total Rail Rakes</div>
          </div>
        </div>
      </div>

      <div class="footer">
        <p>Steel Logistics Optimization System | Report ID: OPT-${Date.now()}</p>
        <p>This report was automatically generated by the optimization engine.</p>
      </div>
    </body>
    </html>
  `;

  // Open in new window and trigger print
  const printWindow = window.open('', '_blank');
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.print();
  };
};

// ============ CSV EXPORT GENERATOR ============
const generateCSVExport = (results, settings) => {
  const timestamp = new Date().toISOString().split('T')[0];

  // Summary CSV
  const summaryCSV = [
    ['OPTIMIZATION SUMMARY REPORT'],
    ['Generated', new Date().toLocaleString()],
    ['Optimization Mode', OPTIMIZATION_MODES.find(m => m.value === settings.mode)?.label || settings.mode],
    [''],
    ['KEY METRICS'],
    ['Total Cost (₹)', results.totalCost],
    ['Total Cost (₹ Lakhs)', (results.totalCost / 100000).toFixed(2)],
    ['Total Cargo (MT)', results.totalCargo],
    ['Number of Routes', results.routeCount],
    ['Plants Served', results.plantsServed],
    ['Average Cost per MT (₹)', results.avgCostPerMT.toFixed(2)],
    [''],
    ['COST BREAKDOWN'],
    ['Category', 'Amount (₹)', 'Amount (₹ Lakhs)', 'Percentage'],
    ['Ocean Freight', results.costBreakdown.oceanFreight, (results.costBreakdown.oceanFreight / 100000).toFixed(2), ((results.costBreakdown.oceanFreight / results.totalCost) * 100).toFixed(1) + '%'],
    ['Port Handling', results.costBreakdown.portHandling, (results.costBreakdown.portHandling / 100000).toFixed(2), ((results.costBreakdown.portHandling / results.totalCost) * 100).toFixed(1) + '%'],
    ['Rail Freight', results.costBreakdown.railFreight, (results.costBreakdown.railFreight / 100000).toFixed(2), ((results.costBreakdown.railFreight / results.totalCost) * 100).toFixed(1) + '%'],
    ['Demurrage', results.costBreakdown.demurrage, (results.costBreakdown.demurrage / 100000).toFixed(2), ((results.costBreakdown.demurrage / results.totalCost) * 100).toFixed(1) + '%'],
  ].map(row => row.join(',')).join('\n');

  // Routes CSV
  const routesHeader = ['Route #', 'Vessel', 'Port', 'Plant', 'Quantity (MT)', 'Distance (km)', 'Rakes Required', 'Ocean Freight (₹)', 'Port Handling (₹)', 'Rail Freight (₹)', 'Demurrage (₹)', 'Total Cost (₹)', 'Cost per MT (₹)'];
  const routesData = results.flows.map((f, i) => [
    i + 1,
    f.vesselName || '-',
    f.portName || f.port,
    f.plantName || f.plant,
    f.tonnes || 0,
    f.distance || 0,
    Math.ceil((f.tonnes || 0) / 4000),
    f.costs?.oceanFreight || 0,
    f.costs?.portHandling || 0,
    f.costs?.railFreight || 0,
    f.costs?.demurrage || 0,
    f.costs?.total || 0,
    f.tonnes > 0 ? ((f.costs?.total || 0) / f.tonnes).toFixed(2) : 0
  ]);

  const routesTotals = [
    'TOTAL',
    '-',
    '-',
    '-',
    results.totalCargo,
    '-',
    results.flows.reduce((s, f) => s + Math.ceil((f.tonnes || 0) / 4000), 0),
    results.costBreakdown.oceanFreight,
    results.costBreakdown.portHandling,
    results.costBreakdown.railFreight,
    results.costBreakdown.demurrage,
    results.totalCost,
    results.avgCostPerMT.toFixed(2)
  ];

  const routesCSV = [routesHeader, ...routesData, routesTotals].map(row => row.join(',')).join('\n');

  // Plant Fulfillment CSV
  const plantHeader = ['Plant Name', 'Demand (MT)', 'Allocated (MT)', 'Fulfillment (%)'];
  const plantData = results.plantFulfillment.map(p => [
    p.name,
    p.demand,
    p.received,
    p.fulfillment.toFixed(1)
  ]);
  const plantCSV = [plantHeader, ...plantData].map(row => row.join(',')).join('\n');

  // Port Utilization CSV
  const portHeader = ['Port Name', 'Allocated (MT)', 'Number of Routes'];
  const portData = results.portUtilization.map(p => [p.name, p.allocated, p.flows]);
  const portCSV = [portHeader, ...portData].map(row => row.join(',')).join('\n');

  // Combine all CSVs
  const fullCSV = [
    summaryCSV,
    '',
    'ROUTE ALLOCATION DETAILS',
    routesCSV,
    '',
    'PLANT FULFILLMENT',
    plantCSV,
    '',
    'PORT UTILIZATION',
    portCSV
  ].join('\n');

  // Download
  const blob = new Blob([fullCSV], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `optimization-data-${timestamp}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
};



// ============ STAT CARD COMPONENT ============
const StatCard = ({ icon: Icon, label, value, subValue, color = 'blue', trend, onClick, loading }) => {
  const colorMap = {
    blue: { bg: 'bg-blue-50', icon: 'bg-blue-100 text-blue-600', border: 'border-blue-100' },
    green: { bg: 'bg-green-50', icon: 'bg-green-100 text-green-600', border: 'border-green-100' },
    purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600', border: 'border-purple-100' },
    orange: { bg: 'bg-orange-50', icon: 'bg-orange-100 text-orange-600', border: 'border-orange-100' },
    red: { bg: 'bg-red-50', icon: 'bg-red-100 text-red-600', border: 'border-red-100' },
    teal: { bg: 'bg-teal-50', icon: 'bg-teal-100 text-teal-600', border: 'border-teal-100' }
  };
  const colors = colorMap[color] || colorMap.blue;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border ${colors.border} shadow-sm hover:shadow-md transition-all duration-200 ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`p-3 rounded-xl ${colors.icon}`}>
          <Icon className="w-5 h-5" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${trend >= 0 ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'
            }`}>
            {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {Math.abs(trend).toFixed(1)}%
          </div>
        )}
      </div>
      {loading ? (
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-20 mb-2"></div>
          <div className="h-4 bg-gray-100 rounded w-24"></div>
        </div>
      ) : (
        <>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          <p className="text-sm text-gray-500">{label}</p>
          {subValue && <p className="text-xs text-gray-400 mt-1">{subValue}</p>}
        </>
      )}
    </div>
  );
};

// ============ OPTIMIZATION MODE SELECTOR ============
const OptimizationModeSelector = ({ mode, onModeChange, disabled }) => (
  <div className="grid grid-cols-3 gap-3">
    {OPTIMIZATION_MODES.map(m => {
      const Icon = m.icon;
      const isActive = mode === m.value;
      return (
        <button
          key={m.value}
          onClick={() => !disabled && onModeChange(m.value)}
          disabled={disabled}
          className={`p-4 rounded-xl border-2 text-left transition-all duration-200 ${isActive
            ? `border-${m.color}-500 bg-${m.color}-50 ring-2 ring-${m.color}-200`
            : 'border-gray-200 hover:border-gray-300 bg-white'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <div className="flex items-center gap-3 mb-2">
            <div className={`p-2 rounded-lg ${isActive ? `bg-${m.color}-100` : 'bg-gray-100'}`}>
              <Icon className={`w-4 h-4 ${isActive ? `text-${m.color}-600` : 'text-gray-500'}`} />
            </div>
            <span className={`text-sm font-semibold ${isActive ? 'text-gray-900' : 'text-gray-700'}`}>
              {m.label}
            </span>
          </div>
          <p className="text-xs text-gray-500">{m.description}</p>
        </button>
      );
    })}
  </div>
);

// ============ ALLOCATION TABLE ============
const AllocationTable = ({ flows, onRouteClick, loading }) => {
  const [sortConfig, setSortConfig] = useState({ key: 'tonnes', direction: 'desc' });
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const sortedFlows = useMemo(() => {
    let filtered = flows.filter(flow =>
      !searchQuery ||
      (flow.portName || flow.port || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (flow.plantName || flow.plant || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (flow.vesselName || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    return [...filtered].sort((a, b) => {
      let aVal, bVal;
      if (sortConfig.key === 'cost') {
        aVal = a.costs?.total || 0;
        bVal = b.costs?.total || 0;
      } else {
        aVal = a[sortConfig.key] || 0;
        bVal = b[sortConfig.key] || 0;
      }
      return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
    });
  }, [flows, sortConfig, searchQuery]);

  const paginatedFlows = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedFlows.slice(start, start + itemsPerPage);
  }, [sortedFlows, currentPage]);

  const totalPages = Math.ceil(sortedFlows.length / itemsPerPage);

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const totals = useMemo(() => ({
    tonnes: sortedFlows.reduce((s, f) => s + (f.tonnes || 0), 0),
    rakes: sortedFlows.reduce((s, f) => s + Math.ceil((f.tonnes || 0) / 4000), 0),
    cost: sortedFlows.reduce((s, f) => s + (f.costs?.total || 0), 0)
  }), [sortedFlows]);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-10 bg-gray-200 rounded w-full"></div>
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-12 bg-gray-100 rounded w-full"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Optimal Allocation Plan</h3>
            <p className="text-sm text-gray-500">{sortedFlows.length} routes optimized</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="Search routes..."
                className="pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm w-48 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left text-xs font-semibold text-gray-600 py-3 px-4">#</th>
              <th className="text-left text-xs font-semibold text-gray-600 py-3 px-4">Vessel</th>
              <th className="text-left text-xs font-semibold text-gray-600 py-3 px-4">Port</th>
              <th className="text-left text-xs font-semibold text-gray-600 py-3 px-4">Plant</th>
              <th
                className="text-right text-xs font-semibold text-gray-600 py-3 px-4 cursor-pointer hover:text-blue-600"
                onClick={() => handleSort('tonnes')}
              >
                Quantity (MT) {sortConfig.key === 'tonnes' && (sortConfig.direction === 'desc' ? '↓' : '↑')}
              </th>
              <th className="text-right text-xs font-semibold text-gray-600 py-3 px-4">Distance</th>
              <th className="text-right text-xs font-semibold text-gray-600 py-3 px-4">Rakes</th>
              <th
                className="text-right text-xs font-semibold text-gray-600 py-3 px-4 cursor-pointer hover:text-blue-600"
                onClick={() => handleSort('cost')}
              >
                Cost (₹L) {sortConfig.key === 'cost' && (sortConfig.direction === 'desc' ? '↓' : '↑')}
              </th>
              <th className="text-center text-xs font-semibold text-gray-600 py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paginatedFlows.map((flow, idx) => (
              <tr key={idx} className="hover:bg-blue-50/50 transition-colors">
                <td className="py-3 px-4">
                  <span className="w-7 h-7 bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-lg flex items-center justify-center text-xs font-semibold shadow-sm">
                    {(currentPage - 1) * itemsPerPage + idx + 1}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <Ship className="w-4 h-4 text-gray-400" />
                    <span className="text-sm text-gray-600">{flow.vesselName || '-'}</span>
                  </div>
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <Anchor className="w-4 h-4 text-blue-500" />
                    <span className="font-medium text-gray-900">{flow.portName || flow.port}</span>
                  </div>
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <Factory className="w-4 h-4 text-green-500" />
                    <span className="text-gray-700">{flow.plantName || flow.plant}</span>
                  </div>
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="font-semibold text-gray-900">{(flow.tonnes || 0).toLocaleString()}</span>
                </td>
                <td className="py-3 px-4 text-right text-gray-600">
                  {flow.distance || 0} km
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2.5 py-1 bg-purple-100 text-purple-700 rounded-lg text-xs font-semibold">
                    {Math.ceil((flow.tonnes || 0) / 4000)}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="font-semibold text-gray-900">₹{((flow.costs?.total || 0) / 100000).toFixed(2)}L</span>
                </td>
                <td className="py-3 px-4 text-center">
                  <button
                    onClick={() => onRouteClick?.(flow)}
                    className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                    title="View Details"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gradient-to-r from-gray-50 to-gray-100 font-semibold">
            <tr>
              <td colSpan={4} className="py-3 px-4 text-gray-900">Total ({sortedFlows.length} routes)</td>
              <td className="py-3 px-4 text-right text-gray-900">{totals.tonnes.toLocaleString()} MT</td>
              <td className="py-3 px-4 text-right text-gray-600">-</td>
              <td className="py-3 px-4 text-right text-purple-700">{totals.rakes} rakes</td>
              <td className="py-3 px-4 text-right text-gray-900">₹{(totals.cost / 100000).toFixed(2)}L</td>
              <td className="py-3 px-4"></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="p-4 border-t border-gray-200 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, sortedFlows.length)} of {sortedFlows.length}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-50 hover:bg-gray-50"
            >
              Previous
            </button>
            <span className="px-3 py-1.5 text-sm text-gray-600">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-50 hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


// ============ ROUTE DETAIL MODAL ============
const RouteDetailModal = ({ route, onClose }) => {
  if (!route) return null;

  const costs = route.costs || {};
  const costItems = [
    { label: 'Ocean Freight', value: costs.oceanFreight || 0, color: 'blue', icon: Ship },
    { label: 'Port Handling', value: costs.portHandling || 0, color: 'green', icon: Anchor },
    { label: 'Rail Freight', value: costs.railFreight || 0, color: 'orange', icon: Train },
    { label: 'Demurrage', value: costs.demurrage || 0, color: 'red', icon: Clock }
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Route Details</h3>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Route Path */}
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-green-50 rounded-xl p-4">
            <div className="text-center">
              <Anchor className="w-8 h-8 text-blue-600 mx-auto mb-2" />
              <p className="font-semibold text-gray-900">{route.portName || route.port}</p>
              <p className="text-xs text-gray-500">Discharge Port</p>
            </div>
            <div className="flex-1 flex items-center justify-center">
              <div className="flex items-center gap-2 text-gray-400">
                <div className="w-8 h-0.5 bg-gray-300"></div>
                <Train className="w-5 h-5" />
                <span className="text-xs">{route.distance || 0} km</span>
                <div className="w-8 h-0.5 bg-gray-300"></div>
              </div>
            </div>
            <div className="text-center">
              <Factory className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <p className="font-semibold text-gray-900">{route.plantName || route.plant}</p>
              <p className="text-xs text-gray-500">Destination Plant</p>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-sm text-gray-500 mb-1">Quantity</p>
              <p className="text-xl font-bold text-gray-900">{(route.tonnes || 0).toLocaleString()} MT</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-sm text-gray-500 mb-1">Rail Rakes Required</p>
              <p className="text-xl font-bold text-purple-600">{Math.ceil((route.tonnes || 0) / 4000)}</p>
            </div>
          </div>

          {/* Cost Breakdown */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-3">Cost Breakdown</h4>
            <div className="space-y-3">
              {costItems.map((item, idx) => {
                const Icon = item.icon;
                const percentage = costs.total > 0 ? (item.value / costs.total) * 100 : 0;
                return (
                  <div key={idx} className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg bg-${item.color}-100`}>
                      <Icon className={`w-4 h-4 text-${item.color}-600`} />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">{item.label}</span>
                        <span className="font-medium">₹{(item.value / 100000).toFixed(2)}L</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full bg-${item.color}-500`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 pt-4 border-t border-gray-200 flex justify-between">
              <span className="font-semibold text-gray-900">Total Cost</span>
              <span className="text-xl font-bold text-gray-900">₹{((costs.total || 0) / 100000).toFixed(2)}L</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const Optimization = () => {
  const navigate = useNavigate();
  const hasRunRef = useRef(false);

  // State
  const [optimizationResult, setOptimizationResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [lastRunTime, setLastRunTime] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef(null);

  // Close export menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Hooks
  const { runOptimization, loading, error } = useOptimization();
  const { vessels, loading: vesselsLoading } = useVessels();
  const { ports, loading: portsLoading } = usePorts();
  const { plants, loading: plantsLoading } = usePlants();

  // Optimization settings
  const [settings, setSettings] = useState({
    mode: 'cost',
    timeLimit: 60,
    maxRoutesPerPlant: 5,
    requireOptimal: false,
    minimizeDemurrage: true,
    balancePlantLoad: true,
    includeAIPredictions: true
  });

  // Calculate input data dynamically
  const inputData = useMemo(() => {
    const activeVessels = vessels?.filter(v =>
      ['in-transit', 'arrived', 'scheduled', 'sailing', 'loading'].includes(v.status?.toLowerCase())
    ) || [];
    const activePorts = ports?.filter(p => p.isActive !== false) || [];
    const activePlants = plants?.filter(p => p.isActive !== false) || [];

    const totalCargoAvailable = activeVessels.reduce((sum, v) =>
      sum + (v.cargo?.quantity || v.cargoQuantity || 0), 0
    );
    const totalPlantDemand = activePlants.reduce((sum, p) =>
      sum + (p.monthlyDemand || p.minStock || p.demand || 0), 0
    );

    return {
      activeVessels,
      activePorts,
      activePlants,
      totalCargoAvailable,
      totalPlantDemand,
      supplyDemandRatio: totalPlantDemand > 0 ? (totalCargoAvailable / totalPlantDemand) : 0,
      isDataLoading: vesselsLoading || portsLoading || plantsLoading
    };
  }, [vessels, ports, plants, vesselsLoading, portsLoading, plantsLoading]);

  // Extract and compute optimization results
  const results = useMemo(() => {
    if (!optimizationResult || optimizationResult.isFallback) return null;

    const flows = optimizationResult.flows || [];
    const summary = optimizationResult.summary || {};
    const plantAllocations = optimizationResult.plantAllocations || {};
    const totalCost = optimizationResult.objectiveCost || flows.reduce((s, f) => s + (f.costs?.total || 0), 0);

    // Cost breakdown
    const costBreakdown = flows.reduce((acc, flow) => {
      acc.oceanFreight += flow.costs?.oceanFreight || 0;
      acc.portHandling += flow.costs?.portHandling || 0;
      acc.railFreight += flow.costs?.railFreight || 0;
      acc.demurrage += flow.costs?.demurrage || 0;
      return acc;
    }, { oceanFreight: 0, portHandling: 0, railFreight: 0, demurrage: 0 });

    // Port utilization
    const portUtilization = flows.reduce((acc, flow) => {
      const portName = flow.portName || flow.port;
      if (!acc[portName]) {
        acc[portName] = { name: portName, allocated: 0, flows: 0, capacity: 0 };
      }
      acc[portName].allocated += flow.tonnes || 0;
      acc[portName].flows += 1;
      return acc;
    }, {});

    // Plant fulfillment
    const plantFulfillment = Object.entries(plantAllocations).map(([id, data]) => ({
      id,
      name: data.plantName || id,
      demand: data.demand || 0,
      received: data.received || 0,
      fulfillment: data.fulfillment || (data.demand > 0 ? (data.received / data.demand) * 100 : 0)
    }));

    // Cost trend data (simulated for visualization)
    const costTrendData = flows.slice(0, 10).map((flow, idx) => ({
      route: `R${idx + 1}`,
      cost: (flow.costs?.total || 0) / 100000,
      cumulative: flows.slice(0, idx + 1).reduce((s, f) => s + (f.costs?.total || 0), 0) / 100000
    }));

    return {
      flows,
      summary,
      plantAllocations,
      totalCost,
      costBreakdown,
      portUtilization: Object.values(portUtilization),
      plantFulfillment,
      costTrendData,
      totalCargo: flows.reduce((s, f) => s + (f.tonnes || 0), 0),
      routeCount: flows.length,
      plantsServed: Object.keys(plantAllocations).length,
      avgCostPerMT: flows.length > 0 ? totalCost / flows.reduce((s, f) => s + (f.tonnes || 0), 0) : 0
    };
  }, [optimizationResult]);

  // Cost pie chart data
  const costPieData = useMemo(() => {
    if (!results || !results.costBreakdown) return [];

    const data = [
      { name: 'Ocean Freight', value: results.costBreakdown.oceanFreight || 0, color: COLORS[0] },
      { name: 'Port Handling', value: results.costBreakdown.portHandling || 0, color: COLORS[1] },
      { name: 'Rail Freight', value: results.costBreakdown.railFreight || 0, color: COLORS[2] },
      { name: 'Demurrage', value: results.costBreakdown.demurrage || 0, color: COLORS[3] }
    ].filter(item => item.value > 0);

    console.log('Cost Breakdown Data:', results.costBreakdown);
    console.log('Cost Pie Data:', data);

    return data;
  }, [results]);

  // Run optimization
  const handleRunOptimization = useCallback(async () => {
    if (inputData.activeVessels.length === 0) {
      toast.error('No active vessels available for optimization');
      return;
    }

    setIsRunning(true);
    setLastRunTime(new Date());

    try {
      const result = await runOptimization({
        mode: settings.mode,
        timeLimit: settings.timeLimit,
        requireOptimal: settings.requireOptimal,
        minimizeDemurrage: settings.minimizeDemurrage,
        balancePlantLoad: settings.balancePlantLoad,
        vessels: inputData.activeVessels,
        ports: inputData.activePorts,
        plants: inputData.activePlants
      });

      if (result && !result.error) {
        setOptimizationResult(result);
        toast.success(`Optimization completed! ${result.flows?.length || 0} routes optimized.`);
      } else {
        throw new Error(result?.error || 'Optimization failed');
      }
    } catch (err) {
      console.error('Optimization error:', err);

      // Generate intelligent fallback based on actual data
      const fallbackFlows = generateFallbackFlows(inputData);

      setOptimizationResult({
        flows: fallbackFlows,
        objectiveCost: fallbackFlows.reduce((s, f) => s + (f.costs?.total || 0), 0),
        summary: {
          totalCargo: fallbackFlows.reduce((s, f) => s + (f.tonnes || 0), 0),
          status: 'fallback'
        },
        plantAllocations: generatePlantAllocations(fallbackFlows, inputData.activePlants),
        isFallback: true
      });

      toast.error('Using estimated optimization results. Start optimization service for accurate results.');
    } finally {
      setIsRunning(false);
    }
  }, [runOptimization, settings, inputData]);

  // Generate fallback flows based on actual data
  const generateFallbackFlows = (data) => {
    const { activeVessels, activePorts, activePlants } = data;
    if (!activeVessels.length || !activePorts.length || !activePlants.length) return [];

    return activeVessels.slice(0, 8).flatMap((vessel, vIdx) => {
      const cargo = vessel.cargo?.quantity || vessel.cargoQuantity || 50000;
      const numSplits = Math.min(2, activePlants.length);

      return Array.from({ length: numSplits }, (_, sIdx) => {
        const port = activePorts[(vIdx + sIdx) % activePorts.length];
        const plant = activePlants[(vIdx + sIdx) % activePlants.length];
        const tonnes = Math.round(cargo / numSplits);
        const distance = 150 + Math.random() * 300;

        return {
          vesselId: vessel._id,
          vesselName: vessel.name || `Vessel ${vIdx + 1}`,
          portId: port._id,
          portName: port.name || `Port ${(vIdx + sIdx) % activePorts.length + 1}`,
          plantId: plant._id,
          plantName: plant.name || `Plant ${(vIdx + sIdx) % activePlants.length + 1}`,
          tonnes,
          distance: Math.round(distance),
          costs: {
            oceanFreight: tonnes * 45,
            portHandling: tonnes * 15,
            railFreight: tonnes * distance * 0.8,
            demurrage: Math.random() > 0.7 ? tonnes * 5 : 0,
            total: tonnes * (45 + 15 + distance * 0.8 + (Math.random() > 0.7 ? 5 : 0))
          }
        };
      });
    });
  };

  // Generate plant allocations from flows
  const generatePlantAllocations = (flows, plants) => {
    const allocations = {};

    plants.forEach(plant => {
      const plantFlows = flows.filter(f => f.plantId === plant._id || f.plantName === plant.name);
      const received = plantFlows.reduce((s, f) => s + (f.tonnes || 0), 0);
      const demand = plant.monthlyDemand || plant.minStock || plant.demand || 50000;

      allocations[plant._id || plant.name] = {
        plantName: plant.name,
        demand,
        received,
        fulfillment: demand > 0 ? (received / demand) * 100 : 0
      };
    });

    return allocations;
  };

  // Auto-run on mount when data is ready
  useEffect(() => {
    if (hasRunRef.current || inputData.isDataLoading || inputData.activeVessels.length === 0) return;
    hasRunRef.current = true;

    const timer = setTimeout(() => {
      handleRunOptimization();
    }, 500);

    return () => clearTimeout(timer);
  }, [inputData.isDataLoading, inputData.activeVessels.length]);

  // Action handlers
  const handleSaveDraft = useCallback(() => {
    if (!results) {
      toast.error('No optimization results to save');
      return null;
    }

    const planData = {
      name: `Optimization Plan - ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`,
      mode: settings.mode,
      totalCost: results.totalCost,
      totalCargo: results.totalCargo,
      routeCount: results.routeCount,
      plantsServed: results.plantsServed,
      flows: results.flows,
      summary: results.summary,
      plantAllocations: results.plantAllocations,
      costBreakdown: results.costBreakdown,
      settings,
      vessels: inputData.activeVessels.map(v => ({ id: v._id, name: v.name })),
      ports: inputData.activePorts.map(p => ({ id: p._id, name: p.name })),
      createdAt: new Date().toISOString()
    };

    const savedPlan = savePlan(planData);
    toast.success(`Plan saved as draft: ${savedPlan.id}`);
    return savedPlan;
  }, [results, settings, inputData]);

  const handleSubmitForApproval = useCallback(() => {
    const savedPlan = handleSaveDraft();
    if (savedPlan) {
      submitForApproval(savedPlan.id, 'planner');
      toast.success('Plan submitted for approval!');
      setTimeout(() => navigate('/planner/plan-approval'), 1500);
    }
  }, [handleSaveDraft, navigate]);

  const handleExport = useCallback((format = 'json') => {
    if (!results) {
      toast.error('No results to export');
      return;
    }

    const exportData = {
      exportedAt: new Date().toISOString(),
      optimizationMode: settings.mode,
      summary: {
        totalCost: results.totalCost,
        totalCargo: results.totalCargo,
        routeCount: results.routeCount,
        plantsServed: results.plantsServed,
        avgCostPerMT: results.avgCostPerMT
      },
      costBreakdown: results.costBreakdown,
      allocations: results.flows.map(f => ({
        vessel: f.vesselName,
        port: f.portName || f.port,
        plant: f.plantName || f.plant,
        quantity: f.tonnes,
        distance: f.distance,
        cost: f.costs?.total
      })),
      plantAllocations: results.plantAllocations
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optimization-${settings.mode}-${Date.now()}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Results exported successfully');
  }, [results, settings.mode]);

  // Render loading state
  if (isRunning && !optimizationResult) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 flex items-center justify-center">
        <div className="text-center bg-white rounded-3xl p-10 shadow-xl max-w-md">
          <div className="relative mb-8">
            <div className="w-28 h-28 border-4 border-blue-200 rounded-full animate-spin border-t-blue-600 mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Zap className="w-12 h-12 text-blue-600 animate-pulse" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Running Optimization Engine</h2>
          <p className="text-gray-500 mb-6">
            Analyzing {inputData.activeVessels.length} vessels, {inputData.activePorts.length} ports, {inputData.activePlants.length} plants...
          </p>
          <div className="flex items-center justify-center gap-3 text-sm text-gray-400 bg-gray-50 rounded-xl p-3">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>Mode: {OPTIMIZATION_MODES.find(m => m.value === settings.mode)?.label}</span>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50/30">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-3 sm:py-4">
          <div className="flex flex-col gap-3 sm:gap-4">
            <div className="flex items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                <div className="p-2 sm:p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl sm:rounded-2xl shadow-lg shadow-blue-500/25 flex-shrink-0">
                  <Target className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 text-white" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 truncate">Optimization Engine</h1>
                  <p className="text-xs sm:text-sm text-gray-500 hidden xs:block">
                    Find optimal vessel → port → plant allocation
                  </p>
                </div>
              </div>
              {lastRunTime && (
                <div className="hidden md:flex text-sm text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg items-center gap-2 flex-shrink-0">
                  <Clock className="w-4 h-4" />
                  {lastRunTime.toLocaleTimeString()}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <button
                onClick={() => setShowSettings(!showSettings)}
                className={`px-3 sm:px-4 py-2 sm:py-2.5 border rounded-lg sm:rounded-xl flex items-center gap-1.5 sm:gap-2 transition-all text-sm ${showSettings ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
              >
                <Settings className="w-4 h-4" />
                <span className="hidden xs:inline">Settings</span>
              </button>
              <button
                onClick={() => navigate('/planner/what-if')}
                className="px-3 sm:px-4 py-2 sm:py-2.5 border border-gray-200 rounded-lg sm:rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 sm:gap-2 text-sm"
              >
                <Shuffle className="w-4 h-4" />
                <span className="hidden xs:inline">What-If</span>
              </button>
              <button
                onClick={handleRunOptimization}
                disabled={isRunning || inputData.isDataLoading}
                className="px-4 sm:px-6 py-2 sm:py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg sm:rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 flex items-center gap-1.5 sm:gap-2 shadow-lg shadow-blue-500/25 transition-all text-sm"
              >
                {isRunning ? (
                  <><RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> <span className="hidden xs:inline">Running...</span></>
                ) : (
                  <><Zap className="w-4 h-4 sm:w-5 sm:h-5" /> <span className="hidden xs:inline">Run Optimization</span><span className="xs:hidden">Run</span></>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>


      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {/* Settings Panel */}
        {showSettings && (
          <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm animate-in slide-in-from-top duration-200">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4 flex items-center gap-2">
              <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
              Optimization Settings
            </h3>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Optimization Mode</label>
                <OptimizationModeSelector mode={settings.mode} onModeChange={(mode) => setSettings(s => ({ ...s, mode }))} disabled={isRunning} />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Time Limit (sec)</label>
                  <input type="number" value={settings.timeLimit} onChange={(e) => setSettings(s => ({ ...s, timeLimit: parseInt(e.target.value) || 60 }))} className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Max Routes/Plant</label>
                  <input type="number" value={settings.maxRoutesPerPlant} onChange={(e) => setSettings(s => ({ ...s, maxRoutesPerPlant: parseInt(e.target.value) || 5 }))} className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500" />
                </div>
                <div className="flex items-center">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={settings.minimizeDemurrage} onChange={(e) => setSettings(s => ({ ...s, minimizeDemurrage: e.target.checked }))} className="w-5 h-5 text-blue-600 rounded" />
                    <span className="text-sm text-gray-700">Minimize Demurrage</span>
                  </label>
                </div>
                <div className="flex items-center">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={settings.balancePlantLoad} onChange={(e) => setSettings(s => ({ ...s, balancePlantLoad: e.target.checked }))} className="w-5 h-5 text-blue-600 rounded" />
                    <span className="text-sm text-gray-700">Balance Plant Load</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Input Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          <StatCard icon={Ship} label="Active Vessels" value={inputData.activeVessels.length} subValue={`${(inputData.totalCargoAvailable / 1000).toFixed(0)}K MT cargo`} color="blue" loading={inputData.isDataLoading} />
          <StatCard icon={Anchor} label="Active Ports" value={inputData.activePorts.length} subValue="Discharge locations" color="green" loading={inputData.isDataLoading} />
          <StatCard icon={Factory} label="Steel Plants" value={inputData.activePlants.length} subValue={`${(inputData.totalPlantDemand / 1000).toFixed(0)}K MT demand`} color="purple" loading={inputData.isDataLoading} />
          <StatCard icon={Gauge} label="Supply Ratio" value={`${(inputData.supplyDemandRatio * 100).toFixed(0)}%`} subValue="Supply vs Demand" color={inputData.supplyDemandRatio >= 1 ? 'green' : 'orange'} loading={inputData.isDataLoading} />
          <StatCard icon={Route} label="Optimized Routes" value={results?.routeCount || 0} subValue={results ? `${results.plantsServed} plants served` : 'Run optimization'} color="teal" loading={isRunning} />
        </div>


        {/* No Results State */}
        {(!optimizationResult || optimizationResult.isFallback) && !isRunning && (
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-amber-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              {optimizationResult?.isFallback ? 'Using Estimated Results' : 'No Optimization Results'}
            </h3>
            <p className="text-gray-600 mb-6 max-w-md mx-auto">
              {optimizationResult?.isFallback
                ? 'The optimization service is unavailable. Showing estimated results based on your data.'
                : 'Run the optimization engine to find the optimal allocation plan for your logistics network.'}
            </p>
            <button onClick={handleRunOptimization} disabled={isRunning || inputData.activeVessels.length === 0} className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 shadow-lg shadow-blue-500/25 transition-all">
              <span className="flex items-center gap-2">
                <Zap className="w-5 h-5" />
                {optimizationResult?.isFallback ? 'Retry Optimization' : 'Run Optimization'}
              </span>
            </button>
          </div>
        )}

        {/* Results Section */}
        {results && (
          <>
            {/* Optimization Summary Banner */}
            <div className="bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 rounded-2xl p-6 text-white shadow-xl shadow-green-500/20">
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-2 bg-white/20 rounded-lg">
                      <CheckCircle className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-semibold uppercase tracking-wider text-green-100">
                      Optimization Complete • {OPTIMIZATION_MODES.find(m => m.value === settings.mode)?.label}
                    </span>
                  </div>
                  <p className="text-4xl lg:text-5xl font-bold mb-1">₹{(results.totalCost / 100000).toFixed(2)}L</p>
                  <p className="text-green-100">Total optimized logistics cost</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 lg:gap-10">
                  <div className="text-center bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-3xl font-bold">{results.totalCargo.toLocaleString()}</p>
                    <p className="text-xs text-green-100 mt-1">MT Allocated</p>
                  </div>
                  <div className="text-center bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-3xl font-bold">{results.routeCount}</p>
                    <p className="text-xs text-green-100 mt-1">Routes</p>
                  </div>
                  <div className="text-center bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-3xl font-bold">{results.plantsServed}</p>
                    <p className="text-xs text-green-100 mt-1">Plants Served</p>
                  </div>
                  <div className="text-center bg-white/10 rounded-xl px-4 py-3">
                    <p className="text-3xl font-bold">₹{results.avgCostPerMT.toFixed(0)}</p>
                    <p className="text-xs text-green-100 mt-1">Avg Cost/MT</p>
                  </div>
                </div>
              </div>
            </div>


            {/* Tab Navigation */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="flex border-b border-gray-100 overflow-x-auto">
                {[
                  { id: 'overview', label: 'Overview', icon: BarChart3 },
                  { id: 'allocation', label: 'Allocation Plan', icon: MapPin },
                  { id: 'costs', label: 'Cost Analysis', icon: DollarSign },
                  { id: 'plants', label: 'Plant Fulfillment', icon: Factory }
                ].map(tab => (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-6 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-all ${activeTab === tab.id ? 'border-blue-600 text-blue-600 bg-blue-50/50' : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="p-6">
                {/* Overview Tab */}
                {activeTab === 'overview' && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Cost Breakdown Pie Chart */}
                    <div className="bg-gray-50 rounded-xl p-5">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                        <PieChartIcon className="w-5 h-5 text-blue-600" />
                        Cost Breakdown
                      </h3>
                      {costPieData && costPieData.length > 0 ? (
                        <>
                          <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                              <Pie
                                data={costPieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={70}
                                outerRadius={110}
                                paddingAngle={3}
                                dataKey="value"
                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                labelLine={false}
                              >
                                {costPieData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip formatter={(value) => `₹${(value / 100000).toFixed(2)}L`} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="grid grid-cols-2 gap-3 mt-4">
                            {costPieData.map((item, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                                <span className="text-sm text-gray-600">{item.name}: ₹{(item.value / 100000).toFixed(2)}L</span>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center justify-center h-[280px] text-gray-400">
                          <div className="text-center">
                            <PieChartIcon className="w-12 h-12 mx-auto mb-2 opacity-30" />
                            <p className="text-sm">No cost data available</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Port Utilization */}
                    <div className="bg-gray-50 rounded-xl p-5">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                        <Anchor className="w-5 h-5 text-green-600" />
                        Port Utilization
                      </h3>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={results.portUtilization} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                          <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={80} />
                          <Tooltip formatter={(value) => `${value.toLocaleString()} MT`} />
                          <Bar dataKey="allocated" fill="#3B82F6" radius={[0, 4, 4, 0]} name="Allocated (MT)" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Cost Trend */}
                    <div className="bg-gray-50 rounded-xl p-5 lg:col-span-2">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                        <Activity className="w-5 h-5 text-purple-600" />
                        Cumulative Cost by Route
                      </h3>
                      <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={results.costTrendData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="route" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v.toFixed(0)}L`} />
                          <Tooltip formatter={(value) => `₹${value.toFixed(2)}L`} />
                          <Area type="monotone" dataKey="cumulative" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.2} name="Cumulative Cost" />
                          <Area type="monotone" dataKey="cost" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.3} name="Route Cost" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}


                {/* Allocation Plan Tab */}
                {activeTab === 'allocation' && (
                  <AllocationTable flows={results.flows} onRouteClick={setSelectedRoute} loading={isRunning} />
                )}

                {/* Cost Analysis Tab */}
                {activeTab === 'costs' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        { label: 'Ocean Freight', value: results.costBreakdown.oceanFreight, icon: Ship, color: 'blue' },
                        { label: 'Port Handling', value: results.costBreakdown.portHandling, icon: Anchor, color: 'green' },
                        { label: 'Rail Freight', value: results.costBreakdown.railFreight, icon: Train, color: 'orange' },
                        { label: 'Demurrage', value: results.costBreakdown.demurrage, icon: Clock, color: 'red' }
                      ].map((item, idx) => {
                        const Icon = item.icon;
                        const percentage = results.totalCost > 0 ? (item.value / results.totalCost) * 100 : 0;
                        return (
                          <div key={idx} className={`bg-${item.color}-50 rounded-xl p-5`}>
                            <div className="flex items-center gap-2 mb-3">
                              <Icon className={`w-5 h-5 text-${item.color}-600`} />
                              <span className="text-sm text-gray-600">{item.label}</span>
                            </div>
                            <p className="text-2xl font-bold text-gray-900">₹{(item.value / 100000).toFixed(2)}L</p>
                            <div className="mt-2 flex items-center gap-2">
                              <div className="flex-1 bg-white rounded-full h-2">
                                <div className={`h-2 rounded-full bg-${item.color}-500`} style={{ width: `${percentage}%` }} />
                              </div>
                              <span className="text-xs text-gray-500">{percentage.toFixed(1)}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Cost per Route Analysis */}
                    <div className="bg-gray-50 rounded-xl p-5">
                      <h4 className="text-sm font-semibold text-gray-900 mb-4">Cost Efficiency by Route (₹/MT)</h4>
                      <div className="space-y-3">
                        {results.flows.slice(0, 8).map((flow, idx) => {
                          const costPerMT = flow.tonnes > 0 ? (flow.costs?.total || 0) / flow.tonnes : 0;
                          const maxCost = Math.max(...results.flows.map(f => f.tonnes > 0 ? (f.costs?.total || 0) / f.tonnes : 0));
                          return (
                            <div key={idx} className="flex items-center gap-4">
                              <span className="text-sm text-gray-600 w-56 truncate">{flow.portName || flow.port} → {flow.plantName || flow.plant}</span>
                              <div className="flex-1 bg-gray-200 rounded-full h-3">
                                <div className={`h-3 rounded-full ${costPerMT < 1500 ? 'bg-green-500' : costPerMT < 2500 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${(costPerMT / maxCost) * 100}%` }} />
                              </div>
                              <span className="text-sm font-semibold text-gray-900 w-24 text-right">₹{costPerMT.toFixed(0)}/MT</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Plant Fulfillment Tab */}
                {activeTab === 'plants' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {results.plantFulfillment.map((plant, idx) => {
                        const statusColor = plant.fulfillment >= 100 ? 'green' : plant.fulfillment >= 80 ? 'yellow' : 'red';
                        return (
                          <div key={idx} className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md transition-shadow">
                            <div className="flex items-center justify-between mb-4">
                              <div className="flex items-center gap-3">
                                <div className="p-2 bg-gray-100 rounded-lg">
                                  <Factory className="w-5 h-5 text-gray-600" />
                                </div>
                                <span className="font-semibold text-gray-900">{plant.name}</span>
                              </div>
                              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusColor === 'green' ? 'bg-green-100 text-green-700' : statusColor === 'yellow' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                                {plant.fulfillment.toFixed(0)}%
                              </span>
                            </div>
                            <div className="space-y-3">
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-500">Demand</span>
                                <span className="font-medium">{(plant.demand || 0).toLocaleString()} MT</span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-500">Allocated</span>
                                <span className="font-medium text-green-600">{(plant.received || 0).toLocaleString()} MT</span>
                              </div>
                              <div className="w-full bg-gray-100 rounded-full h-2.5">
                                <div className={`h-2.5 rounded-full transition-all ${statusColor === 'green' ? 'bg-green-500' : statusColor === 'yellow' ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${Math.min(plant.fulfillment, 100)}%` }} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Plant Fulfillment Chart */}
                    {results.plantFulfillment.length > 0 && (
                      <div className="bg-gray-50 rounded-xl p-5">
                        <h4 className="text-sm font-semibold text-gray-900 mb-4">Demand vs Allocation Comparison</h4>
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart data={results.plantFulfillment} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                            <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={100} />
                            <Tooltip formatter={(value) => `${value.toLocaleString()} MT`} />
                            <Legend />
                            <Bar dataKey="demand" fill="#94A3B8" name="Demand" radius={[0, 4, 4, 0]} />
                            <Bar dataKey="received" fill="#10B981" name="Allocated" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>


            {/* Action Buttons */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Actions</h3>
                {optimizationResult?.isFallback && (
                  <span className="text-sm text-amber-600 bg-amber-50 px-3 py-1 rounded-lg">
                    ⚠️ Using estimated results
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={handleSaveDraft} className="flex items-center gap-2 px-5 py-2.5 border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors">
                  <Save className="w-5 h-5 text-gray-600" />
                  Save as Draft
                </button>
                <button onClick={handleSubmitForApproval} className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/25">
                  <Send className="w-5 h-5" />
                  Submit for Approval
                </button>
                <button onClick={() => navigate('/planner/what-if')} className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                  <Shuffle className="w-5 h-5 text-gray-600" />
                  What-If Analysis
                </button>

                {/* Export Dropdown */}
                <div className="relative" ref={exportMenuRef}>
                  <button
                    onClick={() => setShowExportMenu(!showExportMenu)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-purple-700 hover:to-indigo-700 transition-colors shadow-lg shadow-purple-500/25"
                  >
                    <Download className="w-5 h-5" />
                    Export
                    <ChevronDown className={`w-4 h-4 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
                  </button>

                  {showExportMenu && (
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl border border-gray-200 shadow-xl z-50 overflow-hidden">
                      <div className="p-2">
                        <p className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Export Options</p>

                        <button
                          onClick={() => {
                            generatePDFReport(results, settings, inputData);
                            toast.success('PDF report generated - use Print to save as PDF');
                            setShowExportMenu(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-purple-50 rounded-lg transition-colors group"
                        >
                          <div className="p-2 bg-purple-100 rounded-lg group-hover:bg-purple-200 transition-colors">
                            <FileText className="w-4 h-4 text-purple-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">PDF Report</p>
                            <p className="text-xs text-gray-500">Detailed report with charts</p>
                          </div>
                        </button>

                        <button
                          onClick={() => {
                            generateCSVExport(results, settings);
                            toast.success('CSV data exported successfully');
                            setShowExportMenu(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-green-50 rounded-lg transition-colors group"
                        >
                          <div className="p-2 bg-green-100 rounded-lg group-hover:bg-green-200 transition-colors">
                            <BarChart3 className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">CSV Data</p>
                            <p className="text-xs text-gray-500">Spreadsheet-ready data</p>
                          </div>
                        </button>

                        <button
                          onClick={() => {
                            handleExport('json');
                            setShowExportMenu(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-blue-50 rounded-lg transition-colors group"
                        >
                          <div className="p-2 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition-colors">
                            <FileText className="w-4 h-4 text-blue-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">JSON Export</p>
                            <p className="text-xs text-gray-500">Raw data for integration</p>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Info Box */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-5">
              <div className="flex items-start gap-4">
                <div className="p-2 bg-blue-100 rounded-xl">
                  <Info className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-blue-900 mb-1">How Optimization Works</h4>
                  <p className="text-sm text-blue-700">
                    The optimization engine uses Google OR-Tools to find the minimum-cost allocation of cargo from vessels to ports to plants.
                    It considers port capacities, plant demands, railway constraints, quality requirements, and sequential discharge rules
                    to generate the optimal logistics plan. The {OPTIMIZATION_MODES.find(m => m.value === settings.mode)?.label.toLowerCase()} mode
                    prioritizes {settings.mode === 'cost' ? 'minimizing total logistics cost' : settings.mode === 'time' ? 'fastest delivery times' : 'balancing cost and delivery time'}.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Route Detail Modal */}
      {selectedRoute && (
        <RouteDetailModal route={selectedRoute} onClose={() => setSelectedRoute(null)} />
      )}
    </div>
  );
};

export default Optimization;
