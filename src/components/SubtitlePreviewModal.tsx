import React from 'react';
import { X, Download } from 'lucide-react';

interface SubtitlePreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    content: string;
    onDownload: () => void;
    title?: string;
}

export const SubtitlePreviewModal: React.FC<SubtitlePreviewModalProps> = ({
    isOpen,
    onClose,
    content,
    onDownload,
    title = 'Subtitle Preview'
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bg-gray-900 rounded-2xl border border-gray-800 shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-800 shrink-0">
                    <div>
                        <h2 className="text-xl font-bold text-white">{title}</h2>
                        <p className="text-sm text-gray-400 mt-1">
                            {content.split('\n').length} lines
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={onDownload}
                            className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium flex items-center gap-2 transition-colors text-sm"
                        >
                            <Download size={16} /> Download SRT
                        </button>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-gray-800 rounded-lg transition-colors text-gray-400 hover:text-white"
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 p-6 overflow-hidden flex flex-col min-h-0">
                    <div className="flex-1 bg-black/50 rounded-lg border border-gray-800 p-4 overflow-hidden flex flex-col min-h-0">
                        <textarea
                            readOnly
                            value={content}
                            className="flex-1 w-full bg-transparent border-none resize-none text-sm font-mono text-gray-300 focus:ring-0 p-0 scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-transparent"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
