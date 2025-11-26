import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Settings as SettingsIcon, Edit, Eye } from 'lucide-react';
import { DEFAULT_CLEAN_PATTERNS, DEFAULT_PRE_LLM_PATTERNS, DEFAULT_POST_LLM_PATTERNS } from '../services/subtitle';
import { DEFAULT_PROMPTS, type CustomPrompt } from '../services/prompts';
import type { LLMProviderName } from '../services/llm';

export interface AppSettings {
    customCleanPatterns: string[];
    preLlmPatterns?: string[]; // New: Pre-LLM patterns
    postLlmPatterns?: string[]; // New: Post-LLM patterns
    llmProvider: LLMProviderName;
    llmApiKey: string;
    llmModel: string;
    llmBaseURL?: string;
    customPrompts: CustomPrompt[]; // User's custom prompts
    selectedPromptId: string; // ID of the currently selected prompt
    speakers?: string[];
}

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    settings: AppSettings;
    onSave: (settings: AppSettings) => void;
}

// Pattern descriptions
const PATTERN_DESCRIPTIONS: Record<string, string> = {
    '<[^>]*>': 'HTML tags',
    '\\{\\\\[^}]*\\}': 'ASS style tags',
    '♪': 'Music notes',
    '\\[.*?\\]': 'Square brackets content',
    '\\(.*?\\)': 'Half-width parentheses (sound effects)',
    '（.*?）': 'Full-width parentheses (Japanese subtitles)',
};

// Preset common regex patterns
const PRESET_PATTERNS = [
    { name: 'Angle Brackets', pattern: '《.*?》', description: 'Remove Chinese angle brackets content' },
    { name: 'Speaker Names', pattern: '^[A-Z][a-z]+:\\s*', description: 'Remove speaker names like "John: "' },
    { name: 'Dash Prefix', pattern: '^-\\s*', description: 'Remove leading dash' },
    { name: 'Timestamps', pattern: '\\d{1,2}:\\d{2}:\\d{2}', description: 'Remove timestamp patterns like 1:23:45' },
];

interface PromptEditorProps {
    prompt: CustomPrompt | null;
    onSave: (prompt: CustomPrompt) => void;
    onCancel: () => void;
}

