/**
 * Execution Ingest Panel Component
 * Upload and ingest execution records
 */

import React, { useState } from 'react';
import api from '../../services/api';
import { Upload, FileText, Check, X, AlertCircle } from 'lucide-react';

const ExecutionIngestPanel = ({ onIngestComplete }) => {
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState([]);
    const [mapping, setMapping] = useState({});
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    const fieldOptions = [
        'recordId', 'source', 'timestamp', 'vesselId', 'voyageNo',
        'portCode', 'eventType', 'eventAt', 'measuredTons'
    ];

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            setFile(selectedFile);
            parseFile(selectedFile);
        }
    };

    const parseFile = async (file) => {
        try {
            const text = await file.text();
            let data;

            if (file.name.endsWith('.json')) {
                data = JSON.parse(text);
            } else if (file.name.endsWith('.csv')) {
                data = parseCSV(text);
            } else {
                throw new Error('Unsupported file format');
            }

            setPreview(Array.isArray(data) ? data.slice(0, 5) : [data]);

            // Auto-detect mapping
            if (data.length > 0) {
                const firstRow = data[0];
                const autoMapping = {};
                Object.keys(firstRow).forEach(key => {
                    if (fieldOptions.includes(key)) {
                        autoMapping[key] = key;
                    }
                });
                setMapping(autoMapping);
            }
        } catch (err) {
            setError('Error parsing file: ' + err.message);
        }
    };

    const parseCSV = (text) => {
        const lines = text.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.trim());

        return lines.slice(1).map(line => {
            const values = line.split(',');
            const obj = {};
            headers.forEach((header, i) => {
                obj[header] = values[i]?.trim();
            });
            return obj;
        });
    };

    const handleIngest = async () => {
        try {
            setLoading(true);
            setError(null);

            const text = await file.text();
            let records;

            if (file.name.endsWith('.json')) {
                records = JSON.parse(text);
            } else {
                records = parseCSV(text);
            }

            // Apply mapping
            const mappedRecords = records.map(record => {
                const mapped = {};
                Object.entries(mapping).forEach(([from, to]) => {
                    if (record[from] !== undefined) {
                        mapped[to] = record[from];
                    }
                });
                return mapped;
            });

            const response = await api.post('/reconcile/ingest', {
                records: mappedRecords
            });

            setResult(response.data);
            if (onIngestComplete) onIngestComplete(response.data);
        } catch (err) {
            setError(err.response?.data?.error || err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Ingest Execution Records</h2>

            {/* File Upload */}
            <div className="mb-6">
                <label className="block mb-2">
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-500 transition-colors">
                        <Upload className="w-10 h-10 mx-auto mb-2 text-gray-400" />
                        <p className="text-gray-600">
                            {file ? file.name : 'Drop CSV or JSON file here, or click to browse'}
                        </p>
                        <p className="text-sm text-gray-400 mt-1">
                            Supports: .csv, .json
                        </p>
                    </div>
                    <input
                        type="file"
                        accept=".csv,.json"
                        onChange={handleFileChange}
                        className="hidden"
                    />
                </label>
            </div>

            {/* Preview */}
            {preview.length > 0 && (
                <div className="mb-6">
                    <h3 className="font-medium text-gray-700 mb-2">Preview (first 5 rows)</h3>
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    {Object.keys(preview[0]).map(key => (
                                        <th key={key} className="px-3 py-2 text-left text-gray-600">
                                            {key}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {preview.map((row, i) => (
                                    <tr key={i}>
                                        {Object.values(row).map((val, j) => (
                                            <td key={j} className="px-3 py-2 text-gray-800">
                                                {String(val).substring(0, 30)}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Column Mapping */}
            {preview.length > 0 && (
                <div className="mb-6">
                    <h3 className="font-medium text-gray-700 mb-2">Column Mapping</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {Object.keys(preview[0]).map(col => (
                            <div key={col}>
                                <label className="text-xs text-gray-500">{col}</label>
                                <select
                                    value={mapping[col] || ''}
                                    onChange={(e) => setMapping({ ...mapping, [col]: e.target.value })}
                                    className="w-full px-2 py-1 border rounded text-sm"
                                >
                                    <option value="">-- Skip --</option>
                                    {fieldOptions.map(opt => (
                                        <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                </select>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Error */}
            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
                    <AlertCircle className="w-5 h-5" />
                    {error}
                </div>
            )}

            {/* Result */}
            {result && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <div className="flex items-center gap-2 text-green-700 mb-1">
                        <Check className="w-5 h-5" />
                        Ingest Complete
                    </div>
                    <p className="text-sm text-green-600">
                        Inserted: {result.inserted}, Updated: {result.updated}
                        {result.errors?.length > 0 && `, Errors: ${result.errors.length}`}
                    </p>
                </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3">
                <button
                    onClick={() => {
                        setFile(null);
                        setPreview([]);
                        setMapping({});
                        setResult(null);
                        setError(null);
                    }}
                    className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                    Clear
                </button>
                <button
                    onClick={handleIngest}
                    disabled={!file || loading}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                >
                    {loading ? (
                        <>Processing...</>
                    ) : (
                        <>
                            <FileText className="w-4 h-4" />
                            Ingest Records
                        </>
                    )}
                </button>
            </div>
        </div>
    );
};

export default ExecutionIngestPanel;
