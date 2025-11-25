import React, { useCallback } from 'react';
import { Upload, FileText } from 'lucide-react';
import { clsx } from 'clsx';

interface FileUploadProps {
    onFileSelect: (file: File) => void;
    selectedFile: File | null;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect, selectedFile }) => {
    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            if (file) onFileSelect(file);
        },
        [onFileSelect]
    );

    const handleChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) onFileSelect(file);
        },
        [onFileSelect]
    );

    return (
        <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            className={clsx(
                'border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer',
                selectedFile
                    ? 'border-green-500 bg-green-500/10'
                    : 'border-gray-600 hover:border-blue-500 hover:bg-blue-500/5'
            )}
        >
            <input
                type="file"
                accept=".srt,.vtt,.ass"
                onChange={handleChange}
                className="hidden"
                id="file-upload"
            />
            <label htmlFor="file-upload" className="cursor-pointer block">
                {selectedFile ? (
                    <div className="flex flex-col items-center text-green-400">
                        <FileText size={48} className="mb-4" />
                        <p className="text-lg font-medium">{selectedFile.name}</p>
                        <p className="text-sm opacity-70">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                ) : (
                    <div className="flex flex-col items-center text-gray-400">
                        <Upload size={48} className="mb-4" />
                        <p className="text-lg font-medium">Drag & Drop or Click to Upload</p>
                        <p className="text-sm opacity-70">Supports .srt, .vtt, .ass</p>
                    </div>
                )}
            </label>
        </div>
    );
};
