import { Inbox } from 'lucide-react';

const EmptyState = ({ 
  icon: Icon = Inbox,
  title = 'No data available',
  message = 'There is no data to display at the moment.',
  action 
}) => (
  <div className="text-center py-12 px-4">
    <Icon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
    <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
    <p className="text-gray-600 mb-6 max-w-md mx-auto">{message}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default EmptyState;