const PromptEditor: React.FC<PromptEditorProps> = ({ prompt, onSave, onCancel }) => {
    const [name, setName] = useState(prompt?.name || '');
    const [content, setContent] = useState(prompt?.content || '');

    useEffect(() => {
        if (prompt) {
            setName(prompt.name);
            setContent(prompt.content);
        }
    }, [prompt]);

    // Lock body scroll when modal is open
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, []);

    if (!prompt) return null;

    const isReadOnly = prompt.isDefault;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-gray-800 rounded-xl border border-gray-600 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl">
                <div className="flex items-center justify-between p-4 border-b border-gray-700 shrink-0">
                    <h3 className="text-lg font-bold text-white">
                        {isReadOnly ? 'View Default Prompt' : (prompt.id ? 'Edit Prompt' : 'New Prompt')}
                    </h3>
                    <button onClick={onCancel} className="text-gray-400 hover:text-white">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-4 space-y-4 overflow-y-auto flex-1">
                    {isReadOnly && (
                        <div className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-3 text-sm text-blue-300">
                            ℹ️ This is a built-in prompt and cannot be modified. You can create a new custom prompt to make changes.
                        </div>
                    )}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-300">Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={isReadOnly}
                            className={`w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none ${isReadOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                            placeholder="My Custom Prompt"
                        />
                    </div>
                    <div className="space-y-2 flex flex-col h-full">
                        <label className="text-sm font-medium text-gray-300">Content</label>
                        <div className="text-xs text-gray-400 mb-1">
                            Available variables: <code className="bg-gray-700 px-1 rounded">{'{{maxMergeCount}}'}</code>, <code className="bg-gray-700 px-1 rounded">{'{{maxGapMs}}'}</code>, <code className="bg-gray-700 px-1 rounded">{'{{input}}'}</code>, <code className="bg-gray-700 px-1 rounded">{'{{speakers}}'}</code>.
                            <br />
                            <span className="text-yellow-500">Note: The prompt MUST instruct the LLM to return a JSON object with a "result" array of ID arrays (e.g., <code>{`{"result": [["1", "2"], ["3"]]}`}</code>) for the merge to work.</span>
                        </div>
                        <textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            disabled={isReadOnly}
                            className={`w-full min-h-[300px] flex-1 bg-gray-900 border border-gray-700 rounded-lg p-3 text-white font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none ${isReadOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                            placeholder="Enter prompt content..."
                        />
                    </div>
                </div>

                <div className="p-4 border-t border-gray-700 flex justify-end gap-3 shrink-0">
                    <button
                        onClick={onCancel}
                        className="px-4 py-2 rounded-lg text-gray-300 hover:bg-gray-700 transition-colors"
                    >
                        {isReadOnly ? 'Close' : 'Cancel'}
                    </button>
                    {!isReadOnly && (
                        <button
                            onClick={() => onSave({ ...prompt, name, content })}
                            disabled={!name.trim() || !content.trim()}
                            className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Save Prompt
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, settings, onSave }) => {
    // Pattern states
    const [localPatterns, setLocalPatterns] = useState<string[]>(settings.customCleanPatterns);
    const [preLlmPatterns, setPreLlmPatterns] = useState<string[]>(settings.preLlmPatterns || DEFAULT_PRE_LLM_PATTERNS);
    const [postLlmPatterns, setPostLlmPatterns] = useState<string[]>(settings.postLlmPatterns || DEFAULT_POST_LLM_PATTERNS);

    // UI state
    const [activePatternTab, setActivePatternTab] = useState<'local' | 'pre-llm' | 'post-llm'>('local');
    const [newPattern, setNewPattern] = useState('');

    // LLM & Prompt states
    const [llmProvider, setLlmProvider] = useState<LLMProviderName>(settings.llmProvider);
    const [llmApiKey, setLlmApiKey] = useState(settings.llmApiKey);
    const [llmModel, setLlmModel] = useState(settings.llmModel);
    const [llmBaseURL, setLlmBaseURL] = useState<string>(settings.llmBaseURL || '');
    const [customPrompts, setCustomPrompts] = useState<CustomPrompt[]>(settings.customPrompts || DEFAULT_PROMPTS);
    const [selectedPromptId, setSelectedPromptId] = useState<string>(settings.selectedPromptId || DEFAULT_PROMPTS[0].id);
    const [editingPrompt, setEditingPrompt] = useState<CustomPrompt | null>(null);
    const [speakers, setSpeakers] = useState<string[]>(settings.speakers || []);
    const [newSpeaker, setNewSpeaker] = useState('');

    // Lock body scroll when modal is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
            return () => {
                document.body.style.overflow = 'unset';
            };
        }
    }, [isOpen]);

    if (!isOpen) return null;

    // Helper to get current active patterns and setter
    const getCurrentPatterns = () => {
        switch (activePatternTab) {
            case 'local': return { patterns: localPatterns, setPatterns: setLocalPatterns, defaultPatterns: DEFAULT_CLEAN_PATTERNS };
            case 'pre-llm': return { patterns: preLlmPatterns, setPatterns: setPreLlmPatterns, defaultPatterns: DEFAULT_PRE_LLM_PATTERNS };
            case 'post-llm': return { patterns: postLlmPatterns, setPatterns: setPostLlmPatterns, defaultPatterns: DEFAULT_POST_LLM_PATTERNS };
        }
    };

    const handleAddPattern = () => {
        if (newPattern.trim()) {
            const { patterns, setPatterns } = getCurrentPatterns();
            if (!patterns.includes(newPattern.trim())) {
                setPatterns([...patterns, newPattern.trim()]);
            }
            setNewPattern('');
        }
    };

    const handleRemovePattern = (index: number) => {
        const { patterns, setPatterns } = getCurrentPatterns();
        setPatterns(patterns.filter((_, i) => i !== index));
    };

    const handleAddPreset = (pattern: string) => {
        const { patterns, setPatterns } = getCurrentPatterns();
        if (!patterns.includes(pattern)) {
            setPatterns([...patterns, pattern]);
        }
    };

    const handleSave = () => {
        onSave({
            customCleanPatterns: localPatterns,
            preLlmPatterns,
            postLlmPatterns,
            llmProvider,
            llmApiKey,
            llmModel,
            llmBaseURL,
            customPrompts,
            selectedPromptId,
            speakers
        });
        onClose();
    };

    const handleSavePrompt = (prompt: CustomPrompt) => {
        if (customPrompts.find(p => p.id === prompt.id)) {
            setCustomPrompts(customPrompts.map(p => p.id === prompt.id ? prompt : p));
        } else {
            setCustomPrompts([...customPrompts, prompt]);
        }
        setEditingPrompt(null);
    };

    const handleDeletePrompt = (id: string) => {
        setCustomPrompts(customPrompts.filter(p => p.id !== id));
        if (selectedPromptId === id) {
            setSelectedPromptId(DEFAULT_PROMPTS[0].id);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-gray-900 rounded-xl border border-gray-700 max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-700">
                    <div className="flex items-center gap-3">
                        <SettingsIcon className="text-blue-400" size={24} />
                        <h2 className="text-2xl font-bold text-white">Subtitle Smart - Settings</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-white transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-8">
                    {/* LLM Configuration Section */}
                    <div className="space-y-4 pb-6 border-b border-gray-700">
                        <h3 className="text-lg font-semibold text-white">LLM API Configuration</h3>
                        <p className="text-sm text-gray-400">
                            Configure your LLM API for subtitle merging and translation. Your API key is stored locally and never sent to third parties.
                        </p>

                        {/* Provider Selection */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">Provider</label>
                            <select
                                value={llmProvider}
                                onChange={(e) => setLlmProvider(e.target.value as LLMProviderName)}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                            >
                                <option value="deepseek">DeepSeek</option>
                                <option value="volcengine">Volcengine</option>
                                <option value="dashscope">DashScope</option>
                            </select>
                        </div>

                        {/* API Key */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">API Key</label>
                            <input
                                type="password"
                                value={llmApiKey}
                                onChange={(e) => setLlmApiKey(e.target.value)}
                                placeholder={`Enter your ${llmProvider} API key`}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                        </div>

                        {/* Model */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">Model</label>
                            <input
                                type="text"
                                value={llmModel}
                                onChange={(e) => setLlmModel(e.target.value)}
                                placeholder={llmProvider === 'deepseek' ? 'deepseek-chat' : llmProvider === 'dashscope' ? 'qwen-turbo' : 'ep-XXXXXXXX (Ark endpoint ID)'}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                            <p className="text-xs text-gray-500">
                                {llmProvider === 'deepseek'
                                    ? 'e.g., deepseek-chat, deepseek-coder'
                                    : llmProvider === 'dashscope'
                                    ? 'e.g., qwen-turbo, qwen-plus'
                                    : 'e.g., Ark endpoint ID (ep-...), Doubao-*'}
                            </p>
                        </div>

                        {/* Base URL */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">Base URL</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={llmBaseURL}
                                    onChange={(e) => setLlmBaseURL(e.target.value)}
                                    placeholder={llmProvider === 'deepseek' ? 'https://api.deepseek.com' : llmProvider === 'volcengine' ? 'https://ark.cn-beijing.volces.com/api/v3' : 'https://dashscope.aliyuncs.com/compatible-mode/v1'}
                                    className="flex-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm"
                                />
                                {llmProvider === 'dashscope' && (
                                    <>
                                        <button
                                            onClick={() => setLlmBaseURL('https://dashscope.aliyuncs.com/compatible-mode/v1')}
                                            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-xs text-gray-300"
                                        >China</button>
                                        <button
                                            onClick={() => setLlmBaseURL('https://dashscope-intl.aliyuncs.com/compatible-mode/v1')}
                                            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-xs text-gray-300"
                                        >International</button>
                                    </>
                                )}
                            </div>
                            <p className="text-xs text-gray-500">Override the default endpoint for the selected provider.</p>
                        </div>
                    </div>

                    {/* Speakers Section */}
                    <div className="space-y-4 pb-6 border-b border-gray-700">
                        <h3 className="text-lg font-semibold text-white">Speakers (Optional)</h3>
                        <p className="text-sm text-gray-400">Provide known speaker names to help the LLM avoid merging lines from different speakers.</p>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">Add Speaker</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={newSpeaker}
                                    onChange={(e) => setNewSpeaker(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            const parts = newSpeaker.split(',').map(s => s.trim()).filter(Boolean);
                                            if (parts.length > 0) {
                                                const set = new Set(speakers);
                                                parts.forEach(p => set.add(p));
                                                setSpeakers(Array.from(set));
                                                setNewSpeaker('');
                                            }
                                        }
                                    }}
                                    placeholder="e.g., John,Mary (comma-separated)"
                                    className="flex-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                                <button
                                    onClick={() => {
                                        const parts = newSpeaker.split(',').map(s => s.trim()).filter(Boolean);
                                        if (parts.length > 0) {
                                            const set = new Set(speakers);
                                            parts.forEach(p => set.add(p));
                                            setSpeakers(Array.from(set));
                                            setNewSpeaker('');
                                        }
                                    }}
                                    disabled={!newSpeaker.trim()}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                                >
                                    Add
                                </button>
                                <button
                                    onClick={() => setSpeakers([])}
                                    className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
                                >
                                    Clear All
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">Current Speakers ({speakers.length})</label>
                            {speakers.length === 0 ? (
                                <p className="text-sm text-gray-500 italic">No speakers configured</p>
                            ) : (
                                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-2">
                                    {speakers.map((spk, idx) => (
                                        <div
                                            key={idx}
                                            className="flex items-center gap-1 bg-gray-800 px-2 py-1 rounded-full border border-gray-700 max-w-[180px]"
                                            title={spk}
                                        >
                                            <span className="text-white text-sm truncate">{spk}</span>
                                            <button
                                                onClick={() => setSpeakers(speakers.filter((_, i) => i !== idx))}
                                                className="text-gray-400 hover:text-red-400"
                                                aria-label={`Remove ${spk}`}
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Prompt Management Section */}
                    <div className="space-y-4 pb-6 border-b border-gray-700">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-semibold text-white">LLM Prompts</h3>
                                <p className="text-sm text-gray-400">
                                    Customize the prompts used for subtitle merging.
                                </p>
                            </div>
                            <button
                                onClick={() => setEditingPrompt({
                                    id: `custom-${Date.now()}`,
                                    name: '',
                                    content: DEFAULT_PROMPTS[0].content,
                                    isDefault: false
                                })}
                                className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition-colors"
                            >
                                <Plus size={16} />
                                New Prompt
                            </button>
                        </div>

                        <div className="space-y-3">
                            {customPrompts.map((prompt) => (
                                <div
                                    key={prompt.id}
                                    className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${selectedPromptId === prompt.id
                                        ? 'bg-blue-900/20 border-blue-500/50'
                                        : 'bg-gray-800 border-gray-700'
                                        }`}
                                >
                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                        <div
                                            onClick={() => setSelectedPromptId(prompt.id)}
                                            className={`w-4 h-4 rounded-full border flex items-center justify-center cursor-pointer ${selectedPromptId === prompt.id
                                                ? 'border-blue-500 bg-blue-500'
                                                : 'border-gray-500'
                                                }`}
                                        >
                                            {selectedPromptId === prompt.id && <div className="w-2 h-2 bg-white rounded-full" />}
                                        </div>
                                        <div className="truncate">
                                            <div className="font-medium text-white truncate">{prompt.name}</div>
                                            <div className="text-xs text-gray-400 truncate">
                                                {prompt.isDefault ? 'Built-in default prompt' : 'Custom prompt'}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 ml-3">
                                        <button
                                            onClick={() => setEditingPrompt(prompt)}
                                            className="p-1.5 text-gray-400 hover:text-blue-400 hover:bg-gray-700 rounded-lg transition-colors"
                                            title="View/Edit"
                                        >
                                            {prompt.isDefault ? <Eye size={16} /> : <Edit size={16} />}
                                        </button>
                                        {!prompt.isDefault && (
                                            <button
                                                onClick={() => handleDeletePrompt(prompt.id)}
                                                className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors"
                                                title="Delete"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Clean Patterns Section */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-white">Clean Patterns (Regex)</h3>
                        <p className="text-sm text-gray-400">
                            Regex patterns to remove unwanted text from subtitles.
                        </p>

                        {/* Pattern Tabs */}
                        <div className="flex space-x-1 bg-gray-800 p-1 rounded-lg">
                            <button
                                onClick={() => setActivePatternTab('local')}
                                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${activePatternTab === 'local' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
                            >
                                Local Strategy
                            </button>
                            <button
                                onClick={() => setActivePatternTab('pre-llm')}
                                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${activePatternTab === 'pre-llm' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
                            >
                                Pre-LLM Filter
                            </button>
                            <button
                                onClick={() => setActivePatternTab('post-llm')}
                                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${activePatternTab === 'post-llm' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
                            >
                                Post-LLM Filter
                            </button>
                        </div>

                        {/* Tab Description */}
                        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-3 text-sm text-gray-300">
                            {activePatternTab === 'local' && "Patterns applied when using Local Strategy. Removes noise before merging."}
                            {activePatternTab === 'pre-llm' && "Applied BEFORE sending text to LLM. Reduces token usage by removing noise, but keep speaker info for context."}
                            {activePatternTab === 'post-llm' && "Applied AFTER LLM processing. Use this to remove speaker labels or final cleanup."}
                        </div>

                        {/* Active Patterns List */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">Active Patterns ({getCurrentPatterns().patterns.length}):</label>
                            {getCurrentPatterns().patterns.length === 0 ? (
                                <p className="text-sm text-gray-500 italic">No patterns configured</p>
                            ) : (
                                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-2">
                                    {getCurrentPatterns().patterns.map((pattern, index) => {
                                        const description = PATTERN_DESCRIPTIONS[pattern];
                                        const maxWidth = Math.min(400, Math.max(120, pattern.length * 8));
                                        return (
                                            <div
                                                key={index}
                                                className="flex items-center gap-1 bg-gray-800 px-2 py-1 rounded-full border border-gray-700"
                                                title={description ? `${pattern} — ${description}` : pattern}
                                                style={{ maxWidth }}
                                            >
                                                <code className="text-blue-400 font-mono text-sm truncate">{pattern}</code>
                                                <button
                                                    onClick={() => handleRemovePattern(index)}
                                                    className="text-gray-400 hover:text-red-400"
                                                    aria-label={`Remove pattern ${pattern}`}
                                                >
                                                    <X size={14} />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Add New Pattern */}
                        <div className="space-y-2 pt-2 border-t border-gray-700">
                            <label className="text-sm font-medium text-gray-300">Add Custom Pattern</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={newPattern}
                                    onChange={(e) => setNewPattern(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleAddPattern()}
                                    placeholder="Enter regex pattern (e.g. <[^>]*>)"
                                    className="flex-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                                <button
                                    onClick={handleAddPattern}
                                    disabled={!newPattern.trim()}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2"
                                >
                                    <Plus size={20} />
                                    Add
                                </button>
                            </div>
                        </div>

                        {/* Presets */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-300">Common Patterns</label>
                            <div className="flex flex-wrap gap-2">
                                {PRESET_PATTERNS.map((preset) => (
                                    <button
                                        key={preset.name}
                                        onClick={() => handleAddPreset(preset.pattern)}
                                        className="px-3 py-1 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-full text-xs text-gray-300 transition-colors"
                                        title={preset.description}
                                    >
                                        + {preset.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-700">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium transition-colors"
                    >
                        Save Settings
                    </button>
                </div>
            </div>

            {/* Prompt Editor Modal */}
            {editingPrompt && (
                <PromptEditor
                    prompt={editingPrompt}
                    onSave={handleSavePrompt}
                    onCancel={() => setEditingPrompt(null)}
                />
            )}
        </div>
    );
};
