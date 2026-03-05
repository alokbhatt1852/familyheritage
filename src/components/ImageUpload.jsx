import React, { useState, useRef } from 'react';
import { Upload, Link, X, Image } from 'lucide-react';

const MAX_FILE_SIZE = 1 * 1024 * 1024; // 1MB after compression
const MAX_DIMENSION = 800; // Max width/height in pixels

/**
 * Compresses an image file to a base64 data URL.
 * Resizes to max 800px and compresses JPEG quality to keep it under 1MB.
 */
function compressImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new window.Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let { width, height } = img;

                // Scale down if larger than MAX_DIMENSION
                if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
                    if (width > height) {
                        height = Math.round((height * MAX_DIMENSION) / width);
                        width = MAX_DIMENSION;
                    } else {
                        width = Math.round((width * MAX_DIMENSION) / height);
                        height = MAX_DIMENSION;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Try different quality levels to stay under size limit
                let quality = 0.8;
                let dataUrl = canvas.toDataURL('image/jpeg', quality);
                while (dataUrl.length > MAX_FILE_SIZE * 1.37 && quality > 0.1) {
                    quality -= 0.1;
                    dataUrl = canvas.toDataURL('image/jpeg', quality);
                }

                resolve(dataUrl);
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
    });
}

const ImageUpload = ({ value, onChange, className }) => {
    const [mode, setMode] = useState('url');
    const [processing, setProcessing] = useState(false);
    const [preview, setPreview] = useState(value || '');
    const [uploadError, setUploadError] = useState('');
    const fileInputRef = useRef(null);

    function handleUrlChange(e) {
        const url = e.target.value;
        onChange(url);
        setPreview(url);
        setUploadError('');
    }

    async function handleFileSelect(e) {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            setUploadError('Please select an image file (JPG, PNG, GIF, etc.)');
            return;
        }

        // Validate file size (max 5MB before compression)
        if (file.size > 5 * 1024 * 1024) {
            setUploadError('Image must be smaller than 5MB');
            return;
        }

        setUploadError('');
        setProcessing(true);

        try {
            const dataUrl = await compressImage(file);
            onChange(dataUrl);
            setPreview(dataUrl);
        } catch (err) {
            console.error('Image processing failed:', err);
            setUploadError('Failed to process image. Please try a different file.');
        } finally {
            setProcessing(false);
        }
    }

    function handleClear() {
        onChange('');
        setPreview('');
        setUploadError('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    }

    const inputClass = "w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400";

    return (
        <div className={className}>
            {/* Mode Toggle */}
            <div className="flex gap-2 mb-4">
                <button
                    type="button"
                    onClick={() => setMode('url')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${mode === 'url'
                        ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                        }`}
                >
                    <Link size={16} />
                    Paste URL
                </button>
                <button
                    type="button"
                    onClick={() => setMode('upload')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${mode === 'upload'
                        ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                        }`}
                >
                    <Upload size={16} />
                    Upload Image
                </button>
            </div>

            {/* URL Input Mode */}
            {mode === 'url' && (
                <input
                    type="text"
                    value={value || ''}
                    onChange={handleUrlChange}
                    placeholder="https://example.com/photo.jpg"
                    className={inputClass}
                />
            )}

            {/* Upload Mode */}
            {mode === 'upload' && (
                <div>
                    {!processing && !preview && (
                        <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl cursor-pointer hover:border-teal-400 dark:hover:border-teal-600 hover:bg-teal-50/30 dark:hover:bg-teal-900/10 transition-colors">
                            <Image size={32} className="text-slate-400 mb-2" />
                            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Click to choose an image</span>
                            <span className="text-xs text-slate-400 mt-1">JPG, PNG, GIF up to 5MB</span>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFileSelect}
                                className="hidden"
                            />
                        </label>
                    )}

                    {processing && (
                        <div className="flex flex-col items-center justify-center w-full h-36 border-2 border-teal-300 dark:border-teal-700 rounded-xl bg-teal-50/30 dark:bg-teal-900/10">
                            <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                            <span className="text-sm font-medium text-teal-600 dark:text-teal-400">Processing image...</span>
                        </div>
                    )}

                    {uploadError && (
                        <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl text-sm border border-red-200 dark:border-red-800">
                            {uploadError}
                        </div>
                    )}
                </div>
            )}

            {/* Preview */}
            {preview && !processing && (
                <div className="mt-4 relative inline-block">
                    <img
                        src={preview}
                        alt="Preview"
                        className="w-24 h-24 rounded-xl object-cover border-2 border-slate-200 dark:border-slate-700 shadow-sm"
                        onError={(e) => { e.target.style.display = 'none'; }}
                    />
                    <button
                        type="button"
                        onClick={handleClear}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-sm transition-colors"
                    >
                        <X size={14} />
                    </button>
                </div>
            )}
        </div>
    );
};

export default ImageUpload;
