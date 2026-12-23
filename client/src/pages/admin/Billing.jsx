/**
 * Billing Page - With Actual Functionality
 * Manage subscription and billing information
 */

import { useState } from 'react';
import { CreditCard, Download, FileText, AlertCircle, Check, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

const Billing = () => {
  const [loading, setLoading] = useState(false);
  const [currentPlan] = useState({
    name: 'Enterprise',
    price: 999,
    billingCycle: 'monthly',
    users: 50,
    storage: '1TB',
    support: '24/7 Priority',
  });

  const [invoices] = useState([
    { id: 'INV-2024-11', date: '2024-11-01', amount: 999, status: 'paid' },
    { id: 'INV-2024-10', date: '2024-10-01', amount: 999, status: 'paid' },
    { id: 'INV-2024-09', date: '2024-09-01', amount: 999, status: 'paid' },
  ]);

  // Generate and download invoice PDF
  const handleDownloadInvoice = (invoice) => {
    setLoading(true);
    
    // Generate invoice content
    const invoiceContent = `
================================================================================
                           STEEL LOGISTICS PLATFORM
                              TAX INVOICE
================================================================================

Invoice Number: ${invoice.id}
Invoice Date: ${invoice.date}
Due Date: ${invoice.date}

--------------------------------------------------------------------------------
BILL TO:
Steel Logistics Enterprise Customer
Email: billing@steellogistics.com
--------------------------------------------------------------------------------

DESCRIPTION                                                    AMOUNT
--------------------------------------------------------------------------------
Enterprise Plan - Monthly Subscription                         ₹${invoice.amount}
  - Up to 50 users
  - 1TB Storage
  - 24/7 Priority Support
  - All Features Included

--------------------------------------------------------------------------------
                                              SUBTOTAL:        ₹${invoice.amount}
                                              GST (18%):       ₹${Math.round(invoice.amount * 0.18)}
                                              ---------------
                                              TOTAL:           ₹${Math.round(invoice.amount * 1.18)}
--------------------------------------------------------------------------------

Payment Status: ${invoice.status.toUpperCase()}
Payment Method: Credit Card ending in 4242

Thank you for your business!

================================================================================
Steel Logistics Platform | support@steellogistics.com | +91-XXX-XXX-XXXX
================================================================================
    `.trim();

    // Create and download file
    const blob = new Blob([invoiceContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${invoice.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    setLoading(false);
    toast.success(`Invoice ${invoice.id} downloaded`);
  };

  // Handle plan upgrade
  const handleUpgradePlan = () => {
    toast.success('Redirecting to plan selection...');
    // In production, this would open a modal or redirect to pricing page
    setTimeout(() => {
      toast.info('Contact sales@steellogistics.com for enterprise upgrades');
    }, 1000);
  };

  // Handle plan change
  const handleChangePlan = () => {
    toast.info('Contact support to change your plan');
  };

  // Handle payment method update
  const handleUpdatePayment = () => {
    toast.info('Payment method update will be available soon');
  };

  // Handle contact support
  const handleContactSupport = () => {
    window.location.href = 'mailto:billing@steellogistics.com?subject=Billing Support Request';
    toast.success('Opening email client...');
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Billing & Subscription</h1>
          <p className="text-gray-500 mt-1">Manage your subscription and billing information</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Current Plan */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Current Plan</h2>
                <span className="px-3 py-1 bg-green-100 text-green-800 text-sm font-medium rounded-full flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  Active
                </span>
              </div>

              <div className="border-l-4 border-blue-600 pl-4 mb-6">
                <h3 className="text-2xl font-bold text-gray-900">{currentPlan.name}</h3>
                <div className="flex items-baseline mt-2">
                  <span className="text-3xl font-bold text-gray-900">₹{currentPlan.price}</span>
                  <span className="text-gray-600 ml-2">/ {currentPlan.billingCycle}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-gray-600">Users</div>
                  <div className="text-xl font-semibold text-gray-900">{currentPlan.users}</div>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-gray-600">Storage</div>
                  <div className="text-xl font-semibold text-gray-900">{currentPlan.storage}</div>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-gray-600">Support</div>
                  <div className="text-xl font-semibold text-gray-900">{currentPlan.support}</div>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-gray-600">Next Billing</div>
                  <div className="text-xl font-semibold text-gray-900">Dec 1, 2024</div>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={handleUpgradePlan}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Upgrade Plan
                </button>
                <button
                  onClick={handleChangePlan}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Change Plan
                </button>
              </div>
            </div>

            {/* Billing History */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="p-6 border-b border-gray-100">
                <h2 className="text-lg font-semibold text-gray-900">Billing History</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Invoice</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {invoices.map((invoice) => (
                      <tr key={invoice.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-medium text-gray-900">{invoice.id}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{invoice.date}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">₹{invoice.amount}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800 capitalize">
                            {invoice.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                          <button
                            onClick={() => handleDownloadInvoice(invoice)}
                            disabled={loading}
                            className="text-blue-600 hover:text-blue-900 flex items-center gap-1 ml-auto"
                          >
                            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                            Download
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Payment Method & Usage */}
          <div className="lg:col-span-1 space-y-6">
            {/* Payment Method */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Payment Method</h2>
              <div className="border border-gray-200 rounded-lg p-4 mb-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <CreditCard className="w-8 h-8 text-blue-600" />
                    <div className="ml-3">
                      <div className="text-sm font-medium text-gray-900">•••• 4242</div>
                      <div className="text-xs text-gray-500">Expires 12/25</div>
                    </div>
                  </div>
                  <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded">Default</span>
                </div>
              </div>
              <button
                onClick={handleUpdatePayment}
                className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Update Payment Method
              </button>
            </div>

            {/* Usage Stats */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Usage This Month</h2>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">API Calls</span>
                    <span className="font-medium text-gray-900">45,230 / 100,000</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: '45%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Storage</span>
                    <span className="font-medium text-gray-900">650 GB / 1 TB</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-green-600 h-2 rounded-full" style={{ width: '65%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Active Users</span>
                    <span className="font-medium text-gray-900">38 / 50</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-purple-600 h-2 rounded-full" style={{ width: '76%' }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-blue-900 mb-1">Need Help?</h3>
                  <p className="text-sm text-blue-700 mb-3">
                    Contact our billing support team for assistance with your account.
                  </p>
                  <button
                    onClick={handleContactSupport}
                    className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                  >
                    Contact Support
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Billing;
