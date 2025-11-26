import React, { useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { FileUpload } from './FileUpload';
import { ProcessStatus, type LogEntry } from './ProcessStatus';
import { SubtitlePreview } from './SubtitlePreview';
import { SubtitlePreviewModal } from './SubtitlePreviewModal';
import { parseSubtitles, stringifySubtitles, detectStartIndex } from '../services/subtitle';

interface SplitModuleProps {
    onBack: () => void;
}

const CJK_REGEX = /[\u3400-\u4DBF\u4E00-\u9FFF\u3040-\u30FF\u31F0-\u31FF]/;
const LATIN_REGEX = /[A-Za-z]/;

const extractCJK = (text: string): string => {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length >= 2) {
        const scored = lines.map(l => ({
            t: l,
            cjk: (l.match(/[\u3400-\u4DBF\u4E00-\u9FFF\u3040-\u30FF\u31F0-\u31FF]/g) || []).length,
            latin: (l.match(/[A-Za-z]/g) || []).length,
        }));
        const cjkLine = scored.sort((a, b) => b.cjk - a.cjk)[0].t;
        return cjkLine.trim();
    }
    return text.replace(/[^\u3400-\u4DBF\u4E00-\u9FFF\u3040-\u30FF\u31F0-\u31FF\u3000-\u303F，。、“”‘’？！；：…—\s]/g, ' ').replace(/\s+/g, ' ').trim();
};

const extractLatin = (text: string): string => {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length >= 2) {
        const scored = lines.map(l => ({
            t: l,
            cjk: (l.match(/[\u3400-\u4DBF\u4E00-\u9FFF\u3040-\u30FF\u31F0-\u31FF]/g) || []).length,
            latin: (l.match(/[A-Za-z]/g) || []).length,
        }));
        const latinLine = scored.sort((a, b) => b.latin - a.latin)[0].t;
        return latinLine.trim();
    }
    return text.replace(/[^A-Za-z0-9'"\-\.,!\?;:\)\(\s]/g, ' ').replace(/\s+/g, ' ').trim();
};

export const SplitModule: React.FC<SplitModuleProps> = ({ onBack }) => {
    const [file, setFile] = useState<File | null>(null);
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [progress, setProgress] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const [status, setStatus] = useState('');
    const [startIndex, setStartIndex] = useState<number>(1);
    const [resultCJK, setResultCJK] = useState<string | null>(null);
    const [resultLatin, setResultLatin] = useState<string | null>(null);
    const [isPreviewCJKOpen, setIsPreviewCJKOpen] = useState(false);
    const [isPreviewLatinOpen, setIsPreviewLatinOpen] = useState(false);

    const addLog = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
        setLogs((prev) => [...prev, { timestamp: Date.now(), message, type }]);
    };

    const handleProcess = async () => {
        if (!file) return;
        setIsProcessing(true);
        setProgress(0);
        setLogs([]);
        setResultCJK(null);
        setResultLatin(null);

        try {
            setStatus('Reading file...');
            addLog(`Reading file: ${file.name}`);
            const text = await file.text();

            setStatus('Parsing subtitles...');
            let items = parseSubtitles(text);
            const detectedStartIndex = detectStartIndex(text);
            setStartIndex(detectedStartIndex);
            addLog(`Parsed ${items.length} subtitle items`, 'success');
            setProgress(30);

            setStatus('Splitting bilingual subtitles...');
            const hasBothScripts = (s: string) => CJK_REGEX.test(s) && LATIN_REGEX.test(s);
            const cjkItems = items.map(it => ({
                ...it,
                text: hasBothScripts(it.text) ? extractCJK(it.text) : (CJK_REGEX.test(it.text) ? it.text : '')
            })).filter(it => it.text.trim().length > 0);

            const latinItems = items.map(it => ({
                ...it,
                text: hasBothScripts(it.text) ? extractLatin(it.text) : (LATIN_REGEX.test(it.text) ? it.text : '')
            })).filter(it => it.text.trim().length > 0);

            addLog(`Chinese/Japanese lines: ${cjkItems.length}`, 'success');
            addLog(`Latin lines: ${latinItems.length}`, 'success');
            setProgress(70);

            const outCJK = stringifySubtitles(cjkItems, 'srt', detectedStartIndex);
            const outLatin = stringifySubtitles(latinItems, 'srt', detectedStartIndex);

            setResultCJK(outCJK);
            setResultLatin(outLatin);
            setStatus('Completed');
            setProgress(100);
            addLog('Splitting finished successfully!', 'success');

        } catch (error: any) {
            console.error(error);
            setStatus('Error');
            addLog(error.message || 'Unknown error occurred', 'error');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDownloadCJK = () => {
        if (!resultCJK) return;
        const blob = new Blob([resultCJK], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `split_cjk_${file?.name.replace(/\.[^/.]+$/, "")}.srt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleDownloadLatin = () => {
        if (!resultLatin) return;
        const blob = new Blob([resultLatin], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `split_latin_${file?.name.replace(/\.[^/.]+$/, "")}.srt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="min-h-screen bg-gray-950 text-white p-8">
            <div className="max-w-6xl mx-auto space-y-8">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={onBack}
                            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
                        >
                            <ArrowLeft size={24} />
                        </button>
                        <div>
                            <h1 className="text-3xl font-bold bg-gradient-to-r from-green-400 to-green-600 bg-clip-text text-transparent">
                                Split Bilingual Subtitles
                            </h1>
                            <p className="text-gray-400 mt-1">Separate bilingual subtitles into two files</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Input */}
                    <div className="lg:col-span-1 space-y-6">
                        <FileUpload onFileSelect={setFile} selectedFile={file} />

                        <button
                            onClick={handleProcess}
                            disabled={!file || isProcessing}
                            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${!file || isProcessing
                                ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                                : 'bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 shadow-lg shadow-green-500/20'
                                }`}
                        >
                            {isProcessing ? (
                                <>Processing...</>
                            ) : (
                                <>
                                    <Play size={20} fill="currentColor" /> Split Subtitles
                                </>
                            )}
                        </button>
                    </div>

                    {/* Right Column: Status & Result */}
                    <div className="lg:col-span-2 flex flex-col gap-6 h-[600px]">
                        <ProcessStatus
                            logs={logs}
                            progress={progress}
                            isProcessing={isProcessing}
                            tokenUsage={0}
                            status={status}
                        />

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {resultCJK && (
                                <SubtitlePreview
                                    onDownload={handleDownloadCJK}
                                    onPreview={() => setIsPreviewCJKOpen(true)}
                                    title="CJK Part"
                                    lineCount={resultCJK.split('\n').length}
                                />
                            )}
                            {resultLatin && (
                                <SubtitlePreview
                                    onDownload={handleDownloadLatin}
                                    onPreview={() => setIsPreviewLatinOpen(true)}
                                    title="Latin Part"
                                    lineCount={resultLatin.split('\n').length}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Preview Modals */}
            <SubtitlePreviewModal
                isOpen={isPreviewCJKOpen}
                onClose={() => setIsPreviewCJKOpen(false)}
                content={resultCJK || ''}
                onDownload={handleDownloadCJK}
                title="CJK Subtitle Preview"
            />

            <SubtitlePreviewModal
                isOpen={isPreviewLatinOpen}
                onClose={() => setIsPreviewLatinOpen(false)}
                content={resultLatin || ''}
                onDownload={handleDownloadLatin}
                title="Latin Subtitle Preview"
            />
        </div>
    );
};

