import React from 'react';
import { CheckCircle, Download, Eye } from 'lucide-react';

interface SubtitlePreviewProps {
    onDownload: () => void;
    onPreview: () => void;
    title?: string;
    lineCount?: number;
    className?: string;
}

export const SubtitlePreview: React.FC<SubtitlePreviewProps> = ({
    onDownload,
    onPreview,
    title = 'Processing Complete',
    lineCount = 0,
    className = ''
}) => {
    return (
        <div className={`bg-gray-900 rounded-xl border border-gray-800 p-6 flex flex-col items-center justify-center text-center space-y-4 ${className}`}>
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center text-green-400">
                <CheckCircle size={32} />
            </div>
            <div>
                <h3 className="text-xl font-bold text-white">{title}</h3>
                <p className="text-gray-400 mt-1">
                    Your subtitles are ready ({lineCount} lines)
                </p>
            </div>
            <div className="flex items-center gap-3">
                <button
                    onClick={onPreview}
                    className="px-6 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium flex items-center gap-2 transition-colors"
                >
                    <Eye size={20} /> Preview
                </button>
                <button
                    onClick={onDownload}
                    className="px-6 py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium flex items-center gap-2 transition-colors"
                >
                    <Download size={20} /> Download SRT
                </button>
            </div>
        </div>
    );
};
