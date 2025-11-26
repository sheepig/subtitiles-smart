import React, { useEffect, useState } from 'react';
import { X, Plus, Edit, Eye, HelpCircle } from 'lucide-react';
import { DEFAULT_TRANSLATE_PROMPTS, type CustomPrompt } from '../services/prompts';
import type { LLMProviderName } from '../services/llm';

export interface TranslateSettings {
  modelPath: string;
  customPrompts: CustomPrompt[];
  selectedPromptId: string;
  llmProvider: LLMProviderName;
  llmApiKey: string;
  llmModel: string;
  llmBaseURL?: string;
  speakers?: string[];
  batchSize: number;
}

interface TranslateSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: TranslateSettings;
  onSave: (settings: TranslateSettings) => void;
}

export const TranslateSettingsModal: React.FC<TranslateSettingsModalProps> = ({ isOpen, onClose, settings, onSave }) => {
  const [modelPath, setModelPath] = useState(settings.modelPath);
  const [customPrompts, setCustomPrompts] = useState<CustomPrompt[]>(settings.customPrompts || DEFAULT_TRANSLATE_PROMPTS);
  const [selectedPromptId, setSelectedPromptId] = useState<string>(settings.selectedPromptId || DEFAULT_TRANSLATE_PROMPTS[0].id);
  const [editingPrompt, setEditingPrompt] = useState<CustomPrompt | null>(null);
  const [llmProvider, setLlmProvider] = useState<LLMProviderName>(settings.llmProvider);
  const [llmApiKey, setLlmApiKey] = useState<string>(settings.llmApiKey);
  const [llmModel, setLlmModel] = useState<string>(settings.llmModel);
  const [llmBaseURL, setLlmBaseURL] = useState<string>(settings.llmBaseURL || '');
  const [speakers, setSpeakers] = useState<string[]>(settings.speakers || []);
  const [newSpeaker, setNewSpeaker] = useState('');
  const [batchSize, setBatchSize] = useState<number>(settings.batchSize ?? 200);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = 'unset'; };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave({ modelPath, customPrompts, selectedPromptId, llmProvider, llmApiKey, llmModel, llmBaseURL, speakers, batchSize });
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

  const PromptEditor: React.FC<{ prompt: CustomPrompt | null, onSave: (p: CustomPrompt) => void, onCancel: () => void }> = ({ prompt, onSave, onCancel }) => {
    const [name, setName] = useState(prompt?.name || '');
    const [content, setContent] = useState(prompt?.content || '');
    useEffect(() => { if (prompt) { setName(prompt.name); setContent(prompt.content); } }, [prompt]);
    if (!prompt) return null;
    const isReadOnly = prompt.isDefault;
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
        <div className="bg-gray-800 rounded-xl border border-gray-600 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl">
          <div className="flex items-center justify-between p-4 border-b border-gray-700">
            <h3 className="text-lg font-bold text-white">{isReadOnly ? 'View Default Prompt' : (prompt.id ? 'Edit Prompt' : 'New Prompt')}</h3>
            <button onClick={onCancel} className="text-gray-400 hover:text-white"><X size={20} /></button>
          </div>
          <div className="p-4 space-y-4 overflow-y-auto flex-1">
            {isReadOnly && (
              <div className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-3 text-sm text-blue-300">Built-in prompt. Create a custom prompt to modify.</div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300">Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} disabled={isReadOnly}
                     className={`w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none ${isReadOnly ? 'opacity-50 cursor-not-allowed' : ''}`} />
            </div>
            <div className="space-y-2 flex flex-col h-full">
              <label className="text-sm font-medium text-gray-300">Content</label>
              <textarea value={content} onChange={(e) => setContent(e.target.value)} disabled={isReadOnly}
                        className={`w-full min-h-[300px] flex-1 bg-gray-900 border border-gray-700 rounded-lg p-3 text-white font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none ${isReadOnly ? 'opacity-50 cursor-not-allowed' : ''}`} />
            </div>
          </div>
          <div className="p-4 border-t border-gray-700 flex justify-end gap-3">
            <button onClick={onCancel} className="px-4 py-2 rounded-lg text-gray-300 hover:bg-gray-700">{isReadOnly ? 'Close' : 'Cancel'}</button>
            {!isReadOnly && (
              <button onClick={() => onSave({ ...prompt, name, content })} disabled={!name.trim() || !content.trim()} className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50">Save Prompt</button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-xl border border-gray-700 max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-white">Translate Settings</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white"><X size={24} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <div className="space-y-4 pb-6 border-b border-gray-700">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold text-white">Local Model Path</h3>
              <div className="relative group inline-flex items-center">
                <HelpCircle className="text-gray-400 cursor-pointer" size={18} role="button" aria-label="Local model path help" />
                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-[360px] p-3 rounded-md bg-gray-800 border border-gray-700 text-gray-200 text-xs shadow-xl z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible">
                  Load NLLB via browser-side Transformers.js. Provide the model root directory (e.g., /path/to/nllb-200-distilled-600M). First load may be slow and will cache weights. Runs in a Web Worker to avoid blocking the UI.
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-8 border-r-8 border-b-8 border-l-transparent border-r-transparent border-b-gray-800" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="text" value={modelPath} onChange={(e) => setModelPath(e.target.value)} placeholder="/path/to/nllb-200-distilled-600M"
                     className="flex-1 bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none font-mono text-sm" />
            </div>
          </div>

          <div className="space-y-4 pb-6 border-b border-gray-700">
            <h3 className="text-lg font-semibold text-white">LLM API Configuration</h3>
            <p className="text-sm text-gray-400">Configure your LLM API for translation.</p>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300">Provider</label>
              <select
                value={llmProvider}
                onChange={(e) => setLlmProvider(e.target.value as LLMProviderName)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-purple-500 outline-none"
              >
                <option value="deepseek">DeepSeek</option>
                <option value="volcengine">Volcengine</option>
                <option value="dashscope">DashScope</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300">API Key</label>
              <input
                type="password"
                value={llmApiKey}
                onChange={(e) => setLlmApiKey(e.target.value)}
                placeholder={`Enter your ${llmProvider} API key`}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300">Model</label>
              <input
                type="text"
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                placeholder={llmProvider === 'deepseek' ? 'deepseek-chat' : llmProvider === 'dashscope' ? 'qwen-turbo' : 'ep-XXXXXXXX'}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none"
              />
              <p className="text-xs text-gray-500">
                {llmProvider === 'deepseek' ? 'e.g., deepseek-chat, deepseek-coder' : llmProvider === 'dashscope' ? 'e.g., qwen-turbo, qwen-plus' : 'e.g., Ark endpoint ID (ep-...)'}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300">Base URL</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={llmBaseURL}
                  onChange={(e) => setLlmBaseURL(e.target.value)}
                  placeholder={llmProvider === 'deepseek' ? 'https://api.deepseek.com' : llmProvider === 'volcengine' ? 'https://ark.cn-beijing.volces.com/api/v3' : 'https://dashscope.aliyuncs.com/compatible-mode/v1'}
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none font-mono text-sm"
                />
                {llmProvider === 'dashscope' && (
                  <>
                    <button onClick={() => setLlmBaseURL('https://dashscope.aliyuncs.com/compatible-mode/v1')} className="px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-xs text-gray-300">China</button>
                    <button onClick={() => setLlmBaseURL('https://dashscope-intl.aliyuncs.com/compatible-mode/v1')} className="px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-xs text-gray-300">International</button>
                  </>
                )}
              </div>
              <p className="text-xs text-gray-500">Override the default endpoint for the selected provider.</p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300">API Batch Size</label>
              <input
                type="number"
                min={1}
                max={1000}
                value={batchSize}
                onChange={(e) => setBatchSize(Math.max(1, Math.min(1000, Number(e.target.value) || 200)))}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-purple-500 outline-none"
                placeholder="200"
              />
              <p className="text-xs text-gray-500">Send this many subtitle lines per request (default 200).</p>
            </div>
          </div>

          <div className="space-y-4 pb-6 border-b border-gray-700">
            <h3 className="text-lg font-semibold text-white">Speakers (Optional)</h3>
            <p className="text-sm text-gray-400">Provide known speaker names to help the LLM avoid translating them and use as context.</p>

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
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-white placeholder-gray-500 focus:ring-2 focus:ring-purple-500 outline-none"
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
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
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
                    <div key={idx} className="flex items-center gap-1 bg-gray-800 px-2 py-1 rounded-full border border-gray-700 max-w-[180px]" title={spk}>
                      <span className="text-white text-sm truncate">{spk}</span>
                      <button onClick={() => setSpeakers(speakers.filter((_, i) => i !== idx))} className="text-gray-400 hover:text-red-400" aria-label={`Remove ${spk}`}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Translation Prompts</h3>
                <p className="text-sm text-gray-400">Select or manage translation system prompts.</p>
              </div>
              <button onClick={() => setEditingPrompt({ id: `custom-${Date.now()}`, name: '', content: DEFAULT_TRANSLATE_PROMPTS[0].content, isDefault: false })}
                      className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text白 rounded-lg text-sm">
                <Plus size={16} /> New Prompt
              </button>
            </div>

            <div className="space-y-3">
              {(customPrompts || DEFAULT_TRANSLATE_PROMPTS).map((prompt) => (
                <div key={prompt.id} className={`flex items-center justify-between p-3 rounded-lg border ${selectedPromptId === prompt.id ? 'bg-purple-900/20 border-purple-500/50' : 'bg-gray-800 border-gray-700'}`}>
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div onClick={() => setSelectedPromptId(prompt.id)} className={`w-4 h-4 rounded-full border flex items-center justify-center cursor-pointer ${selectedPromptId === prompt.id ? 'border-purple-500 bg-purple-500' : 'border-gray-500'}`}>
                      {selectedPromptId === prompt.id && <div className="w-2 h-2 bg白 rounded-full" />}
                    </div>
                    <div className="truncate">
                      <div className="font-medium text白 truncate">{prompt.name}</div>
                      <div className="text-xs text-gray-400 truncate">{prompt.isDefault ? 'Built-in default prompt' : 'Custom prompt'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-3">
                    <button onClick={() => setEditingPrompt(prompt)} className="p-1.5 text-gray-400 hover:text-purple-400 hover:bg-gray-700 rounded-lg" title="View/Edit">
                      {prompt.isDefault ? <Eye size={16} /> : <Edit size={16} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-700">
          <button onClick={onClose} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text白 rounded-lg">Cancel</button>
          <button onClick={handleSave} className="px-6 py-2 bg紫-600 hover:bg紫-500 text白 rounded-lg font-medium">Save Settings</button>
        </div>
      </div>

      {editingPrompt && (
        <PromptEditor prompt={editingPrompt} onSave={handleSavePrompt} onCancel={() => setEditingPrompt(null)} />
      )}
    </div>
  );
};
