import React, { useState, useEffect } from 'react';
import { ArrowLeft, Play, Settings as SettingsIcon } from 'lucide-react';
import { FileUpload } from './FileUpload';
import { ProcessStatus, LogEntry } from './ProcessStatus';
import { TranslateSettingsModal, type TranslateSettings } from './TranslateSettingsModal';
import { SubtitlePreview } from './SubtitlePreview';
import { SubtitlePreviewModal } from './SubtitlePreviewModal';
import { parseSubtitles, stringifySubtitles, DEFAULT_CLEAN_PATTERNS, detectStartIndex } from '../services/subtitle';
import { translateLocal, translateAPI, LANGUAGE_NAMES, type LanguageCode } from '../services/translate';
import { config as configService } from '../services/config';
import type { LLMProviderName } from '../services/llm';
import { DEFAULT_TRANSLATE_PROMPTS } from '../services/prompts';

interface TranslateConfig {
    strategy: 'local' | 'api';
    sourceLang: LanguageCode;
    targetLang: LanguageCode;
    modelPath: string;
    customCleanPatterns: string[];
    llmProvider: LLMProviderName;
    apiKey: string;
    model: string;
    customPrompts: any[];
    selectedPromptId: string;
}

interface TranslateModuleProps {
    onBack: () => void;
}

// Language codes in display order
const LANGUAGE_CODES: LanguageCode[] = ['en', 'zh-CN', 'hi', 'es', 'fr', 'ar', 'bn', 'pt', 'ru', 'ur', 'id', 'de', 'ja', 'tr', 'ko', 'mr', 'te', 'ta', 'vi', 'it'];

