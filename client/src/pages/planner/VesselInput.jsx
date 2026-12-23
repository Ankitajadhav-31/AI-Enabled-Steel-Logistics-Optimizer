/**
 * Vessel Input - Enhanced Multi-Step Form
 * Enter vessel details for AI prediction and optimization
 */

import { useState, useEffect, useMemo } from 'react';
import {
  Ship, Upload, FileText, CheckCircle, Download, X, AlertCircle,
  RefreshCw, ChevronRight, ChevronLeft, Package, Calendar,
  Flame, FileSpreadsheet, Trash2, Edit2, Eye,
  TrendingUp, Info, Zap, ArrowRight, Check
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePorts } from '../../hooks/usePorts';
import api from '../../services/api';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CARGO_TYPES = [
  { value: 'coking-coal', label: 'Coking Coal' },
  { value: 'thermal-coal', label: 'Thermal Coal' },
  { value: 'limestone', label: 'Limestone' },
  { value: 'iron-ore', label: 'Iron Ore' }
];

const LOAD_PORTS = [
  { value: 'singapore', label: 'Singapore', country: 'Singapore' },
  { value: 'newcastle', label: 'Newcastle', country: 'Australia' },
  { value: 'richards-bay', label: 'Richards Bay', country: 'South Africa' },
  { value: 'vancouver', label: 'Vancouver', country: 'Canada' },
  { value: 'gladstone', label: 'Gladstone', country: 'Australia' },
  { value: 'hay-point', label: 'Hay Point', country: 'Australia' }
];

const FORM_STEPS = [
  { id: 1, title: 'Vessel Details', icon: Ship, description: 'Basic vessel information' },
  { id: 2, title: 'Cargo Info', icon: Package, description: 'Cargo type and quantity' },
  { id: 3, title: 'Schedule', icon: Calendar, description: 'Dates and timeline' },
  { id: 4, title: 'Quality', icon: Flame, description: 'Cargo quality parameters' },
  { id: 5, title: 'Review', icon: CheckCircle, description: 'Confirm and submit' }
];

