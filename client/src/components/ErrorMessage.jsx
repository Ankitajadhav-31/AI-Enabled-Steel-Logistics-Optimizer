import { AlertTriangle, RefreshCw } from 'lucide-react';

const ErrorMessage = ({ error, onRetry }) => (
  <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center max-w-md mx-auto my-8">
    <AlertTriangle className="w-12 h-12 text-red-600 mx-auto mb-4" />
    <h3 className="text-lg font-semibold text-red-900 mb-2">Error Loading Data</h3>
    <p className="text-red-700 mb-4 text-sm">{error || 'Something went wrong. Please try again.'}</p>
    {onRetry && (
      <button 
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
      >
        <RefreshCw className="w-4 h-4" />
        Try Again
      </button>
    )}
  </div>
);

export default ErrorMessage;