export const TranslateModule: React.FC<TranslateModuleProps> = ({ onBack }) => {
    const [file, setFile] = useState<File | null>(null);

    const defaultConfig: TranslateConfig = {
        strategy: 'local',
        sourceLang: 'ja',
        targetLang: 'en',
        modelPath: '',
        customCleanPatterns: [...DEFAULT_CLEAN_PATTERNS],
        llmProvider: 'deepseek',
        apiKey: '',
        model: '',
        customPrompts: [...DEFAULT_TRANSLATE_PROMPTS],
        selectedPromptId: DEFAULT_TRANSLATE_PROMPTS[0].id
    };

    const [config, setConfig] = useState<TranslateConfig>(defaultConfig);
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
                const savedConfig = await configService.get<TranslateConfig>('subtitleSmartTranslateConfig');
                if (savedConfig) {
                    // If saved config has empty patterns, use default patterns
                    if (!savedConfig.customCleanPatterns || savedConfig.customCleanPatterns.length === 0) {
                        savedConfig.customCleanPatterns = [...DEFAULT_CLEAN_PATTERNS];
                    }
                    if (!savedConfig.customPrompts) {
                        savedConfig.customPrompts = [...DEFAULT_TRANSLATE_PROMPTS];
                        savedConfig.selectedPromptId = DEFAULT_TRANSLATE_PROMPTS[0].id;
                    } else {
                        const userPrompts = savedConfig.customPrompts.filter((p: any) => !p.isDefault);
                        savedConfig.customPrompts = [...DEFAULT_TRANSLATE_PROMPTS, ...userPrompts];
                        const allIds = savedConfig.customPrompts.map((p: any) => p.id);
                        if (!allIds.includes(savedConfig.selectedPromptId)) {
                            savedConfig.selectedPromptId = DEFAULT_TRANSLATE_PROMPTS[0].id;
                        }
                    }
                    setConfig({ ...defaultConfig, ...savedConfig });
                    setPersistReady(true);
                }
            } catch (err) {
                console.warn('Failed to load translate config:', err);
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
                await configService.set('subtitleSmartTranslateConfig', config);
            } catch (err) {
                console.warn('Failed to save translate config:', err);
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
            setProgress(10);

            // Translate
            setStatus('Translating subtitles...');
            addLog(`Starting translation: ${LANGUAGE_NAMES[config.sourceLang]} → ${LANGUAGE_NAMES[config.targetLang]}`);
            addLog(`Strategy: ${config.strategy === 'local' ? 'Browser-based (NLLB-200)' : 'API (LLM)'}`);

            if (config.strategy === 'local') {
                items = await translateLocal(items, {
                    sourceLang: config.sourceLang,
                    targetLang: config.targetLang,
                    modelPath: config.modelPath,
                    customCleanPatterns: config.customCleanPatterns,
                    onProgress: (p) => setProgress(10 + p * 0.9) // 10% -> 100%
                });
                addLog(`Translated ${items.length} subtitles locally`, 'success');
            } else {
                const result = await translateAPI(items, {
                    sourceLang: config.sourceLang,
                    targetLang: config.targetLang,
                    llmProvider: config.llmProvider,
                    apiKey: config.apiKey,
                    model: config.model,
                    customCleanPatterns: config.customCleanPatterns,
                    systemPrompt: config.customPrompts?.find((p: any) => p.id === config.selectedPromptId)?.content,
                    onProgress: (p) => setProgress(10 + p * 0.9),
                    onLog: (msg) => {
                        const isError = /\berror:\b/i.test(msg) || /\bstatus\s+(4\d{2}|5\d{2})\b/.test(msg)
                        addLog(msg, isError ? 'error' : 'info')
                    }
                });
                items = result.items;
                setTokenUsage(result.tokenUsage);
                addLog(`Translated ${items.length} subtitles via API`, 'success');
                addLog(`Tokens used: ${result.tokenUsage}`, 'info');
            }

            // Export
            const output = stringifySubtitles(items, 'srt', detectedStartIndex);
            setResultContent(output);
            setStatus('Completed');
            setProgress(100);
            addLog('Translation finished successfully!', 'success');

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
        a.download = `translated_${config.sourceLang}_to_${config.targetLang}_${file?.name.replace(/\.[^/.]+$/, "")}.srt`;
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
                            <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-purple-600 bg-clip-text text-transparent">
                                Translate Subtitles
                            </h1>
                            <p className="text-gray-400 mt-1">Professional subtitle translation with 20 languages</p>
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
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-300">Source Language</label>
                                    <select
                                        value={config.sourceLang}
                                        onChange={(e) => setConfig({ ...config, sourceLang: e.target.value as LanguageCode })}
                                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-purple-500 outline-none"
                                    >
                                        {LANGUAGE_CODES.map(code => (
                                            <option key={code} value={code}>{LANGUAGE_NAMES[code]}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-300">Target Language</label>
                                    <select
                                        value={config.targetLang}
                                        onChange={(e) => setConfig({ ...config, targetLang: e.target.value as LanguageCode })}
                                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-purple-500 outline-none"
                                    >
                                        {LANGUAGE_CODES.map(code => (
                                            <option key={code} value={code}>{LANGUAGE_NAMES[code]}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Strategy Selection */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-300">Translation Strategy</label>
                                <select
                                    value={config.strategy}
                                    onChange={(e) => setConfig({ ...config, strategy: e.target.value as 'local' | 'api' })}
                                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-purple-500 outline-none"
                                >
                                    <option value="local">Local (Browser-based)</option>
                                    <option value="api">API (LLM)</option>
                                </select>
                            </div>

                            {/* Local Strategy: Model Path */}
                            {config.strategy === 'local' && (
                                <div className="space-y-2 pt-4 border-t border-gray-700">
                                    <label className="text-xs text-gray-400">Model Path</label>
                                    <input
                                        type="text"
                                        value={config.modelPath}
                                        onChange={(e) => setConfig({ ...config, modelPath: e.target.value })}
                                        placeholder="/path/to/nllb-200-distilled-600M"
                                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none font-mono text-sm"
                                    />
                                    <p className="text-xs text-gray-500">Local path to NLLB-200 model directory</p>
                                </div>
                            )}

                            {/* API Strategy: LLM Config */}
                            {config.strategy === 'api' && (
                                <div className="space-y-4 pt-4 border-t border-gray-700">
                                    <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">LLM Settings</h4>

                                    {/* Provider */}
                                    <div className="space-y-2">
                                        <label className="text-xs text-gray-400">Provider</label>
                                        <select
                                            value={config.llmProvider}
                                            onChange={(e) => setConfig({ ...config, llmProvider: e.target.value as any })}
                                            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-purple-500 outline-none"
                                        >
                                            <option value="deepseek">DeepSeek</option>
                                            <option value="volcengine">Volcengine</option>
                                            <option value="dashscope">DashScope</option>
                                        </select>
                                    </div>

                                    {/* Model */}
                                    <div className="space-y-2">
                                        <label className="text-xs text-gray-400">Model</label>
                                        <input
                                            type="text"
                                            value={config.model}
                                            onChange={(e) => setConfig({ ...config, model: e.target.value })}
                                            placeholder={config.llmProvider === 'deepseek' ? 'deepseek-chat' : config.llmProvider === 'dashscope' ? 'qwen-turbo' : 'ep-2024...'}
                                            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none"
                                        />
                                    </div>


                                    {/* API Key */}
                                    <div className="space-y-2">
                                        <label className="text-xs text-gray-400">API Key</label>
                                        <input
                                            type="password"
                                            value={config.apiKey}
                                            onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                                            placeholder={`Enter your ${config.llmProvider} API Key`}
                                            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none font-mono"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={handleProcess}
                            disabled={!file || isProcessing || (config.strategy === 'local' && !config.modelPath) || (config.strategy === 'api' && (!config.apiKey || !config.model))}
                            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${!file || isProcessing || (config.strategy === 'local' && !config.modelPath) || (config.strategy === 'api' && (!config.apiKey || !config.model))
                                ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                                : 'bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 shadow-lg shadow-purple-500/20'
                                }`}
                        >
                            {isProcessing ? (
                                <>Processing...</>
                            ) : (
                                <>
                                    <Play size={20} fill="currentColor" /> Start Translation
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
                                title="Translation Complete"
                                lineCount={resultContent.split('\n').length}
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Settings Modal */}
            <TranslateSettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                settings={{
                    modelPath: config.modelPath,
                    customPrompts: config.customPrompts,
                    selectedPromptId: config.selectedPromptId
                }}
                onSave={(settings: TranslateSettings) => {
                    setConfig({
                        ...config,
                        modelPath: settings.modelPath,
                        customPrompts: settings.customPrompts,
                        selectedPromptId: settings.selectedPromptId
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
                title="Translated Subtitle Preview"
            />
        </div>
    );
};
