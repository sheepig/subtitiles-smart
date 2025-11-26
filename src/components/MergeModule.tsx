import React, { useState, useEffect } from 'react';
import { ArrowLeft, Play, Settings as SettingsIcon } from 'lucide-react';
import { FileUpload } from './FileUpload';
import { ProcessStatus, LogEntry } from './ProcessStatus';
import { SettingsModal, type AppSettings } from './SettingsModal';
import { SubtitlePreview } from './SubtitlePreview';
import { SubtitlePreviewModal } from './SubtitlePreviewModal';
import { parseSubtitles, stringifySubtitles, cleanSubtitleText, DEFAULT_CLEAN_PATTERNS, DEFAULT_PRE_LLM_PATTERNS, DEFAULT_POST_LLM_PATTERNS, detectStartIndex } from '../services/subtitle';
import { mergeSubtitles } from '../services/merge';
import { config as configService } from '../services/config';
import type { LLMProviderName } from '../services/llm';

import { DEFAULT_PROMPTS, type CustomPrompt } from '../services/prompts';
import { LANGUAGE_NAMES, type LanguageCode } from '../services/translate';

interface MergeConfig {
    language: LanguageCode;
    maxMergeCount: number;
    maxGapMs: number;
    customCleanPatterns: string[];
    preLlmPatterns: string[]; // New
    postLlmPatterns: string[]; // New
    strategy: 'local' | 'api';
    localLanguageMode?: 'en' | 'other';
    llmProvider: LLMProviderName;
    apiKey: string;
    model: string;
    llmBaseURL?: string;
    customPrompts: CustomPrompt[];
    selectedPromptId: string;
    speakers?: string[];
}

interface MergeModuleProps {
    onBack: () => void;
}