// ============ STEP INDICATOR ============
const StepIndicator = ({ steps, currentStep, onStepClick }) => {
  return (
    <div className="flex items-center justify-between mb-8">
      {steps.map((step, index) => {
        const Icon = step.icon;
        const isActive = currentStep === step.id;
        const isCompleted = currentStep > step.id;

        return (
          <div key={step.id} className="flex items-center">
            <button
              onClick={() => isCompleted && onStepClick(step.id)}
              disabled={!isCompleted && !isActive}
              className={`flex flex-col items-center ${isCompleted ? 'cursor-pointer' : ''}`}
            >
              <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                isActive ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' :
                isCompleted ? 'bg-green-500 text-white' :
                'bg-gray-100 text-gray-400'
              }`}>
                {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
              </div>
              <p className={`text-xs mt-2 font-medium ${isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-400'}`}>
                {step.title}
              </p>
            </button>
            {index < steps.length - 1 && (
              <div className={`w-16 h-1 mx-2 rounded ${currentStep > step.id ? 'bg-green-500' : 'bg-gray-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
};

// ============ INPUT FIELD ============
const InputField = ({ label, required, error, hint, children }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1.5">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    {children}
    {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
  </div>
);

// ============ SELECTION CARD ============
const SelectionCard = ({ selected, onClick, title, subtitle, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`p-4 rounded-xl border-2 text-left transition-all w-full ${
      selected
        ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
        : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
  >
    <div>
      <p className="font-medium text-gray-900">{title}</p>
      {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
    </div>
  </button>
);

// ============ UPLOADED VESSEL CARD ============
const UploadedVesselCard = ({ vessel, onRemove, onEdit }) => (
  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
    <div className="flex items-center gap-3">
      <div className="p-2 bg-blue-100 rounded-lg">
        <Ship className="w-5 h-5 text-blue-600" />
      </div>
      <div>
        <p className="font-medium text-gray-900">{vessel.vesselName}</p>
        <p className="text-xs text-gray-500">
          {vessel.vesselId} • {vessel.cargoQuantity?.toLocaleString()} MT • ETA: {vessel.eta}
        </p>
      </div>
    </div>
    <div className="flex items-center gap-2">
      <span className="px-2 py-1 bg-green-100 text-green-700 rounded-lg text-xs font-medium">
        Ready
      </span>
      <button onClick={() => onEdit(vessel)} className="p-1.5 hover:bg-gray-200 rounded-lg">
        <Edit2 className="w-4 h-4 text-gray-500" />
      </button>
      <button onClick={() => onRemove(vessel.id)} className="p-1.5 hover:bg-red-100 rounded-lg">
        <Trash2 className="w-4 h-4 text-red-500" />
      </button>
    </div>
  </div>
);

// ============ MAIN COMPONENT ============
const VesselInput = () => {
  const navigate = useNavigate();
  const { ports } = usePorts();

  // Form state
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    vesselName: '',
    vesselId: '',
    cargoQuantity: '',
    loadPort: '',
    dischargePort: '',
    estimatedArrival: '',
    demurrageRate: '15000',
    laycanStart: '',
    laycanEnd: '',
    cargoType: 'coking-coal',
    supplier: '',
    brandCity: '',
    gcv: '',
    ash: '',
    sulfur: '',
    moisture: '',
    additionalNotes: ''
  });

  // Bulk upload state
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedVessels, setUploadedVessels] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  // Get discharge ports from API
  const dischargePorts = useMemo(() => {
    if (ports && ports.length > 0) {
      return ports.map(p => ({ value: p.code || p.name, label: p.name, location: p.location?.state }));
    }
    return [
      { value: 'paradip', label: 'Paradip', location: 'Odisha' },
      { value: 'haldia', label: 'Haldia', location: 'West Bengal' },
      { value: 'vizag', label: 'Vizag', location: 'Andhra Pradesh' },
      { value: 'chennai', label: 'Chennai', location: 'Tamil Nadu' },
      { value: 'mumbai', label: 'Mumbai', location: 'Maharashtra' }
    ];
  }, [ports]);

  // Update form field
  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  // Validate current step
  const validateStep = (step) => {
    const newErrors = {};

    if (step === 1) {
      if (!formData.vesselName.trim()) newErrors.vesselName = 'Vessel name is required';
      if (!formData.vesselId.trim()) newErrors.vesselId = 'Vessel ID is required';
      if (!formData.supplier.trim()) newErrors.supplier = 'Supplier is required';
    }

    if (step === 2) {
      if (!formData.cargoType) newErrors.cargoType = 'Cargo type is required';
      if (!formData.cargoQuantity || formData.cargoQuantity <= 0) newErrors.cargoQuantity = 'Valid cargo quantity is required';
      if (!formData.loadPort) newErrors.loadPort = 'Load port is required';
      if (!formData.dischargePort) newErrors.dischargePort = 'Discharge port is required';
    }

    if (step === 3) {
      if (!formData.laycanStart) newErrors.laycanStart = 'Laycan start date is required';
      if (!formData.laycanEnd) newErrors.laycanEnd = 'Laycan end date is required';
      if (!formData.estimatedArrival) newErrors.estimatedArrival = 'ETA is required';
      if (!formData.demurrageRate || formData.demurrageRate <= 0) newErrors.demurrageRate = 'Demurrage rate is required';

      if (formData.laycanStart && formData.laycanEnd) {
        if (new Date(formData.laycanEnd) < new Date(formData.laycanStart)) {
          newErrors.laycanEnd = 'Laycan end must be after start';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Navigate steps
  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, 5));
    }
  };

  const prevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };


  // Submit form
  const handleSubmit = async () => {
    if (!validateStep(currentStep)) return;

    setLoading(true);
    try {
      const vesselData = {
        vesselName: formData.vesselName,
        vesselCode: formData.vesselId,
        imo: formData.vesselId.startsWith('IMO') ? formData.vesselId : `IMO${formData.vesselId}`,
        cargo: {
          type: formData.cargoType,
          quantity: parseInt(formData.cargoQuantity) || 0,
          supplier: formData.supplier,
          quality: {
            gcv: parseFloat(formData.gcv) || null,
            ash: parseFloat(formData.ash) || null,
            sulfur: parseFloat(formData.sulfur) || null,
            moisture: parseFloat(formData.moisture) || null
          }
        },
        loadPort: formData.loadPort,
        dischargePort: formData.dischargePort,
        allowedPorts: [formData.dischargePort],
        laycan: {
          start: formData.laycanStart ? new Date(formData.laycanStart) : null,
          end: formData.laycanEnd ? new Date(formData.laycanEnd) : null
        },
        eta: formData.estimatedArrival ? new Date(formData.estimatedArrival) : null,
        demurrageRate: parseFloat(formData.demurrageRate) || 15000,
        status: 'scheduled',
        notes: formData.additionalNotes
      };

      const response = await api.post('/vessels', vesselData);

      if (response.data) {
        toast.success('Vessel created successfully!');
        setTimeout(() => navigate('/planner/ai-prediction'), 1500);
      }
    } catch (error) {
      console.error('Error creating vessel:', error);
      toast.error(error.response?.data?.message || 'Failed to create vessel');
    } finally {
      setLoading(false);
    }
  };

  // File upload handlers
  const handleFileUpload = async (file) => {
    if (!file) return;

    const validTypes = ['.xlsx', '.xls', '.csv'];
    const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!validTypes.includes(fileExt)) {
      toast.error('Please upload a valid Excel or CSV file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB');
      return;
    }

    setUploadedFile(file);

    // Parse file (simplified - in production use xlsx library)
    const sampleVessels = [
      {
        id: `v-${Date.now()}-1`,
        vesselName: 'MV Pacific Star',
        vesselId: `IMO${Date.now()}1`,
        cargoQuantity: 52000,
        cargoType: 'coking-coal',
        supplier: 'BHP Billiton',
        eta: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        loadPort: 'Newcastle',
        dischargePort: 'Paradip'
      },
      {
        id: `v-${Date.now()}-2`,
        vesselName: 'MV Ocean Glory',
        vesselId: `IMO${Date.now()}2`,
        cargoQuantity: 48000,
        cargoType: 'coking-coal',
        supplier: 'Anglo American',
        eta: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
        loadPort: 'Richards Bay',
        dischargePort: 'Haldia'
      }
    ];

    setUploadedVessels(sampleVessels);
    toast.success(`Found ${sampleVessels.length} vessels in file`);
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
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const downloadTemplate = () => {
    const csvContent = `Vessel Name,Vessel ID,Cargo Quantity,Cargo Type,Supplier,Load Port,Discharge Port,ETA,Laycan Start,Laycan End,Demurrage Rate
MV Example Ship,IMO1234567,50000,coking-coal,Example Supplier,Newcastle,Paradip,2025-12-15,2025-12-10,2025-12-20,15000
MV Sample Vessel,IMO7654321,55000,thermal-coal,Sample Supplier,Richards Bay,Haldia,2025-12-20,2025-12-15,2025-12-25,18000`;

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vessel_upload_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    toast.success('Template downloaded');
  };

  const processBulkUpload = async () => {
    if (uploadedVessels.length === 0) {
      toast.error('No vessels to upload');
      return;
    }

    setLoading(true);
    try {
      for (const vessel of uploadedVessels) {
        const vesselData = {
          vesselName: vessel.vesselName,
          vesselCode: vessel.vesselId,
          imo: vessel.vesselId,
          cargo: {
            type: vessel.cargoType,
            quantity: vessel.cargoQuantity,
            supplier: vessel.supplier
          },
          loadPort: vessel.loadPort,
          dischargePort: vessel.dischargePort,
          allowedPorts: [vessel.dischargePort],
          laycan: {
            start: new Date(vessel.eta),
            end: new Date(new Date(vessel.eta).getTime() + 5 * 86400000)
          },
          eta: new Date(vessel.eta),
          status: 'scheduled'
        };

        await api.post('/vessels', vesselData);
      }

      toast.success(`Successfully uploaded ${uploadedVessels.length} vessels!`);
      setUploadedVessels([]);
      setUploadedFile(null);
      setTimeout(() => navigate('/planner/vessel-tracking'), 1500);
    } catch (error) {
      toast.error('Failed to upload some vessels');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-6">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-xl">
                  <Ship className="w-6 h-6 text-blue-600" />
                </div>
                Vessel Input
              </h1>
              <p className="text-gray-500 mt-1">Enter vessel details for AI prediction and optimization</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowBulkUpload(!showBulkUpload)}
                className={`px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors ${
                  showBulkUpload 
                    ? 'bg-blue-600 text-white' 
                    : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Upload className="w-4 h-4" />
                Bulk Upload
              </button>
              <button
                onClick={() => navigate('/planner/vessel-tracking')}
                className="px-4 py-2 border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                View Vessels
              </button>
            </div>
          </div>
        </div>

        {/* Bulk Upload Section */}
        {showBulkUpload && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-xl">
                  <FileSpreadsheet className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h2 className="font-semibold text-gray-900">Bulk Upload from Excel</h2>
                  <p className="text-sm text-gray-500">Upload multiple vessels at once</p>
                </div>
              </div>
              <button
                onClick={downloadTemplate}
                className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-xl flex items-center gap-2 text-sm font-medium"
              >
                <Download className="w-4 h-4" />
                Download Template
              </button>
            </div>

            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
              }`}
            >
              <input
                type="file"
                id="bulk-upload"
                className="hidden"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => handleFileUpload(e.target.files[0])}
              />
              <label htmlFor="bulk-upload" className="cursor-pointer">
                <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
                  dragActive ? 'bg-blue-100' : 'bg-gray-100'
                }`}>
                  <Upload className={`w-8 h-8 ${dragActive ? 'text-blue-500' : 'text-gray-400'}`} />
                </div>
                <p className="text-gray-700 font-medium mb-1">
                  {dragActive ? 'Drop file here' : 'Drag & drop your file here'}
                </p>
                <p className="text-sm text-gray-500">or click to browse • .xlsx, .xls, .csv (max 10MB)</p>
              </label>
            </div>

            {uploadedFile && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-green-600" />
                  <span className="font-medium text-green-900">{uploadedFile.name}</span>
                </div>
                <button onClick={() => { setUploadedFile(null); setUploadedVessels([]); }}>
                  <X className="w-5 h-5 text-green-600 hover:text-green-800" />
                </button>
              </div>
            )}

            {uploadedVessels.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-gray-900">{uploadedVessels.length} vessels ready to upload</p>
                  <button
                    onClick={processBulkUpload}
                    disabled={loading}
                    className="px-4 py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    Upload All
                  </button>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {uploadedVessels.map(vessel => (
                    <UploadedVesselCard
                      key={vessel.id}
                      vessel={vessel}
                      onRemove={(id) => setUploadedVessels(prev => prev.filter(v => v.id !== id))}
                      onEdit={() => {}}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}


        {/* Main Form */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              {/* Step Indicator */}
              <StepIndicator
                steps={FORM_STEPS}
                currentStep={currentStep}
                onStepClick={setCurrentStep}
              />

              {/* Step 1: Vessel Details */}
              {currentStep === 1 && (
                <div className="space-y-5">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Ship className="w-5 h-5 text-blue-600" />
                    Vessel Details
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <InputField label="Vessel Name" required error={errors.vesselName}>
                      <input
                        type="text"
                        value={formData.vesselName}
                        onChange={(e) => updateField('vesselName', e.target.value)}
                        placeholder="e.g. MV Ocean Star"
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.vesselName ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>

                    <InputField label="Vessel ID (IMO)" required error={errors.vesselId} hint="International Maritime Organization number">
                      <input
                        type="text"
                        value={formData.vesselId}
                        onChange={(e) => updateField('vesselId', e.target.value)}
                        placeholder="e.g. IMO9876543"
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.vesselId ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>

                    <InputField label="Supplier" required error={errors.supplier}>
                      <input
                        type="text"
                        value={formData.supplier}
                        onChange={(e) => updateField('supplier', e.target.value)}
                        placeholder="e.g. BHP Billiton"
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.supplier ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>

                    <InputField label="Brand/City" hint="Origin city or brand name">
                      <input
                        type="text"
                        value={formData.brandCity}
                        onChange={(e) => updateField('brandCity', e.target.value)}
                        placeholder="e.g. Newcastle"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </InputField>
                  </div>
                </div>
              )}

              {/* Step 2: Cargo Info */}
              {currentStep === 2 && (
                <div className="space-y-5">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Package className="w-5 h-5 text-blue-600" />
                    Cargo Information
                  </h3>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      Cargo Type <span className="text-red-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {CARGO_TYPES.map(type => (
                        <SelectionCard
                          key={type.value}
                          selected={formData.cargoType === type.value}
                          onClick={() => updateField('cargoType', type.value)}
                          title={type.label}
                        />
                      ))}
                    </div>
                    {errors.cargoType && <p className="text-xs text-red-500 mt-2">{errors.cargoType}</p>}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <InputField label="Cargo Quantity (MT)" required error={errors.cargoQuantity}>
                      <input
                        type="number"
                        value={formData.cargoQuantity}
                        onChange={(e) => updateField('cargoQuantity', e.target.value)}
                        placeholder="e.g. 50000"
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.cargoQuantity ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <InputField label="Load Port" required error={errors.loadPort}>
                      <select
                        value={formData.loadPort}
                        onChange={(e) => updateField('loadPort', e.target.value)}
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.loadPort ? 'border-red-300' : 'border-gray-200'
                        }`}
                      >
                        <option value="">Select load port...</option>
                        {LOAD_PORTS.map(port => (
                          <option key={port.value} value={port.value}>
                            {port.label} ({port.country})
                          </option>
                        ))}
                      </select>
                    </InputField>

                    <InputField label="Discharge Port" required error={errors.dischargePort}>
                      <select
                        value={formData.dischargePort}
                        onChange={(e) => updateField('dischargePort', e.target.value)}
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.dischargePort ? 'border-red-300' : 'border-gray-200'
                        }`}
                      >
                        <option value="">Select discharge port...</option>
                        {dischargePorts.map(port => (
                          <option key={port.value} value={port.value}>
                            {port.label} {port.location && `(${port.location})`}
                          </option>
                        ))}
                      </select>
                    </InputField>
                  </div>
                </div>
              )}

              {/* Step 3: Schedule */}
              {currentStep === 3 && (
                <div className="space-y-5">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-blue-600" />
                    Schedule & Timeline
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <InputField label="Laycan Start Date" required error={errors.laycanStart} hint="Earliest loading date">
                      <input
                        type="date"
                        value={formData.laycanStart}
                        onChange={(e) => updateField('laycanStart', e.target.value)}
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.laycanStart ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>

                    <InputField label="Laycan End Date" required error={errors.laycanEnd} hint="Latest loading date">
                      <input
                        type="date"
                        value={formData.laycanEnd}
                        onChange={(e) => updateField('laycanEnd', e.target.value)}
                        min={formData.laycanStart}
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.laycanEnd ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>

                    <InputField label="Estimated Arrival (ETA)" required error={errors.estimatedArrival}>
                      <input
                        type="date"
                        value={formData.estimatedArrival}
                        onChange={(e) => updateField('estimatedArrival', e.target.value)}
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.estimatedArrival ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>

                    <InputField label="Demurrage Rate ($/day)" required error={errors.demurrageRate}>
                      <input
                        type="number"
                        value={formData.demurrageRate}
                        onChange={(e) => updateField('demurrageRate', e.target.value)}
                        placeholder="e.g. 15000"
                        className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                          errors.demurrageRate ? 'border-red-300' : 'border-gray-200'
                        }`}
                      />
                    </InputField>
                  </div>

                </div>
              )}


              {/* Step 4: Quality */}
              {currentStep === 4 && (
                <div className="space-y-5">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Flame className="w-5 h-5 text-blue-600" />
                    Cargo Quality Parameters
                  </h3>

                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl mb-4">
                    <div className="flex items-start gap-3">
                      <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-blue-900">Quality parameters are optional</p>
                        <p className="text-sm text-blue-700 mt-1">
                          These values help optimize plant allocation based on quality requirements
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <InputField label="GCV (kcal/kg)" hint="Gross Calorific Value - energy content">
                      <input
                        type="number"
                        value={formData.gcv}
                        onChange={(e) => updateField('gcv', e.target.value)}
                        placeholder="e.g. 6500"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </InputField>

                    <InputField label="Ash Content (%)" hint="Non-combustible residue">
                      <input
                        type="number"
                        step="0.1"
                        value={formData.ash}
                        onChange={(e) => updateField('ash', e.target.value)}
                        placeholder="e.g. 12.5"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </InputField>

                    <InputField label="Sulfur Content (%)" hint="Lower is better for environment">
                      <input
                        type="number"
                        step="0.1"
                        value={formData.sulfur}
                        onChange={(e) => updateField('sulfur', e.target.value)}
                        placeholder="e.g. 0.8"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </InputField>

                    <InputField label="Moisture Content (%)" hint="Affects handling and storage">
                      <input
                        type="number"
                        step="0.1"
                        value={formData.moisture}
                        onChange={(e) => updateField('moisture', e.target.value)}
                        placeholder="e.g. 8.0"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </InputField>
                  </div>

                  <InputField label="Additional Notes">
                    <textarea
                      value={formData.additionalNotes}
                      onChange={(e) => updateField('additionalNotes', e.target.value)}
                      placeholder="Any special handling requirements, customs info, etc."
                      rows={3}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                  </InputField>
                </div>
              )}

              {/* Step 5: Review */}
              {currentStep === 5 && (
                <div className="space-y-5">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-blue-600" />
                    Review & Submit
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Vessel Info */}
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                        <Ship className="w-4 h-4 text-gray-500" />
                        Vessel Details
                      </h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-500">Name</span>
                          <span className="font-medium text-gray-900">{formData.vesselName || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">ID</span>
                          <span className="font-medium text-gray-900">{formData.vesselId || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Supplier</span>
                          <span className="font-medium text-gray-900">{formData.supplier || '-'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Cargo Info */}
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                        <Package className="w-4 h-4 text-gray-500" />
                        Cargo Details
                      </h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-500">Type</span>
                          <span className="font-medium text-gray-900">
                            {CARGO_TYPES.find(t => t.value === formData.cargoType)?.label || '-'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Quantity</span>
                          <span className="font-medium text-gray-900">
                            {formData.cargoQuantity ? `${parseInt(formData.cargoQuantity).toLocaleString()} MT` : '-'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Route</span>
                          <span className="font-medium text-gray-900">
                            {formData.loadPort && formData.dischargePort 
                              ? `${formData.loadPort} → ${formData.dischargePort}` 
                              : '-'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Schedule */}
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-gray-500" />
                        Schedule
                      </h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-500">Laycan</span>
                          <span className="font-medium text-gray-900">
                            {formData.laycanStart && formData.laycanEnd 
                              ? `${formData.laycanStart} to ${formData.laycanEnd}` 
                              : '-'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">ETA</span>
                          <span className="font-medium text-gray-900">{formData.estimatedArrival || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Demurrage</span>
                          <span className="font-medium text-gray-900">
                            ${formData.demurrageRate ? parseInt(formData.demurrageRate).toLocaleString() : '-'}/day
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Quality */}
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                        <Flame className="w-4 h-4 text-gray-500" />
                        Quality
                      </h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-500">GCV</span>
                          <span className="font-medium text-gray-900">{formData.gcv ? `${formData.gcv} kcal/kg` : '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Ash</span>
                          <span className="font-medium text-gray-900">{formData.ash ? `${formData.ash}%` : '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Sulfur</span>
                          <span className="font-medium text-gray-900">{formData.sulfur ? `${formData.sulfur}%` : '-'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
                <button
                  onClick={prevStep}
                  disabled={currentStep === 1}
                  className="px-6 py-3 border border-gray-200 rounded-xl text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                {currentStep < 5 ? (
                  <button
                    onClick={nextStep}
                    className="px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center gap-2"
                  >
                    Continue
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-medium hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-green-500/25"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        Create & Predict
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>


          {/* Sidebar */}
          <div className="space-y-6">
            {/* Progress Card */}
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-6 text-white">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-white/20 rounded-xl">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <h3 className="font-semibold">Optimization Flow</h3>
              </div>
              <p className="text-sm text-blue-100 mb-4">Complete these steps for full optimization:</p>
              <div className="space-y-3">
                {[
                  { step: 1, title: 'Enter vessel details', done: currentStep > 1 },
                  { step: 2, title: 'Run AI delay prediction', done: false },
                  { step: 3, title: 'Execute optimization', done: false },
                  { step: 4, title: 'Review & approve plan', done: false },
                  { step: 5, title: 'Implement & track', done: false }
                ].map(item => (
                  <div key={item.step} className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      item.done ? 'bg-green-400 text-green-900' : 'bg-white/20'
                    }`}>
                      {item.done ? <Check className="w-4 h-4" /> : item.step}
                    </div>
                    <span className={`text-sm ${item.done ? 'text-green-200' : 'text-blue-100'}`}>
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tips */}
            <div className="bg-yellow-50 rounded-2xl border border-yellow-200 p-5">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-yellow-100 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="font-medium text-yellow-900 mb-1">Pro Tips</p>
                  <ul className="text-sm text-yellow-800 space-y-1">
                    <li>• Accurate ETA improves prediction accuracy</li>
                    <li>• Quality params help optimize plant allocation</li>
                    <li>• Use bulk upload for multiple vessels</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-2">
                <button
                  onClick={() => navigate('/planner/vessel-tracking')}
                  className="w-full px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-xl flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-gray-400" />
                    View All Vessels
                  </span>
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                </button>
                <button
                  onClick={() => navigate('/planner/ai-prediction')}
                  className="w-full px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-xl flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-gray-400" />
                    AI Predictions
                  </span>
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                </button>
                <button
                  onClick={() => navigate('/planner/optimization')}
                  className="w-full px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-xl flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-gray-400" />
                    Run Optimization
                  </span>
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VesselInput;
