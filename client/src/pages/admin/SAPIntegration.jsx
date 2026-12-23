/**
 * SAP Integration Management
 * Configure and manage SAP OData/RFC connections for data import/export
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Database, Plus, RefreshCw, Play, Settings, CheckCircle, XCircle,
  Clock, AlertTriangle, Download, Upload, Trash2, Edit2, Eye, X,
  Server, Link, Key, Calendar, BarChart3, FileText, Zap
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CONNECTOR_TYPES = [
  { value: 'ODATA', label: 'SAP OData', icon: Link, color: 'blue' },
  { value: 'RFC', label: 'SAP RFC', icon: Server, color: 'purple' }
];

const AUTH_TYPES = [
  { value: 'BASIC', label: 'Basic Auth' },
  { value: 'OAUTH2', label: 'OAuth 2.0' },
  { value: 'API_KEY', label: 'API Key' }
];

const STATUS_CONFIG = {
  active: { color: 'bg-green-100 text-green-700', icon: CheckCircle },
  error: { color: 'bg-red-100 text-red-700', icon: XCircle },
  pending: { color: 'bg-yellow-100 text-yellow-700', icon: Clock }
};


// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color, subValue }) => (
  <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm">
    <div className="flex items-center gap-3">
      <div className={`p-3 rounded-xl bg-${color}-100`}>
        <Icon className={`w-5 h-5 text-${color}-600`} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm text-gray-500">{label}</p>
        {subValue && <p className="text-xs text-gray-400">{subValue}</p>}
      </div>
    </div>
  </div>
);

// ============ CONNECTOR CARD ============
const ConnectorCard = ({ connector, onTest, onEdit, onDelete, onImport, testing }) => {
  const TypeIcon = CONNECTOR_TYPES.find(t => t.value === connector.type)?.icon || Database;
  const typeColor = CONNECTOR_TYPES.find(t => t.value === connector.type)?.color || 'gray';
  const lastRun = connector.lastSuccessAt ? new Date(connector.lastSuccessAt).toLocaleString() : 'Never';

  return (
    <div className={`bg-white rounded-xl border ${connector.enabled ? 'border-gray-200' : 'border-gray-300 bg-gray-50'} p-5 hover:shadow-md transition-all`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl bg-${typeColor}-100`}>
            <TypeIcon className={`w-6 h-6 text-${typeColor}-600`} />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{connector.name}</h3>
            <p className="text-sm text-gray-500">{connector.type} • {connector.authType}</p>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${connector.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
          {connector.enabled ? 'Active' : 'Disabled'}
        </span>
      </div>

      <div className="space-y-2 mb-4 text-sm">
        <div className="flex items-center gap-2 text-gray-600">
          <Link className="w-4 h-4" />
          <span className="truncate">{connector.baseUrl}</span>
        </div>
        {connector.entitySet && (
          <div className="flex items-center gap-2 text-gray-600">
            <Database className="w-4 h-4" />
            <span>{connector.entitySet}</span>
          </div>
        )}
        {connector.scheduleCron && (
          <div className="flex items-center gap-2 text-gray-600">
            <Calendar className="w-4 h-4" />
            <span>Schedule: {connector.scheduleCron}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
        <div className="text-xs text-gray-500">
          <span>Last run: {lastRun}</span>
          {connector.successRate && <span className="ml-2">• {connector.successRate}% success</span>}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => onTest(connector)} disabled={testing} className="p-2 hover:bg-gray-100 rounded-lg" title="Test Connection">
            {testing ? <RefreshCw className="w-4 h-4 animate-spin text-blue-500" /> : <Zap className="w-4 h-4 text-blue-500" />}
          </button>
          <button onClick={() => onImport(connector)} className="p-2 hover:bg-green-50 rounded-lg" title="Run Import">
            <Play className="w-4 h-4 text-green-500" />
          </button>
          <button onClick={() => onEdit(connector)} className="p-2 hover:bg-gray-100 rounded-lg" title="Edit">
            <Edit2 className="w-4 h-4 text-gray-500" />
          </button>
          <button onClick={() => onDelete(connector)} className="p-2 hover:bg-red-50 rounded-lg" title="Delete">
            <Trash2 className="w-4 h-4 text-red-500" />
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ CONNECTOR FORM MODAL ============
const ConnectorFormModal = ({ connector, onClose, onSave, mappingProfiles }) => {
  const [formData, setFormData] = useState({
    name: connector?.name || '',
    type: connector?.type || 'ODATA',
    baseUrl: connector?.baseUrl || '',
    entitySet: connector?.entitySet || '',
    authType: connector?.authType || 'BASIC',
    credentials: {
      username: '',
      password: '',
      apiKey: '',
      clientId: '',
      clientSecret: '',
      tokenUrl: ''
    },
    mappingProfileId: connector?.mappingProfileId?._id || connector?.mappingProfileId || '',
    scheduleCron: connector?.scheduleCron || '',
    enabled: connector?.enabled ?? true,
    pullConfig: {
      incrementalField: connector?.pullConfig?.incrementalField || '',
      batchSize: connector?.pullConfig?.batchSize || 1000,
      timeout: connector?.pullConfig?.timeout || 30000
    },
    notes: connector?.notes || ''
  });
  const [saving, setSaving] = useState(false);

  const handleChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({ ...prev, [parent]: { ...prev[parent], [child]: value } }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.baseUrl || !formData.mappingProfileId) {
      toast.error('Please fill required fields');
      return;
    }
    setSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
        <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Database className="w-6 h-6" />
              <h2 className="text-xl font-bold">{connector ? 'Edit Connector' : 'New SAP Connector'}</h2>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[60vh] space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
              <input type="text" value={formData.name} onChange={(e) => handleChange('name', e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="SAP MM Connector" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
              <select value={formData.type} onChange={(e) => handleChange('type', e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                {CONNECTOR_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Base URL *</label>
            <input type="url" value={formData.baseUrl} onChange={(e) => handleChange('baseUrl', e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="https://sap-server.company.com/sap/opu/odata/sap/API_MATERIAL_BATCH" required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Entity Set</label>
              <input type="text" value={formData.entitySet} onChange={(e) => handleChange('entitySet', e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" placeholder="MaterialBatchSet" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Auth Type</label>
              <select value={formData.authType} onChange={(e) => handleChange('authType', e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                {AUTH_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>

          {formData.authType === 'BASIC' && (
            <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
                <input type="text" value={formData.credentials.username} onChange={(e) => handleChange('credentials.username', e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg" placeholder="SAP_USER" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input type="password" value={formData.credentials.password} onChange={(e) => handleChange('credentials.password', e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg" placeholder="••••••••" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mapping Profile *</label>
              <select value={formData.mappingProfileId} onChange={(e) => handleChange('mappingProfileId', e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" required>
                <option value="">Select profile...</option>
                {mappingProfiles?.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Schedule (Cron)</label>
              <input type="text" value={formData.scheduleCron} onChange={(e) => handleChange('scheduleCron', e.target.value)}
                className="w-full px-3 py-2 border rounded-lg" placeholder="0 2 * * * (daily at 2 AM)" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input type="checkbox" id="enabled" checked={formData.enabled} onChange={(e) => handleChange('enabled', e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded" />
            <label htmlFor="enabled" className="text-sm text-gray-700">Enabled</label>
          </div>
        </form>

        <div className="p-4 bg-gray-50 border-t flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg">Cancel</button>
          <button onClick={handleSubmit} disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
            {connector ? 'Update' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ INGESTION UPLOAD SECTION ============
const IngestionUploadSection = ({ connectors, mappingProfiles, onRefresh }) => {
  const [uploadMode, setUploadMode] = useState('file'); // 'file' or 'odata'
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedConnector, setSelectedConnector] = useState('');
  const [selectedProfile, setSelectedProfile] = useState('');
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [uploading, setUploading] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  // File upload handlers
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setUploadResult(null);
      setPreviewData(null);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      setSelectedFile(file);
      setUploadResult(null);
      setPreviewData(null);
    }
  };

  // Preview file upload
  const handlePreviewFile = async () => {
    if (!selectedFile || !selectedProfile) {
      toast.error('Please select a file and mapping profile');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('mappingProfileId', selectedProfile);

      const res = await api.post('/imports/preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setPreviewData(res.data);
      toast.success('Preview generated successfully');
    } catch (err) {
      toast.error('Preview failed: ' + (err.response?.data?.error || err.message));
    } finally {
      setUploading(false);
    }
  };

  // Upload and apply file
  const handleUploadFile = async () => {
    if (!selectedFile || !selectedProfile) {
      toast.error('Please select a file and mapping profile');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('mappingProfileId', selectedProfile);
      formData.append('previewOnly', 'false');

      const res = await api.post('/imports/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setUploadResult(res.data);
      toast.success(`Upload complete: ${res.data.created} created, ${res.data.updated} updated`);
      onRefresh();
    } catch (err) {
      toast.error('Upload failed: ' + (err.response?.data?.error || err.message));
    } finally {
      setUploading(false);
    }
  };

  // Pull from SAP OData
  const handlePullOData = async () => {
    if (!selectedConnector) {
      toast.error('Please select a SAP connector');
      return;
    }

    setPulling(true);
    try {
      const res = await api.post('/imports/sap/pull', {
        connectorId: selectedConnector,
        fromDate: dateRange.from || undefined,
        toDate: dateRange.to || undefined
      });

      setUploadResult(res.data);
      toast.success(`Pulled ${res.data.recordCount} records from SAP`);
      onRefresh();
    } catch (err) {
      toast.error('SAP pull failed: ' + (err.response?.data?.error || err.message));
    } finally {
      setPulling(false);
    }
  };

  const activeConnectors = connectors.filter(c => c.enabled && c.type === 'ODATA');

  return (
    <div className="space-y-6">
      {/* Mode Selector */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Data Ingestion Method</h3>
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => setUploadMode('file')}
            className={`p-4 border-2 rounded-xl text-left transition-all ${uploadMode === 'file'
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 hover:border-gray-300'
              }`}
          >
            <Upload className={`w-8 h-8 mb-2 ${uploadMode === 'file' ? 'text-blue-600' : 'text-gray-400'}`} />
            <h4 className="font-medium text-gray-900">File Upload</h4>
            <p className="text-sm text-gray-500 mt-1">Upload CSV or Excel files with mapping profiles</p>
          </button>
          <button
            onClick={() => setUploadMode('odata')}
            className={`p-4 border-2 rounded-xl text-left transition-all ${uploadMode === 'odata'
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 hover:border-gray-300'
              }`}
          >
            <Database className={`w-8 h-8 mb-2 ${uploadMode === 'odata' ? 'text-blue-600' : 'text-gray-400'}`} />
            <h4 className="font-medium text-gray-900">SAP OData Pull</h4>
            <p className="text-sm text-gray-500 mt-1">Pull data directly from SAP using OData REST API</p>
          </button>
        </div>
      </div>

      {/* File Upload Mode */}
      {uploadMode === 'file' && (
        <div className="bg-white rounded-xl border p-6 space-y-6">
          <div>
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Upload className="w-5 h-5 text-blue-600" />
              Upload Data File
            </h3>

            {/* Dropzone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${isDragging ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300'
                }`}
            >
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload-sap"
              />
              <label htmlFor="file-upload-sap" className="cursor-pointer">
                <FileSpreadsheet className={`w-12 h-12 mx-auto mb-4 ${isDragging ? 'text-blue-500' : 'text-gray-400'}`} />
                <p className="text-gray-600 font-medium mb-1">
                  {selectedFile ? selectedFile.name : 'Click to upload or drag and drop'}
                </p>
                <p className="text-sm text-gray-400">
                  {selectedFile
                    ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                    : 'CSV or Excel files (max 50MB)'}
                </p>
              </label>
            </div>
          </div>

          {/* Mapping Profile Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mapping Profile *
            </label>
            <select
              value={selectedProfile}
              onChange={(e) => setSelectedProfile(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select mapping profile...</option>
              {mappingProfiles.map(p => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.targetModel})
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Defines how source columns map to target fields
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handlePreviewFile}
              disabled={!selectedFile || !selectedProfile || uploading}
              className="flex-1 px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Eye className="w-4 h-4" />
              Preview
            </button>
            <button
              onClick={handleUploadFile}
              disabled={!selectedFile || !selectedProfile || uploading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {uploading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {uploading ? 'Uploading...' : 'Upload & Apply'}
            </button>
          </div>
        </div>
      )}

      {/* OData Pull Mode */}
      {uploadMode === 'odata' && (
        <div className="bg-white rounded-xl border p-6 space-y-6">
          <div>
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              Pull from SAP OData
            </h3>

            {activeConnectors.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed rounded-xl">
                <Database className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600 font-medium mb-1">No Active OData Connectors</p>
                <p className="text-sm text-gray-400">Create and enable a connector in the Connectors tab first</p>
              </div>
            ) : (
              <>
                {/* Connector Selection */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    SAP Connector *
                  </label>
                  <select
                    value={selectedConnector}
                    onChange={(e) => setSelectedConnector(e.target.value)}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select SAP connector...</option>
                    {activeConnectors.map(c => (
                      <option key={c.connectorId} value={c.connectorId}>
                        {c.name} - {c.entitySet || c.baseUrl}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date Range Filters */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      From Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={dateRange.from}
                      onChange={(e) => setDateRange(prev => ({ ...prev, from: e.target.value }))}
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      To Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={dateRange.to}
                      onChange={(e) => setDateRange(prev => ({ ...prev, to: e.target.value }))}
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Info Box */}
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4">
                  <div className="flex items-start gap-3">
                    <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-blue-800">
                      <p className="font-medium mb-1">OData Pull Information</p>
                      <ul className="list-disc list-inside space-y-1 text-blue-700">
                        <li>Data will be pulled using the configured OData endpoint</li>
                        <li>Mapping profile from connector config will be applied automatically</li>
                        <li>Leave dates empty to pull all available records</li>
                        <li>Incremental sync uses last successful pull timestamp if configured</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Pull Button */}
                <button
                  onClick={handlePullOData}
                  disabled={!selectedConnector || pulling}
                  className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
                >
                  {pulling ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                  {pulling ? 'Pulling from SAP...' : 'Pull Data from SAP'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Preview Results */}
      {previewData && (
        <div className="bg-white rounded-xl border p-6">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Eye className="w-5 h-5 text-blue-600" />
            Preview Results
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-4">
            <div className="p-3 sm:p-4 bg-gray-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-gray-900">{previewData.totalRows}</div>
              <div className="text-xs sm:text-sm text-gray-500">Total Rows</div>
            </div>
            <div className="p-3 sm:p-4 bg-green-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-green-600">{previewData.validCount}</div>
              <div className="text-xs sm:text-sm text-gray-500">Valid</div>
            </div>
            <div className="p-3 sm:p-4 bg-red-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-red-600">{previewData.invalidCount}</div>
              <div className="text-xs sm:text-sm text-gray-500">Invalid</div>
            </div>
            <div className="p-3 sm:p-4 bg-blue-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-blue-600">
                {previewData.validCount > 0 ? Math.round((previewData.validCount / previewData.totalRows) * 100) : 0}%
              </div>
              <div className="text-xs sm:text-sm text-gray-500">Success Rate</div>
            </div>
          </div>

          {previewData.previewRows && previewData.previewRows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Row</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Data Preview</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {previewData.previewRows.slice(0, 5).map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-gray-600">{item.rowNumber}</td>
                      <td className="px-3 py-2">
                        <pre className="text-xs text-gray-700 overflow-x-auto">
                          {JSON.stringify(item.row, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {previewData.errors && previewData.errors.length > 0 && (
            <div className="mt-4">
              <h4 className="font-medium text-red-600 mb-2">Validation Errors</h4>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {previewData.errors.slice(0, 10).map((err, idx) => (
                  <div key={idx} className="text-xs text-red-600 p-2 bg-red-50 rounded">
                    Row {err.row}: {err.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload Results */}
      {uploadResult && (
        <div className="bg-white rounded-xl border p-6">
          <h3 className="font-semibold text-green-600 mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5" />
            {uploadMode === 'file' ? 'Upload Complete' : 'SAP Pull Complete'}
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-3 sm:p-4 bg-gray-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-gray-900">
                {uploadResult.totalRows || uploadResult.recordCount || 0}
              </div>
              <div className="text-xs sm:text-sm text-gray-500">Total Records</div>
            </div>
            <div className="p-3 sm:p-4 bg-green-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-green-600">{uploadResult.created || 0}</div>
              <div className="text-xs sm:text-sm text-gray-500">Created</div>
            </div>
            <div className="p-3 sm:p-4 bg-blue-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-blue-600">{uploadResult.updated || 0}</div>
              <div className="text-xs sm:text-sm text-gray-500">Updated</div>
            </div>
            <div className="p-3 sm:p-4 bg-yellow-50 rounded-lg text-center">
              <div className="text-xl sm:text-2xl font-bold text-yellow-600">{uploadResult.skipped || 0}</div>
              <div className="text-xs sm:text-sm text-gray-500">Skipped</div>
            </div>
          </div>

          {uploadResult.importId && (
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600">
                Import ID: <span className="font-mono font-medium">{uploadResult.importId}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============ IMPORT HISTORY TABLE ============
const ImportHistoryTable = ({ history, loading }) => {
  if (loading) return <div className="p-8 text-center"><RefreshCw className="w-8 h-8 animate-spin mx-auto text-gray-400" /></div>;
  if (!history?.length) return <div className="p-8 text-center text-gray-500">No import history</div>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Time</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Event</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Message</th>
            <th className="px-4 py-3 text-center font-medium text-gray-600">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {history.map((item, idx) => (
            <tr key={idx} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-gray-600">{new Date(item.timestamp).toLocaleString()}</td>
              <td className="px-4 py-3 font-medium text-gray-900">{item.eventType}</td>
              <td className="px-4 py-3 text-gray-600 truncate max-w-xs">{item.message}</td>
              <td className="px-4 py-3 text-center">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${item.level === 'SUCCESS' ? 'bg-green-100 text-green-700' :
                  item.level === 'ERROR' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                  }`}>{item.level}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const SAPIntegration = () => {
  const [connectors, setConnectors] = useState([]);
  const [history, setHistory] = useState([]);
  const [mappingProfiles, setMappingProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [testingId, setTestingId] = useState(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedConnector, setSelectedConnector] = useState(null);
  const [activeTab, setActiveTab] = useState('connectors');

  // Load data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [connectorsRes, profilesRes] = await Promise.all([
        api.get('/sap/connectors'),
        api.get('/imports/mapping-profiles').catch(() => ({ data: { data: [] } }))
      ]);
      setConnectors(connectorsRes.data?.data || []);
      setMappingProfiles(profilesRes.data?.data || []);
    } catch (err) {
      console.error('Load error:', err);
      toast.error('Failed to load SAP connectors');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/sap/import/history?limit=50');
      setHistory(res.data?.data || []);
    } catch (err) {
      console.error('History error:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { if (activeTab === 'history') loadHistory(); }, [activeTab, loadHistory]);

  // Handlers
  const handleTestConnection = async (connector) => {
    setTestingId(connector.connectorId);
    try {
      const res = await api.post(`/sap/connectors/${connector.connectorId}/test`);
      if (res.data?.data?.success) {
        toast.success('Connection successful!');
      } else {
        toast.error(res.data?.data?.message || 'Connection failed');
      }
    } catch (err) {
      toast.error('Connection test failed');
    } finally {
      setTestingId(null);
    }
  };

  const handleRunImport = async (connector) => {
    try {
      toast.loading('Running import...', { id: 'import' });
      const res = await api.post(`/sap/import/${connector.connectorId}`, { preview: false });
      toast.success(`Imported ${res.data?.sapRecords || 0} records`, { id: 'import' });
      loadData();
      loadHistory();
    } catch (err) {
      toast.error('Import failed: ' + (err.response?.data?.error || err.message), { id: 'import' });
    }
  };

  const handleSaveConnector = async (formData) => {
    if (selectedConnector) {
      await api.put(`/sap/connectors/${selectedConnector.connectorId}`, formData);
      toast.success('Connector updated');
    } else {
      await api.post('/sap/connectors', formData);
      toast.success('Connector created');
    }
    loadData();
  };

  const handleDeleteConnector = async (connector) => {
    if (!window.confirm(`Delete connector "${connector.name}"?`)) return;
    try {
      await api.delete(`/sap/connectors/${connector.connectorId}`);
      toast.success('Connector deleted');
      loadData();
    } catch (err) {
      toast.error('Delete failed');
    }
  };

  // Stats
  const stats = {
    total: connectors.length,
    active: connectors.filter(c => c.enabled).length,
    scheduled: connectors.filter(c => c.scheduleCron).length,
    recentSuccess: history.filter(h => h.level === 'SUCCESS').length
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <RefreshCw className="w-12 h-12 text-blue-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="p-2 sm:p-3 bg-blue-100 rounded-xl flex-shrink-0">
                <Database className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">SAP Integration</h1>
                <p className="text-sm text-gray-500 truncate">Manage SAP OData/RFC connections</p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <button onClick={loadData} className="p-2 hover:bg-gray-100 rounded-lg flex-shrink-0">
                <RefreshCw className="w-5 h-5 text-gray-600" />
              </button>
              <button onClick={() => { setSelectedConnector(null); setShowFormModal(true); }}
                className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 flex items-center gap-2 text-sm sm:text-base whitespace-nowrap">
                <Plus className="w-4 h-4 sm:w-5 sm:h-5" /> <span className="hidden xs:inline">Add</span> Connector
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
          <StatCard icon={Database} label="Total Connectors" value={stats.total} color="blue" />
          <StatCard icon={CheckCircle} label="Active" value={stats.active} color="green" />
          <StatCard icon={Calendar} label="Scheduled" value={stats.scheduled} color="purple" />
          <StatCard icon={BarChart3} label="Recent Success" value={stats.recentSuccess} color="teal" />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {['connectors', 'ingestion', 'history', 'export'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg font-medium capitalize ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        {activeTab === 'connectors' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {connectors.length === 0 ? (
              <div className="col-span-full bg-white rounded-xl p-12 text-center border">
                <Database className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No SAP Connectors</h3>
                <p className="text-gray-500 mb-4">Create your first SAP connection to start importing data</p>
                <button onClick={() => { setSelectedConnector(null); setShowFormModal(true); }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 inline-flex items-center gap-2">
                  <Plus className="w-5 h-5" /> Add Connector
                </button>
              </div>
            ) : (
              connectors.map(connector => (
                <ConnectorCard key={connector.connectorId} connector={connector}
                  onTest={handleTestConnection} onEdit={(c) => { setSelectedConnector(c); setShowFormModal(true); }}
                  onDelete={handleDeleteConnector} onImport={handleRunImport} testing={testingId === connector.connectorId} />
              ))
            )}
          </div>
        )}

        {activeTab === 'ingestion' && <IngestionUploadSection connectors={connectors} mappingProfiles={mappingProfiles} onRefresh={loadData} />}

        {activeTab === 'history' && (
          <div className="bg-white rounded-xl border overflow-hidden">
            <div className="p-4 border-b bg-gray-50">
              <h3 className="font-semibold text-gray-900">Import History</h3>
            </div>
            <ImportHistoryTable history={history} loading={historyLoading} />
          </div>
        )}

        {activeTab === 'export' && (
          <div className="bg-white rounded-xl border p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Export to SAP</h3>
            <div className="grid grid-cols-2 gap-4">
              <button className="p-4 border rounded-xl hover:bg-gray-50 text-left">
                <Upload className="w-8 h-8 text-blue-500 mb-2" />
                <h4 className="font-medium text-gray-900">Export Plan</h4>
                <p className="text-sm text-gray-500">Export optimization plan to SAP IDoc format</p>
              </button>
              <button className="p-4 border rounded-xl hover:bg-gray-50 text-left">
                <FileText className="w-8 h-8 text-green-500 mb-2" />
                <h4 className="font-medium text-gray-900">Export Dispatch</h4>
                <p className="text-sm text-gray-500">Export dispatch instructions to SAP</p>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showFormModal && (
        <ConnectorFormModal
          connector={selectedConnector}
          onClose={() => { setShowFormModal(false); setSelectedConnector(null); }}
          onSave={handleSaveConnector}
          mappingProfiles={mappingProfiles}
        />
      )}
    </div>
  );
};

export default SAPIntegration;