export const MergeModule: React.FC<MergeModuleProps> = ({ onBack }) => {
    const [file, setFile] = useState<File | null>(null);

    const defaultConfig: MergeConfig = {
        language: 'ja',
        maxMergeCount: 3,
        maxGapMs: 3000,
        customCleanPatterns: [...DEFAULT_CLEAN_PATTERNS],
        preLlmPatterns: [...DEFAULT_PRE_LLM_PATTERNS],
        postLlmPatterns: [...DEFAULT_POST_LLM_PATTERNS],
        strategy: 'local',
        localLanguageMode: 'en',
        llmProvider: 'deepseek',
        apiKey: '',
        model: '',
        llmBaseURL: '',
        customPrompts: [...DEFAULT_PROMPTS],
        selectedPromptId: DEFAULT_PROMPTS[0].id,
        speakers: []
    };

    const [config, setConfig] = useState<MergeConfig>(defaultConfig);
    const [isConfigLoaded, setIsConfigLoaded] = useState(false);
    const [persistReady, setPersistReady] = useState(false);
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [progress, setProgress] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const [status, setStatus] = useState('');
    const [tokenUsage, setTokenUsage] = useState(0);
    const [resultContent, setResultContent] = useState<string | null>(null);
    const [startIndex, setStartIndex] = useState<number>(1);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);

    // Load config from Electron store on mount
    useEffect(() => {
        const loadConfig = async () => {
            try {
                const savedConfig = await configService.get<MergeConfig>('subtitleSmartMergeConfig');
                if (savedConfig) {
                    // If saved config has empty patterns, use default patterns
                    if (!savedConfig.customCleanPatterns || savedConfig.customCleanPatterns.length === 0) {
                        savedConfig.customCleanPatterns = [...DEFAULT_CLEAN_PATTERNS];
                    }
                    if (!savedConfig.preLlmPatterns) {
                        savedConfig.preLlmPatterns = [...DEFAULT_PRE_LLM_PATTERNS];
                    }
                    if (!savedConfig.postLlmPatterns) {
                        savedConfig.postLlmPatterns = [...DEFAULT_POST_LLM_PATTERNS];
                    }
                    if (!savedConfig.speakers) {
                        savedConfig.speakers = [];
                    }
                    if (!savedConfig.llmBaseURL) {
                        savedConfig.llmBaseURL = '';
                    }

                    // Sync default prompts: Ensure built-in prompts are always up-to-date
                    if (savedConfig.customPrompts) {
                        // 1. Keep user's custom prompts (isDefault: false)
                        const userPrompts = savedConfig.customPrompts.filter(p => !p.isDefault);
                        // 2. Add latest default prompts from code
                        savedConfig.customPrompts = [...DEFAULT_PROMPTS, ...userPrompts];

                        // Ensure selectedPromptId is valid
                        const allPromptIds = savedConfig.customPrompts.map(p => p.id);
                        if (!allPromptIds.includes(savedConfig.selectedPromptId)) {
                            savedConfig.selectedPromptId = DEFAULT_PROMPTS[0].id;
                        }
                    } else {
                        savedConfig.customPrompts = [...DEFAULT_PROMPTS];
                        savedConfig.selectedPromptId = DEFAULT_PROMPTS[0].id;
                    }

                    setConfig({ ...defaultConfig, ...savedConfig });
                    setPersistReady(true);
                }
            } catch (err) {
                console.warn('Failed to load merge config:', err);
            } finally {
                setIsConfigLoaded(true);
            }
        };
        loadConfig();
    }, []);

    // Save config to Electron store when it changes
    useEffect(() => {
        if (!isConfigLoaded || !persistReady) return; // Save only after loaded or user explicitly saved

        const saveConfig = async () => {
            try {
                await configService.set('subtitleSmartMergeConfig', config);
            } catch (err) {
                console.warn('Failed to save merge config:', err);
            }
        };
        saveConfig();
    }, [config, isConfigLoaded, persistReady]);

    const addLog = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
        setLogs((prev) => [...prev, { timestamp: Date.now(), message, type }]);
    };

    const handleProcess = async () => {
        if (!file) return;
        setIsProcessing(true);
        setProgress(0);
        setTokenUsage(0);
        setLogs([]);
        setResultContent(null);

        try {
            setStatus('Reading file...');
            addLog(`Reading file: ${file.name}`);
            const text = await file.text();

            setStatus('Parsing subtitles...');
            let items = parseSubtitles(text);
            const detectedStartIndex = detectStartIndex(text);
            setStartIndex(detectedStartIndex);
            addLog(`Parsed ${items.length} subtitle items`, 'success');

            // Clean - Apply regex patterns
            // Local Strategy: Use customCleanPatterns (remove noise before merge)
            // API Strategy: Use preLlmPatterns (reduce tokens, keep speaker info)
            if (config.strategy === 'local') {
                setStatus('Cleaning subtitles (Local)...');
                items = items.map(item => ({
                    ...item,
                    text: cleanSubtitleText(item.text, config.customCleanPatterns)
                }));
                addLog('Cleaned subtitles (Local patterns applied)', 'success');
            } else if (config.strategy === 'api') {
                setStatus('Pre-processing subtitles (LLM)...');
                items = items.map(item => ({
                    ...item,
                    text: cleanSubtitleText(item.text, config.preLlmPatterns)
                })).filter(item => item.text.trim().length > 0);
                addLog(`Pre-processed subtitles: ${items.length} lines remaining`, 'success');
            }
            setProgress(30);

            // Merge
            setStatus('Merging subtitles...');
            addLog(`Starting merge with strategy: ${config.strategy}`);
            const mergeResult = await mergeSubtitles(items, {
                strategy: config.strategy,
                language: config.language,
                localLanguageMode: config.localLanguageMode,
                maxMergeCount: (config.strategy === 'local' && config.localLanguageMode === 'other') ? 1 : config.maxMergeCount,
                maxGapMs: config.maxGapMs,
                customPrompt: config.customPrompts?.find(p => p.id === config.selectedPromptId)?.content,
                llmConfig: config.strategy === 'api' ? {
                    provider: config.llmProvider,
                    apiKey: config.apiKey,
                    model: config.model,
                    baseURL: config.llmBaseURL
                } : undefined,
                postLLMPatterns: config.postLlmPatterns,
                speakers: config.speakers,
                startIndex: detectedStartIndex,
                onProgress: (p) => setProgress(30 + p * 0.7),
                onLog: (msg) => {
                    const isError = /\berror:\b/i.test(msg) || /\bstatus\s+(4\d{2}|5\d{2})\b/.test(msg)
                    addLog(msg, isError ? 'error' : 'info')
                }
            });

            items = mergeResult.items;
            if (mergeResult.tokenUsage) {
                setTokenUsage(prev => prev + mergeResult.tokenUsage!);
                addLog(`Merge consumed ${mergeResult.tokenUsage} tokens`);
            }
            addLog(`Merged into ${items.length} coherent sentences`, 'success');

            // Post-Clean - Apply post-LLM patterns (only for API strategy)
            if (config.strategy === 'api') {
                setStatus('Post-processing subtitles...');
                items = items.map(item => ({
                    ...item,
                    text: cleanSubtitleText(item.text, config.postLlmPatterns)
                }));
                addLog('Post-processed subtitles (Post-LLM patterns applied)', 'success');
            }

            // Export
            const output = stringifySubtitles(items, 'srt', detectedStartIndex);
            setResultContent(output);
            setStatus('Completed');
            setProgress(100);
            addLog('Processing finished successfully!', 'success');
            if (tokenUsage > 0) {
                addLog(`Total Token Usage: ${tokenUsage}`, 'info');
            }

        } catch (error: any) {
            console.error(error);
            setStatus('Error');
            addLog(error.message || 'Unknown error occurred', 'error');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDownload = () => {
        if (!resultContent) return;
        const blob = new Blob([resultContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `merged_${file?.name.replace(/\.[^/.]+$/, "")}.srt`;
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
                            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
                                Merge or Filter Subtittles
                            </h1>
                            <p className="text-gray-400 mt-1">Intelligently merge fragmented subtitle lines</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setIsSettingsOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors"
                    >
                        <SettingsIcon size={20} />
                        Settings
                    </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Input & Config */}
                    <div className="lg:col-span-1 space-y-6">
                        <FileUpload onFileSelect={setFile} selectedFile={file} />

                        {/* Config Panel */}
                        <div className="bg-gray-800/50 rounded-xl p-6 space-y-6 backdrop-blur-sm border border-gray-700">
                            <h3 className="text-lg font-semibold text-white">Configuration</h3>

                            {/* Language Selection */}
                            {config.strategy === 'local' ? (
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-300">Local Model Language</label>
                                    <select
                                        value={config.localLanguageMode || 'en'}
                                        onChange={(e) => setConfig({ ...config, localLanguageMode: e.target.value as any })}
                                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        <option value="en">English</option>
                                        <option value="other">Other Languages</option>
                                    </select>
                                    {config.localLanguageMode === 'other' && (
                                        <p className="text-xs text-yellow-300">Local model for non-English runs filter only (no merging).</p>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-300">Source Language</label>
                                    <select
                                        value={config.language}
                                        onChange={(e) => setConfig({ ...config, language: e.target.value as LanguageCode })}
                                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        {(Object.keys(LANGUAGE_NAMES) as LanguageCode[]).map(code => (
                                            <option key={code} value={code}>{LANGUAGE_NAMES[code]}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Strategy Selection */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-300">Merge Strategy</label>
                                <select
                                    value={config.strategy}
                                    onChange={(e) => setConfig({ ...config, strategy: e.target.value as 'local' | 'api' })}
                                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                >
                                    <option value="local">
                                        { (config.localLanguageMode || 'en') === 'other'
                                            ? 'Only filter patterns'
                                            : 'Local (NLP-based, using compromise)' }
                                    </option>
                                    <option value="api">AI Enhanced (LLM)</option>
                                </select>
                            </div>

                            {/* Max Merge Count */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-300">Max Merge Count</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="10"
                                    value={config.strategy === 'local' && (config.localLanguageMode || 'en') !== 'en' ? 1 : config.maxMergeCount}
                                    disabled={config.strategy === 'local' && (config.localLanguageMode || 'en') !== 'en'}
                                    onChange={(e) => setConfig({ ...config, maxMergeCount: parseInt(e.target.value) || 3 })}
                                    className={`w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none ${config.strategy === 'local' && (config.localLanguageMode || 'en') !== 'en' ? 'opacity-50 cursor-not-allowed' : ''
                                        }`}
                                />
                                <p className="text-xs text-gray-500">Maximum number of subtitle entries to merge (2-10)</p>
                            </div>

                            {/* Max Gap */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-300">Max Gap (ms)</label>
                                <input
                                    type="number"
                                    min="500"
                                    max="10000"
                                    step="100"
                                    value={config.maxGapMs}
                                    onChange={(e) => setConfig({ ...config, maxGapMs: parseInt(e.target.value) || 3000 })}
                                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                                <p className="text-xs text-gray-500">Maximum time gap between subtitles to allow merging (500-10000ms)</p>
                            </div>

                            {/* Note about LLM Settings */}
                            {config.strategy === 'api' && (
                                <div className="p-4 bg-blue-900/20 border border-blue-700/50 rounded-lg">
                                    <p className="text-sm text-blue-300">
                                        ⚙️ LLM API configuration is now managed in <strong>Settings</strong>.
                                        Click the Settings icon above to configure your API key and model.
                                    </p>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={handleProcess}
                            disabled={!file || isProcessing}
                            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${!file || isProcessing
                                ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                                : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 shadow-lg shadow-blue-500/20'
                                }`}
                        >
                            {isProcessing ? (
                                <>Processing...</>
                            ) : (
                                <>
                                    <Play size={20} fill="currentColor" /> Start Merging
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
                            tokenUsage={tokenUsage}
                            status={status}
                        />

                        {resultContent && (
                            <SubtitlePreview
                                onDownload={handleDownload}
                                onPreview={() => setIsPreviewOpen(true)}
                                title="Merging Complete"
                                lineCount={resultContent.split('\n').length}
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Settings Modal */}
            <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                settings={{
                    customCleanPatterns: config.customCleanPatterns,
                    llmProvider: config.llmProvider,
                    llmApiKey: config.apiKey,
                    llmModel: config.model,
                    llmBaseURL: config.llmBaseURL,
                    customPrompts: config.customPrompts,
                    selectedPromptId: config.selectedPromptId,
                    preLlmPatterns: config.preLlmPatterns,
                    postLlmPatterns: config.postLlmPatterns,
                    speakers: config.speakers
                }}
                onSave={(settings: AppSettings) => {
                    setConfig({
                        ...config,
                        customCleanPatterns: settings.customCleanPatterns,
                        llmProvider: settings.llmProvider,
                        apiKey: settings.llmApiKey,
                        model: settings.llmModel,
                        llmBaseURL: settings.llmBaseURL,
                        customPrompts: settings.customPrompts,
                        selectedPromptId: settings.selectedPromptId,
                        preLlmPatterns: settings.preLlmPatterns || config.preLlmPatterns,
                        postLlmPatterns: settings.postLlmPatterns || config.postLlmPatterns,
                        speakers: settings.speakers || []
                    });
                    setPersistReady(true);
                }}
            />

            {/* Preview Modal */}
            <SubtitlePreviewModal
                isOpen={isPreviewOpen}
                onClose={() => setIsPreviewOpen(false)}
                content={resultContent || ''}
                onDownload={handleDownload}
                title="Merged Subtitle Preview"
            />
        </div>
    );
};
