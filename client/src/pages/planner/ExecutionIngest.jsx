/**
 * Execution Ingest - Improved Version
 * Upload and ingest execution records for reconciliation
 * 
 * Features:
 * - JSON and NDJSON support (single object, array, or line-by-line JSON)
 * - Client-side schema validation using ajv
 * - Preview showing valid/invalid rows with error messages
 * - Option to ingest only valid records
 * - Better stats & UX (total/valid/invalid, file name, sample download)
 */

import { useState, useCallback, useMemo } from 'react';
import api from '../../services/api';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  FileJson,
  Info,
  X,
  ShieldCheck,
  ShieldAlert,
  Download
} from 'lucide-react';
import toast from 'react-hot-toast';
import Ajv from 'ajv';

// ============ CONSTANTS ============
const EVENT_TYPES = [
  'ARRIVAL',
  'BERTH',
  'START_DISCHARGE',
  'END_DISCHARGE',
  'DEPARTURE',
  'RAIL_LOAD',
  'RAIL_UNLOAD'
];

const SOURCES = ['PORT_OPS', 'RAIL_OPS', 'VSL_TALLY', 'AUTOMATED'];

const SAMPLE_RECORD = {
  recordId: 'ER-SAMPLE-001',
  source: 'PORT_OPS',
  timestamp: new Date().toISOString(),
  vesselId: 'MV_SAMPLE',
  voyageNo: 'VS001',
  portCode: 'PARADIP',
  eventType: 'START_DISCHARGE',
  eventAt: new Date().toISOString(),
  measuredTons: null,
  referenceDocs: [],
  raw: {}
};

// ============ SCHEMA & VALIDATOR ============
const ajv = new Ajv({ allErrors: true });

const EXEC_RECORD_SCHEMA = {
  type: 'object',
  required: ['recordId', 'source', 'timestamp', 'vesselId', 'eventType', 'eventAt'],
  properties: {
    recordId: { type: 'string' },
    source: { type: 'string', enum: SOURCES },
    timestamp: { type: 'string' },
    vesselId: { type: 'string' },
    voyageNo: { type: 'string' },
    portCode: { type: 'string' },
    eventType: { type: 'string', enum: EVENT_TYPES },
    eventAt: { type: 'string' },
    measuredTons: { type: ['number', 'null'] },
    referenceDocs: { type: 'array' },
    raw: { type: 'object' }
  },
  additionalProperties: true
};

const validateRecord = ajv.compile(EXEC_RECORD_SCHEMA);

// ============ HELPERS ============

// Parse JSON or NDJSON text into array of objects
const parseExecutionFile = (text) => {
  // Try normal JSON first
  try {
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : [data];
  } catch {
    // Try NDJSON (one JSON object per line)
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (!lines.length) {
      throw new Error('File is empty or not valid JSON/NDJSON');
    }

    const records = [];
    for (let i = 0; i < lines.length; i += 1) {
      try {
        const obj = JSON.parse(lines[i]);
        records.push(obj);
      } catch {
        throw new Error(`Invalid JSON at line ${i + 1}`);
      }
    }
    return records;
  }
};

// ============ SMALL UI COMPONENTS ============
const StatBox = ({ value, label, colorClass }) => (
  <div className={`p-4 rounded-xl text-center ${colorClass}`}>
    <div className="text-2xl font-bold">{value}</div>
    <div className="text-sm mt-1 text-gray-600">{label}</div>
  </div>
);

const TagList = ({ items, label }) => (
  <div>
    <p className="font-medium text-gray-700 mb-2">{label}</p>
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item}
          className="px-2.5 py-1 bg-gray-100 rounded-lg text-xs font-medium text-gray-600"
        >
          {item}
        </span>
      ))}
    </div>
  </div>
);


