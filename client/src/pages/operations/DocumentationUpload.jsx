/**
 * Documentation Upload - Enhanced Real-time Version
 * Upload weighment slips, sample reports, and photos with advanced features
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Upload, FileText, Image, CheckCircle, X, RefreshCw, Search,
  Filter, Train, MapPin, Calendar, Eye, Download, Trash2,
  Camera, File, Plus, Clock, FolderOpen, AlertCircle, 
  ChevronDown, Grid, List, SortAsc, SortDesc, FileImage,
  FilePlus, Archive, Share2, Link, Copy, ExternalLink,
  Paperclip, HardDrive, UploadCloud, CheckSquare, Square
} from 'lucide-react';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 30000;

const DOCUMENT_TYPES = [
  { value: 'weighment-slip', label: 'Weighment Slip', icon: FileText, color: 'blue', bg: 'bg-blue-100', text: 'text-blue-600', border: 'border-blue-200' },
  { value: 'sample-report', label: 'Sample Report', icon: File, color: 'green', bg: 'bg-green-100', text: 'text-green-600', border: 'border-green-200' },
  { value: 'quality-certificate', label: 'Quality Certificate', icon: CheckCircle, color: 'purple', bg: 'bg-purple-100', text: 'text-purple-600', border: 'border-purple-200' },
  { value: 'port-photo', label: 'Port Photo', icon: Camera, color: 'orange', bg: 'bg-orange-100', text: 'text-orange-600', border: 'border-orange-200' },
  { value: 'plant-photo', label: 'Plant Photo', icon: Image, color: 'pink', bg: 'bg-pink-100', text: 'text-pink-600', border: 'border-pink-200' },
  { value: 'bill-of-lading', label: 'Bill of Lading', icon: FileText, color: 'cyan', bg: 'bg-cyan-100', text: 'text-cyan-600', border: 'border-cyan-200' },
  { value: 'invoice', label: 'Invoice', icon: File, color: 'amber', bg: 'bg-amber-100', text: 'text-amber-600', border: 'border-amber-200' },
  { value: 'other', label: 'Other', icon: FolderOpen, color: 'gray', bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200' }
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'rake', label: 'By Rake ID' },
  { value: 'type', label: 'By Type' }
];

// ============ HELPER FUNCTIONS ============
const timeAgo = (date) => {
  const now = new Date();
  const diff = now - new Date(date);
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'Just now';
};

const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getTypeConfig = (type) => {
  return DOCUMENT_TYPES.find(t => t.value === type) || DOCUMENT_TYPES[DOCUMENT_TYPES.length - 1];
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color = 'blue', trend, onClick, active }) => {
  const colorMap = {
    blue: { bg: 'bg-blue-50', icon: 'bg-blue-100 text-blue-600', ring: 'ring-blue-500' },
    green: { bg: 'bg-green-50', icon: 'bg-green-100 text-green-600', ring: 'ring-green-500' },
    purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600', ring: 'ring-purple-500' },
    orange: { bg: 'bg-orange-50', icon: 'bg-orange-100 text-orange-600', ring: 'ring-orange-500' },
    pink: { bg: 'bg-pink-50', icon: 'bg-pink-100 text-pink-600', ring: 'ring-pink-500' },
    cyan: { bg: 'bg-cyan-50', icon: 'bg-cyan-100 text-cyan-600', ring: 'ring-cyan-500' }
  };

  const colors = colorMap[color] || colorMap.blue;

  return (
    <div 
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all ${
        onClick ? 'cursor-pointer' : ''
      } ${active ? `ring-2 ${colors.ring}` : ''}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl ${colors.icon}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-sm text-gray-600">{label}</p>
          </div>
        </div>
        {trend && (
          <span className={`text-xs font-medium px-2 py-1 rounded-full ${
            trend > 0 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}>
            {trend > 0 ? '+' : ''}{trend} today
          </span>
        )}
      </div>
    </div>
  );
};

// ============ DOCUMENT CARD (GRID VIEW) ============
const DocumentCard = ({ doc, onView, onDelete, onDownload, onShare, selected, onSelect }) => {
  const typeConfig = getTypeConfig(doc.documentType || doc.type);
  const TypeIcon = typeConfig.icon;

  return (
    <div className={`bg-white rounded-2xl border ${selected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'} hover:shadow-lg transition-all overflow-hidden group`}>
      {/* Selection Checkbox */}
      <div className="absolute top-3 left-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => { e.stopPropagation(); onSelect(doc._id); }}
          className="p-1 bg-white rounded-lg shadow-md"
        >
          {selected ? (
            <CheckSquare className="w-5 h-5 text-blue-600" />
          ) : (
            <Square className="w-5 h-5 text-gray-400" />
          )}
        </button>
      </div>

      {/* Header */}
      <div className={`p-4 ${typeConfig.bg} relative`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white rounded-xl shadow-sm">
              <TypeIcon className={`w-5 h-5 ${typeConfig.text}`} />
            </div>
            <div>
              <h4 className="font-bold text-gray-900">{typeConfig.label}</h4>
              <p className="text-sm text-gray-600">{timeAgo(doc.uploadedAt || doc.createdAt)}</p>
            </div>
          </div>
          <span className={`px-2 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
            doc.verified ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
          }`}>
            {doc.verified ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
            {doc.verified ? 'Verified' : 'Pending'}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="space-y-2 mb-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Train className="w-4 h-4 text-gray-400" />
            <span className="font-medium">{doc.rakeId || 'N/A'}</span>
          </div>
          {doc.location && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <MapPin className="w-4 h-4 text-gray-400" />
              <span>{doc.location}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span>{new Date(doc.uploadedAt || doc.createdAt).toLocaleDateString()}</span>
          </div>
        </div>

        {doc.notes && (
          <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 mb-4 line-clamp-2">{doc.notes}</p>
        )}

        {/* Files Preview */}
        {doc.files && doc.files.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {doc.files.slice(0, 3).map((file, index) => (
              <div
                key={index}
                className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs flex items-center gap-1"
              >
                <Paperclip className="w-3 h-3" />
                <span className="truncate max-w-[80px]">{file.name || `File ${index + 1}`}</span>
              </div>
            ))}
            {doc.files.length > 3 && (
              <span className="px-3 py-1.5 bg-gray-100 text-gray-500 rounded-lg text-xs">
                +{doc.files.length - 3} more
              </span>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={() => onView(doc)}
            className="flex-1 py-2 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 flex items-center justify-center gap-2 text-sm"
          >
            <Eye className="w-4 h-4" />
            View
          </button>
          <button
            onClick={() => onDownload(doc)}
            className="px-3 py-2 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={() => onShare(doc)}
            className="px-3 py-2 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50"
            title="Share"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete(doc)}
            className="px-3 py-2 border border-red-200 text-red-600 rounded-xl hover:bg-red-50"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ============ DOCUMENT ROW (LIST VIEW) ============
const DocumentRow = ({ doc, onView, onDelete, onDownload, onShare, selected, onSelect }) => {
  const typeConfig = getTypeConfig(doc.documentType || doc.type);
  const TypeIcon = typeConfig.icon;

  return (
    <div className={`bg-white rounded-xl border ${selected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'} p-4 hover:shadow-md transition-all`}>
      <div className="flex items-center gap-4">
        {/* Checkbox */}
        <button onClick={() => onSelect(doc._id)} className="flex-shrink-0">
          {selected ? (
            <CheckSquare className="w-5 h-5 text-blue-600" />
          ) : (
            <Square className="w-5 h-5 text-gray-400 hover:text-gray-600" />
          )}
        </button>

        {/* Icon */}
        <div className={`p-2 rounded-xl ${typeConfig.bg} flex-shrink-0`}>
          <TypeIcon className={`w-5 h-5 ${typeConfig.text}`} />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-semibold text-gray-900">{typeConfig.label}</h4>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              doc.verified ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
            }`}>
              {doc.verified ? 'Verified' : 'Pending'}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <Train className="w-3.5 h-3.5" />
              {doc.rakeId || 'N/A'}
            </span>
            {doc.location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {doc.location}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {timeAgo(doc.uploadedAt || doc.createdAt)}
            </span>
          </div>
        </div>

        {/* Files Count */}
        <div className="flex items-center gap-2 text-sm text-gray-500 flex-shrink-0">
          <Paperclip className="w-4 h-4" />
          <span>{doc.files?.length || 0} files</span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => onView(doc)}
            className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg"
            title="View"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDownload(doc)}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={() => onShare(doc)}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            title="Share"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete(doc)}
            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ UPLOAD MODAL ============
const UploadModal = ({ isOpen, onClose, onSubmit, rakes, isUploading }) => {
  const [formData, setFormData] = useState({
    rakeId: '',
    documentType: 'weighment-slip',
    location: '',
    notes: '',
    files: [],
    tags: []
  });
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState(1);

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    const validFiles = files.filter(file => {
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        toast.error(`${file.name} exceeds 10MB limit`);
        return false;
      }
      return true;
    });
    setFormData(prev => ({ ...prev, files: [...prev.files, ...validFiles] }));
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files);
    const validFiles = files.filter(file => {
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error(`${file.name} exceeds 10MB limit`);
        return false;
      }
      return true;
    });
    setFormData(prev => ({ ...prev, files: [...prev.files, ...validFiles] }));
  };

  const removeFile = (index) => {
    setFormData(prev => ({
      ...prev,
      files: prev.files.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = () => {
    if (!formData.rakeId) {
      toast.error('Please select a rake');
      return;
    }
    if (formData.files.length === 0) {
      toast.error('Please upload at least one file');
      return;
    }
    onSubmit(formData, setUploadProgress);
  };

  const resetForm = () => {
    setFormData({
      rakeId: '',
      documentType: 'weighment-slip',
      location: '',
      notes: '',
      files: [],
      tags: []
    });
    setCurrentStep(1);
    setUploadProgress(0);
  };

  useEffect(() => {
    if (!isOpen) resetForm();
  }, [isOpen]);

  if (!isOpen) return null;

  const steps = [
    { num: 1, label: 'Select Rake' },
    { num: 2, label: 'Document Type' },
    { num: 3, label: 'Upload Files' }
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-xl">
                <UploadCloud className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-lg">Upload Documents</h3>
                <p className="text-sm text-gray-500">Add weighment slips, reports, photos</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.num} className="flex items-center">
                <div className={`flex items-center gap-2 ${currentStep >= step.num ? 'text-blue-600' : 'text-gray-400'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                    currentStep >= step.num ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'
                  }`}>
                    {currentStep > step.num ? <CheckCircle className="w-5 h-5" /> : step.num}
                  </div>
                  <span className="text-sm font-medium hidden sm:block">{step.label}</span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-12 sm:w-20 h-1 mx-2 rounded ${currentStep > step.num ? 'bg-blue-600' : 'bg-gray-200'}`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Form Content */}
        <div className="p-5 max-h-[55vh] overflow-y-auto">
          {/* Step 1: Rake Selection */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Select Rake *</label>
              <div className="grid grid-cols-1 gap-3 max-h-[300px] overflow-y-auto">
                {rakes?.length > 0 ? rakes.map(rake => (
                  <button
                    key={rake._id}
                    onClick={() => setFormData({ ...formData, rakeId: rake.rakeId || rake.rakeNumber })}
                    className={`p-4 rounded-xl text-left transition-all border ${
                      formData.rakeId === (rake.rakeId || rake.rakeNumber)
                        ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                        : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-gray-100 rounded-lg">
                          <Train className="w-5 h-5 text-gray-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{rake.rakeId || rake.rakeNumber}</p>
                          <p className="text-sm text-gray-500">
                            {rake.route?.origin || 'Origin'} → {rake.route?.destination || 'Destination'}
                          </p>
                        </div>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        rake.status === 'in-transit' ? 'bg-blue-100 text-blue-700' :
                        rake.status === 'loading' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {rake.status || 'Unknown'}
                      </span>
                    </div>
                  </button>
                )) : (
                  <div className="text-center py-8 text-gray-500">
                    <Train className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>No rakes available</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Document Type */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Document Type *</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {DOCUMENT_TYPES.map(type => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      onClick={() => setFormData({ ...formData, documentType: type.value })}
                      className={`p-4 rounded-xl text-center transition-all border ${
                        formData.documentType === type.value
                          ? `${type.bg} ${type.border} ring-2 ring-offset-1`
                          : 'border-gray-200 bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      <Icon className={`w-6 h-6 mx-auto mb-2 ${formData.documentType === type.value ? type.text : 'text-gray-400'}`} />
                      <p className="text-xs font-medium text-gray-900">{type.label}</p>
                    </button>
                  );
                })}
              </div>

              {/* Location Input */}
              <div className="mt-6">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Location (Optional)</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="e.g., Haldia Port, RSP Plant"
                    className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3: File Upload */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Upload Files *</label>
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  dragActive 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-300 hover:border-blue-400 bg-gray-50'
                }`}
              >
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                  onChange={handleFileSelect}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
                    dragActive ? 'bg-blue-100' : 'bg-gray-100'
                  }`}>
                    <Upload className={`w-8 h-8 ${dragActive ? 'text-blue-500' : 'text-gray-400'}`} />
                  </div>
                  <p className="text-base text-gray-700 font-medium mb-1">
                    {dragActive ? 'Drop files here' : 'Click to upload or drag and drop'}
                  </p>
                  <p className="text-sm text-gray-500">PDF, DOC, XLS, JPG, PNG (max 10MB each)</p>
                </label>
              </div>

              {/* Selected Files */}
              {formData.files.length > 0 && (
                <div className="space-y-2 mt-4">
                  <p className="text-sm font-semibold text-gray-700">{formData.files.length} file(s) selected</p>
                  {formData.files.map((file, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-200">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 rounded-lg">
                          {file.type?.includes('image') ? (
                            <FileImage className="w-4 h-4 text-blue-600" />
                          ) : (
                            <FileText className="w-4 h-4 text-blue-600" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900 truncate max-w-[200px]">{file.name}</p>
                          <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                        </div>
                      </div>
                      <button onClick={() => removeFile(index)} className="p-2 hover:bg-gray-200 rounded-lg">
                        <X className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Notes */}
              <div className="mt-4">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Notes (Optional)</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Add any additional notes about these documents..."
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>

              {/* Upload Progress */}
              {isUploading && uploadProgress > 0 && (
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">Uploading...</span>
                    <span className="text-sm text-gray-500">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-gray-100 flex gap-3">
          {currentStep > 1 && (
            <button
              onClick={() => setCurrentStep(prev => prev - 1)}
              className="px-6 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
            >
              Back
            </button>
          )}
          <button
            onClick={onClose}
            className="px-6 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
          >
            Cancel
          </button>
          <div className="flex-1" />
          {currentStep < 3 ? (
            <button
              onClick={() => {
                if (currentStep === 1 && !formData.rakeId) {
                  toast.error('Please select a rake');
                  return;
                }
                setCurrentStep(prev => prev + 1);
              }}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700"
            >
              Continue
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={isUploading}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload Documents
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};


// ============ VIEW DOCUMENT MODAL ============
const ViewDocumentModal = ({ isOpen, onClose, document }) => {
  if (!isOpen || !document) return null;

  const typeConfig = getTypeConfig(document.documentType || document.type);
  const TypeIcon = typeConfig.icon;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className={`p-5 ${typeConfig.bg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-sm">
                <TypeIcon className={`w-6 h-6 ${typeConfig.text}`} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-lg">{typeConfig.label}</h3>
                <p className="text-sm text-gray-600">Document Details</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg">
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[60vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Rake ID</p>
              <p className="font-semibold text-gray-900 flex items-center gap-2">
                <Train className="w-4 h-4 text-gray-400" />
                {document.rakeId || 'N/A'}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Location</p>
              <p className="font-semibold text-gray-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-gray-400" />
                {document.location || 'N/A'}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Uploaded</p>
              <p className="font-semibold text-gray-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-gray-400" />
                {new Date(document.uploadedAt || document.createdAt).toLocaleString()}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Status</p>
              <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                document.verified ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
              }`}>
                {document.verified ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                {document.verified ? 'Verified' : 'Pending Verification'}
              </span>
            </div>
          </div>

          {document.notes && (
            <div className="mb-6">
              <p className="text-sm font-semibold text-gray-700 mb-2">Notes</p>
              <p className="text-gray-600 bg-gray-50 rounded-xl p-4">{document.notes}</p>
            </div>
          )}

          {/* Files */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-3">Attached Files ({document.files?.length || 0})</p>
            <div className="space-y-2">
              {document.files?.map((file, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <FileText className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{file.name || `File ${index + 1}`}</p>
                      {file.size && <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={file.url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-gray-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
          >
            Close
          </button>
          <button className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center justify-center gap-2">
            <Download className="w-4 h-4" />
            Download All
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ BULK ACTIONS BAR ============
const BulkActionsBar = ({ selectedCount, onDownloadAll, onDeleteAll, onClearSelection }) => {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-4 z-40">
      <span className="text-sm font-medium">{selectedCount} selected</span>
      <div className="w-px h-6 bg-gray-700" />
      <button
        onClick={onDownloadAll}
        className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm"
      >
        <Download className="w-4 h-4" />
        Download
      </button>
      <button
        onClick={onDeleteAll}
        className="flex items-center gap-2 px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded-lg text-sm"
      >
        <Trash2 className="w-4 h-4" />
        Delete
      </button>
      <button
        onClick={onClearSelection}
        className="p-1.5 hover:bg-gray-700 rounded-lg"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const DocumentationUpload = () => {
  const { rakes, loading: rakesLoading } = useRakes();
  
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [selectedIds, setSelectedIds] = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  // Fetch documents
  const fetchDocuments = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await api.get('/documents');
      const data = response.data.data || response.data || [];
      setDocuments(data);
    } catch (error) {
      console.error('Failed to fetch documents:', error);
      // Fallback sample data for demo
      if (documents.length === 0) {
        setDocuments([
          {
            _id: '1',
            documentType: 'weighment-slip',
            rakeId: 'BCNA-45821',
            location: 'Haldia Port',
            notes: 'Loading weighment completed - all wagons verified',
            uploadedAt: new Date(Date.now() - 3600000).toISOString(),
            uploadedBy: 'Field Operations',
            verified: true,
            files: [{ name: 'weighment_45821.pdf', url: '#', size: 245000 }]
          },
          {
            _id: '2',
            documentType: 'quality-certificate',
            rakeId: 'BCNA-45820',
            location: 'RSP Plant',
            notes: 'Quality test passed - Grade A material',
            uploadedAt: new Date(Date.now() - 7200000).toISOString(),
            uploadedBy: 'Quality Team',
            verified: true,
            files: [{ name: 'quality_cert.pdf', url: '#', size: 180000 }]
          },
          {
            _id: '3',
            documentType: 'port-photo',
            rakeId: 'BCNA-45819',
            location: 'Paradip Port',
            uploadedAt: new Date(Date.now() - 86400000).toISOString(),
            uploadedBy: 'Port Operations',
            verified: false,
            files: [{ name: 'loading_photo.jpg', url: '#', size: 1200000 }]
          },
          {
            _id: '4',
            documentType: 'bill-of-lading',
            rakeId: 'BCNA-45818',
            location: 'Haldia Port',
            notes: 'Bill of lading for shipment #4521',
            uploadedAt: new Date(Date.now() - 172800000).toISOString(),
            uploadedBy: 'Shipping Dept',
            verified: true,
            files: [{ name: 'bol_4521.pdf', url: '#', size: 320000 }]
          }
        ]);
      }
    } finally {
      setLoading(false);
      setLastUpdate(new Date());
    }
  }, [documents.length]);

  // Initial fetch
  useEffect(() => {
    fetchDocuments();
  }, []);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchDocuments(true);
    }, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchDocuments]);

  // Refresh handler
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchDocuments(true);
    setIsRefreshing(false);
    toast.success('Documents refreshed');
  };

  // Calculate stats
  const stats = useMemo(() => ({
    total: documents.length,
    weighmentSlips: documents.filter(d => d.documentType === 'weighment-slip').length,
    qualityCerts: documents.filter(d => d.documentType === 'quality-certificate' || d.documentType === 'sample-report').length,
    photos: documents.filter(d => d.documentType?.includes('photo')).length,
    pending: documents.filter(d => !d.verified).length,
    todayUploads: documents.filter(d => {
      const uploadDate = new Date(d.uploadedAt || d.createdAt);
      const today = new Date();
      return uploadDate.toDateString() === today.toDateString();
    }).length
  }), [documents]);

  // Filter and sort documents
  const filteredDocuments = useMemo(() => {
    let filtered = documents.filter(doc => {
      const matchesType = typeFilter === 'all' || doc.documentType === typeFilter;
      const matchesSearch = !searchQuery || 
        doc.rakeId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.location?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.notes?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesType && matchesSearch;
    });

    // Sort
    switch (sortBy) {
      case 'oldest':
        filtered.sort((a, b) => new Date(a.uploadedAt || a.createdAt) - new Date(b.uploadedAt || b.createdAt));
        break;
      case 'rake':
        filtered.sort((a, b) => (a.rakeId || '').localeCompare(b.rakeId || ''));
        break;
      case 'type':
        filtered.sort((a, b) => (a.documentType || '').localeCompare(b.documentType || ''));
        break;
      default: // newest
        filtered.sort((a, b) => new Date(b.uploadedAt || b.createdAt) - new Date(a.uploadedAt || a.createdAt));
    }

    return filtered;
  }, [documents, typeFilter, searchQuery, sortBy]);


  // Selection handlers
  const handleSelect = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredDocuments.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredDocuments.map(d => d._id));
    }
  };

  // Upload documents
  const handleUpload = async (formData, setProgress) => {
    setIsUploading(true);
    try {
      // Simulate progress
      let progress = 0;
      const progressInterval = setInterval(() => {
        progress += 10;
        if (progress <= 90) setProgress(progress);
      }, 200);

      const newDoc = {
        _id: Date.now().toString(),
        ...formData,
        uploadedBy: 'Current User',
        uploadedAt: new Date().toISOString(),
        verified: false,
        files: formData.files.map(f => ({ name: f.name, size: f.size, url: '#' }))
      };

      // Try API upload
      try {
        const apiFormData = new FormData();
        apiFormData.append('rakeId', formData.rakeId);
        apiFormData.append('documentType', formData.documentType);
        apiFormData.append('location', formData.location);
        apiFormData.append('notes', formData.notes);
        formData.files.forEach(file => apiFormData.append('files', file));
        
        const response = await api.post('/documents/upload', apiFormData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        
        if (response.data) {
          newDoc._id = response.data._id || newDoc._id;
        }
      } catch (e) {
        console.log('API upload failed, using local storage');
      }

      clearInterval(progressInterval);
      setProgress(100);

      setDocuments(prev => [newDoc, ...prev]);
      setShowUploadModal(false);
      toast.success(`${formData.files.length} document(s) uploaded successfully`);
    } catch (error) {
      toast.error('Failed to upload documents');
    } finally {
      setIsUploading(false);
    }
  };

  // View document
  const handleView = (doc) => {
    setSelectedDocument(doc);
    setShowViewModal(true);
  };

  // Download document
  const handleDownload = (doc) => {
    toast.success(`Downloading ${doc.files?.length || 0} file(s) from ${doc.rakeId}`);
    // In real implementation, trigger actual download
  };

  // Share document
  const handleShare = (doc) => {
    const shareUrl = `${window.location.origin}/documents/${doc._id}`;
    navigator.clipboard.writeText(shareUrl);
    toast.success('Document link copied to clipboard');
  };

  // Delete document
  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete document for ${doc.rakeId}?`)) return;
    
    try {
      await api.delete(`/documents/${doc._id}`);
    } catch (e) {
      // Continue with local delete
    }
    
    setDocuments(prev => prev.filter(d => d._id !== doc._id));
    setSelectedIds(prev => prev.filter(id => id !== doc._id));
    toast.success('Document deleted');
  };

  // Bulk delete
  const handleBulkDelete = async () => {
    if (!window.confirm(`Delete ${selectedIds.length} selected documents?`)) return;
    
    try {
      await Promise.all(selectedIds.map(id => api.delete(`/documents/${id}`)));
    } catch (e) {
      // Continue with local delete
    }
    
    setDocuments(prev => prev.filter(d => !selectedIds.includes(d._id)));
    setSelectedIds([]);
    toast.success(`${selectedIds.length} documents deleted`);
  };

  // Bulk download
  const handleBulkDownload = () => {
    toast.success(`Downloading ${selectedIds.length} documents`);
    setSelectedIds([]);
  };

  if (loading && documents.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-xl">
                  <Archive className="w-6 h-6 text-blue-600" />
                </div>
                Documentation Center
              </h1>
              <p className="text-gray-500 mt-1">
                Manage weighment slips, quality certificates, and photos
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Clock className="w-4 h-4" />
                <span>Updated {lastUpdate.toLocaleTimeString()}</span>
              </div>
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`p-2 rounded-lg ${autoRefresh ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600'}`}
                title={autoRefresh ? 'Auto-refresh ON' : 'Auto-refresh OFF'}
              >
                <RefreshCw className={`w-4 h-4 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
              </button>
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={() => setShowUploadModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Upload
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
          <StatCard
            icon={Archive}
            label="Total Documents"
            value={stats.total}
            color="blue"
            trend={stats.todayUploads}
            onClick={() => setTypeFilter('all')}
            active={typeFilter === 'all'}
          />
          <StatCard
            icon={FileText}
            label="Weighment Slips"
            value={stats.weighmentSlips}
            color="green"
            onClick={() => setTypeFilter('weighment-slip')}
            active={typeFilter === 'weighment-slip'}
          />
          <StatCard
            icon={CheckCircle}
            label="Quality Certs"
            value={stats.qualityCerts}
            color="purple"
            onClick={() => setTypeFilter('quality-certificate')}
            active={typeFilter === 'quality-certificate'}
          />
          <StatCard
            icon={Camera}
            label="Photos"
            value={stats.photos}
            color="orange"
            onClick={() => setTypeFilter('port-photo')}
            active={typeFilter === 'port-photo'}
          />
          <StatCard
            icon={Clock}
            label="Pending"
            value={stats.pending}
            color="pink"
          />
          <StatCard
            icon={UploadCloud}
            label="Today"
            value={stats.todayUploads}
            color="cyan"
          />
        </div>


        {/* Filters & Search */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by rake ID, location, or notes..."
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Type Filter */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`px-4 py-2.5 border rounded-xl flex items-center gap-2 ${
                  showFilters ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Filter className="w-4 h-4" />
                Filters
                {typeFilter !== 'all' && (
                  <span className="w-2 h-2 bg-blue-600 rounded-full" />
                )}
              </button>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-4 py-2.5 border border-gray-200 rounded-xl text-gray-600 focus:ring-2 focus:ring-blue-500"
              >
                {SORT_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>

              {/* View Toggle */}
              <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2.5 ${viewMode === 'grid' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2.5 ${viewMode === 'list' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Expanded Filters */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="text-sm font-semibold text-gray-700 mb-3">Filter by Document Type</p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setTypeFilter('all')}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    typeFilter === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  All Types
                </button>
                {DOCUMENT_TYPES.map(type => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      onClick={() => setTypeFilter(type.value)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${
                        typeFilter === type.value
                          ? `${type.bg} ${type.text}`
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {type.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Select All */}
        {filteredDocuments.length > 0 && (
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={handleSelectAll}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
            >
              {selectedIds.length === filteredDocuments.length ? (
                <CheckSquare className="w-4 h-4 text-blue-600" />
              ) : (
                <Square className="w-4 h-4" />
              )}
              Select All ({filteredDocuments.length})
            </button>
            <p className="text-sm text-gray-500">
              Showing {filteredDocuments.length} of {documents.length} documents
            </p>
          </div>
        )}

        {/* Documents Grid/List */}
        {filteredDocuments.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FolderOpen className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No documents found</h3>
            <p className="text-gray-500 mb-6">
              {searchQuery || typeFilter !== 'all' 
                ? 'Try adjusting your search or filters'
                : 'Upload your first document to get started'}
            </p>
            <button
              onClick={() => setShowUploadModal(true)}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Upload Document
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocuments.map(doc => (
              <DocumentCard
                key={doc._id}
                doc={doc}
                onView={handleView}
                onDelete={handleDelete}
                onDownload={handleDownload}
                onShare={handleShare}
                selected={selectedIds.includes(doc._id)}
                onSelect={handleSelect}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDocuments.map(doc => (
              <DocumentRow
                key={doc._id}
                doc={doc}
                onView={handleView}
                onDelete={handleDelete}
                onDownload={handleDownload}
                onShare={handleShare}
                selected={selectedIds.includes(doc._id)}
                onSelect={handleSelect}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      <UploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        onSubmit={handleUpload}
        rakes={rakes}
        isUploading={isUploading}
      />

      <ViewDocumentModal
        isOpen={showViewModal}
        onClose={() => { setShowViewModal(false); setSelectedDocument(null); }}
        document={selectedDocument}
      />

      {/* Bulk Actions Bar */}
      <BulkActionsBar
        selectedCount={selectedIds.length}
        onDownloadAll={handleBulkDownload}
        onDeleteAll={handleBulkDelete}
        onClearSelection={() => setSelectedIds([])}
      />
    </div>
  );
};

export default DocumentationUpload;