// ============ UPLOAD DROPZONE ============
const UploadDropzone = ({ onFileSelect, isDragging, setIsDragging }) => {
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFileSelect({ target: { files: [file] } });
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
        isDragging ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300'
      }`}
    >
      <input
        type="file"
        accept=".json,.ndjson,.txt,application/json"
        onChange={onFileSelect}
        className="hidden"
        id="file-upload"
      />
      <label htmlFor="file-upload" className="cursor-pointer">
        <Upload
          className={`w-12 h-12 mx-auto mb-4 ${isDragging ? 'text-blue-500' : 'text-gray-400'}`}
        />
        <p className="text-gray-600 font-medium mb-1">
          {isDragging ? 'Drop file here' : 'Click to upload or drag and drop'}
        </p>
        <p className="text-sm text-gray-400">JSON / NDJSON files</p>
      </label>
    </div>
  );
};

// ============ PREVIEW TABLE WITH VALIDATION ============
const PreviewTable = ({ rows }) => {
  if (!rows.length) return null;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-3 py-2.5 text-left font-medium text-gray-600">Valid</th>
            <th className="px-3 py-2.5 text-left font-medium text-gray-600">Record ID</th>
            <th className="px-3 py-2.5 text-left font-medium text-gray-600">Source</th>
            <th className="px-3 py-2.5 text-left font-medium text-gray-600">Vessel</th>
            <th className="px-3 py-2.5 text-left font-medium text-gray-600">Event Type</th>
            <th className="px-3 py-2.5 text-left font-medium text-gray-600">Event At</th>
            <th className="px-3 py-2.5 text-left font-medium text-gray-600">Errors</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row, idx) => {
            const { record, valid, errors } = row;
            return (
              <tr key={idx} className="hover:bg-gray-50 align-top">
                <td className="px-3 py-2.5">
                  {valid ? (
                    <span className="inline-flex items-center gap-1 text-xs text-green-700">
                      <ShieldCheck className="w-4 h-4" /> OK
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-red-700">
                      <ShieldAlert className="w-4 h-4" /> Invalid
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-gray-700">
                  {record.recordId || '-'}
                </td>
                <td className="px-3 py-2.5">
                  <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">
                    {record.source || '-'}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-medium text-gray-900">
                  {record.vesselId || '-'}
                </td>
                <td className="px-3 py-2.5">
                  <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded text-xs">
                    {record.eventType || '-'}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-gray-500">
                  {record.eventAt ? new Date(record.eventAt).toLocaleString() : '-'}
                </td>
                <td className="px-3 py-2.5 text-xs text-red-600 max-w-xs break-words">
                  {!valid && errors?.length
                    ? errors.join('; ')
                    : <span className="text-gray-400">—</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const ExecutionIngest = () => {
  const [validatedRecords, setValidatedRecords] = useState([]); // { record, valid, errors[] }
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileMeta, setFileMeta] = useState(null); // { name, size }
  const [ingestOnlyValid, setIngestOnlyValid] = useState(true);

  const handleFileUpload = useCallback((e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target.result;
        const parsed = parseExecutionFile(text);

        const validated = parsed.map((rec) => {
          const ok = validateRecord(rec);
          const errors =
            ok || !validateRecord.errors
              ? []
              : validateRecord.errors.map((er) => {
                  const path = er.instancePath || er.schemaPath || '';
                  return `${path} ${er.message}`;
                });

          return { record: rec, valid: ok, errors };
        });

        setValidatedRecords(validated);
        setError(null);
        setResult(null);
        setFileMeta({ name: file.name, size: file.size });

        const invalidCount = validated.filter((v) => !v.valid).length;
        if (invalidCount > 0) {
          toast.error(
            `${invalidCount} invalid record(s) found. Fix & re-upload, or ingest only valid records.`
          );
        } else {
          toast.success(`Loaded ${validated.length} records (all valid)`);
        }
      } catch (err) {
        console.error(err);
        setError(err.message || 'Invalid file format');
        setValidatedRecords([]);
        setFileMeta(null);
        toast.error('Failed to parse file. Please check format.');
      }
    };
    reader.readAsText(file);
  }, []);

  const handleIngest = useCallback(async () => {
    if (validatedRecords.length === 0) return;

    const validRecords = validatedRecords.filter((v) => v.valid).map((v) => v.record);
    const invalidCount = validatedRecords.length - validRecords.length;

    if (validRecords.length === 0) {
      toast.error('No valid records to ingest');
      return;
    }

    if (!ingestOnlyValid && invalidCount > 0) {
      const proceed = window.confirm(
        `There are ${invalidCount} invalid record(s). Ingesting all may cause errors. Continue?`
      );
      if (!proceed) return;
    }

    const payloadRecords = ingestOnlyValid
      ? validRecords
      : validatedRecords.map((v) => v.record);

    try {
      setLoading(true);
      setError(null);

      const response = await api.post('/reconcile/ingest', { records: payloadRecords });
      setResult(response.data);

      toast.success('Ingest completed successfully');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Ingest failed');
      toast.error('Ingest failed');
    } finally {
      setLoading(false);
    }
  }, [validatedRecords, ingestOnlyValid]);

  const clearRecords = useCallback(() => {
    setValidatedRecords([]);
    setResult(null);
    setError(null);
    setFileMeta(null);
  }, []);

  const handleDownloadSample = useCallback(() => {
    const blob = new Blob([JSON.stringify(SAMPLE_RECORD, null, 2)], {
      type: 'application/json;charset=utf-8'
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-execution-record.json';
    a.click();
    window.URL.revokeObjectURL(url);
  }, []);

  // Load sample execution records for testing reconciliation
  const handleLoadSampleData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/sample-execution-records.json');
      if (!response.ok) throw new Error('Failed to load sample data');
      
      const sampleRecords = await response.json();
      
      const validated = sampleRecords.map((rec) => {
        const ok = validateRecord(rec);
        const errors = ok || !validateRecord.errors ? [] : 
          validateRecord.errors.map((er) => `${er.instancePath || ''} ${er.message}`);
        return { record: rec, valid: ok, errors };
      });

      setValidatedRecords(validated);
      setError(null);
      setResult(null);
      setFileMeta({ name: 'sample-execution-records.json', size: JSON.stringify(sampleRecords).length });
      toast.success(`Loaded ${validated.length} sample records for testing`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load sample data');
    } finally {
      setLoading(false);
    }
  }, []);

  const previewRows = useMemo(
    () => validatedRecords.slice(0, 5),
    [validatedRecords]
  );

  const stats = useMemo(() => {
    const total = validatedRecords.length;
    const valid = validatedRecords.filter((v) => v.valid).length;
    const invalid = total - valid;
    return { total, valid, invalid };
  }, [validatedRecords]);

  const hasRecords = validatedRecords.length > 0;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <FileSpreadsheet className="w-7 h-7 text-blue-600" />
            Execution Data Ingest
          </h1>
          <p className="text-gray-500 mt-1">
            Upload execution records from Port Ops, Rail Ops, or Vessel Tally for reconciliation
          </p>
        </div>

        {/* Upload Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Upload Records</h2>
              {fileMeta && (
                <p className="text-xs text-gray-500 mt-1">
                  Selected file:{' '}
                  <span className="font-mono">{fileMeta.name}</span> (
                  {(fileMeta.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>
            {hasRecords && (
              <button onClick={clearRecords} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <UploadDropzone
            onFileSelect={handleFileUpload}
            isDragging={isDragging}
            setIsDragging={setIsDragging}
          />

          {/* Quick Load Sample Data Button */}
          {!hasRecords && (
            <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-800">Quick Start: Load Sample Data</p>
                  <p className="text-xs text-green-600 mt-1">
                    Load 16 sample execution records matching the demo plan (MV_PACIFIC_01, MV_OCEAN_STAR, MV_HALDIA_PRIDE)
                  </p>
                </div>
                <button
                  onClick={handleLoadSampleData}
                  disabled={loading}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2 text-sm"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Load Sample Data
                </button>
              </div>
            </div>
          )}

          {hasRecords && (
            <div className="mt-4 p-4 bg-blue-50 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2 text-blue-800">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">
                  {stats.total} record(s) loaded — {stats.valid} valid, {stats.invalid} invalid
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-gray-700">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300"
                    checked={ingestOnlyValid}
                    onChange={(e) => setIngestOnlyValid(e.target.checked)}
                  />
                  Ingest only valid records
                </label>
                <button
                  onClick={handleIngest}
                  disabled={loading || stats.valid === 0}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 transition-colors"
                >
                  {loading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4" />
                  )}
                  {loading ? 'Ingesting...' : `Ingest ${ingestOnlyValid ? stats.valid : stats.total} Records`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Preview Section */}
        {previewRows.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">
                Preview <span className="text-gray-400 font-normal">(First 5 Records)</span>
              </h2>
              {stats.invalid > 0 && (
                <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium">
                  {stats.invalid} invalid
                </span>
              )}
            </div>
            <PreviewTable rows={previewRows} />
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-green-600 mb-4 flex items-center gap-2">
              <CheckCircle className="w-5 h-5" />
              Ingest Complete
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <StatBox
                value={stats.total}
                label="Total Loaded"
                colorClass="bg-gray-50 text-gray-700"
              />
              <StatBox
                value={result.inserted ?? '-'}
                label="Inserted"
                colorClass="bg-green-50 text-green-600"
              />
              <StatBox
                value={result.updated ?? '-'}
                label="Updated"
                colorClass="bg-blue-50 text-blue-600"
              />
              <StatBox
                value={result.errors?.length || 0}
                label="Errors (API)"
                colorClass="bg-red-50 text-red-600"
              />
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-red-700">
              <AlertCircle className="w-5 h-5" />
              <span className="font-medium">{error}</span>
            </div>
          </div>
        )}

        {/* Sample Format & Reference */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Info className="w-5 h-5 text-blue-500" />
              <h2 className="text-lg font-semibold text-gray-900">Sample Record Format</h2>
            </div>
            <button
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border border-gray-200 hover:bg-gray-50"
            >
              <Download className="w-4 h-4" />
              Download Sample JSON
            </button>
          </div>

          <div className="bg-gray-50 rounded-xl p-4 mb-4">
            <div className="flex items-center gap-2 mb-2">
              <FileJson className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-600">JSON Structure</span>
            </div>
            <pre className="text-xs overflow-x-auto text-gray-700 font-mono">
              {JSON.stringify(SAMPLE_RECORD, null, 2)}
            </pre>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <TagList items={EVENT_TYPES} label="Event Types" />
            <TagList items={SOURCES} label="Sources" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExecutionIngest;
