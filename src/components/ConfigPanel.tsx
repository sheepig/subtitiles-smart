import React from 'react';
import { Settings, Key, Languages, Sparkles, CheckSquare, Square } from 'lucide-react';
import { LLMProviderName } from '../services/llm';

export interface AppConfig {
  enableMerge: boolean;
  enableTranslate: boolean;
  maxMergeCount: number;
  customCleanPatterns: string[];
  mergeStrategy: 'local' | 'api';
  translateStrategy: 'local' | 'api';
  llmProvider: LLMProviderName;
  apiKey: string;
  model: string;
  sourceLang: string;
  targetLang: string;
}

interface ConfigPanelProps {
  config: AppConfig;
  onChange: (config: AppConfig) => void;
}

export const ConfigPanel: React.FC<ConfigPanelProps> = ({ config, onChange }) => {
  const handleChange = (key: keyof AppConfig, value: any) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <div className="bg-gray-800/50 rounded-xl p-6 space-y-6 backdrop-blur-sm border border-gray-700">
      <div className="flex items-center gap-2 text-xl font-semibold text-white mb-4">
        <Settings className="text-blue-400" />
        <h2>Configuration</h2>
      </div>

      {/* Feature Toggles & Strategies */}
      <div className="space-y-6">
        {/* Merge Section */}
        <div className="space-y-3">
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => handleChange('enableMerge', !config.enableMerge)}
          >
            <div className={`transition-colors ${config.enableMerge ? 'text-blue-400' : 'text-gray-500'}`}>
              {config.enableMerge ? <CheckSquare size={20} /> : <Square size={20} />}
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-200 cursor-pointer select-none">
              <Sparkles size={16} className={config.enableMerge ? 'text-blue-400' : 'text-gray-500'} />
              Enable Smart Merge
            </label>
          </div>

          {config.enableMerge && (
            <div className="pl-8 space-y-3">
              <select
                value={config.mergeStrategy}
                onChange={(e) => handleChange('mergeStrategy', e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="local">Local (Heuristic)</option>
                <option value="api">AI Enhanced (LLM)</option>
              </select>

              <div className="space-y-2">
                <label className="text-xs text-gray-400">Max Merge Count</label>
                <input
                  type="number"
                  min="2"
                  max="10"
                  value={config.maxMergeCount}
                  onChange={(e) => handleChange('maxMergeCount', parseInt(e.target.value) || 3)}
                  className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="3"
                />
                <p className="text-xs text-gray-500">Maximum number of subtitle entries to merge together (2-10)</p>
              </div>
            </div>
          )}
        </div>

        {/* Translate Section */}
        <div className="space-y-3">
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => handleChange('enableTranslate', !config.enableTranslate)}
          >
            <div className={`transition-colors ${config.enableTranslate ? 'text-blue-400' : 'text-gray-500'}`}>
              {config.enableTranslate ? <CheckSquare size={20} /> : <Square size={20} />}
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-200 cursor-pointer select-none">
              <Languages size={16} className={config.enableTranslate ? 'text-blue-400' : 'text-gray-500'} />
              Enable Translation
            </label>
          </div>

          {config.enableTranslate && (
            <div className="pl-8">
              <select
                value={config.translateStrategy}
                onChange={(e) => handleChange('translateStrategy', e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="local">Local (Mock/Basic)</option>
                <option value="api">AI Enhanced (LLM)</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* LLM Settings (Only if API is selected in enabled features) */}
      {((config.enableMerge && config.mergeStrategy === 'api') || (config.enableTranslate && config.translateStrategy === 'api')) && (
        <div className="space-y-4 pt-4 border-t border-gray-700">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">LLM Settings</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs text-gray-400">Provider</label>
              <div className="flex gap-2">
                <button
                  onClick={() => handleChange('llmProvider', 'deepseek')}
                  className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center gap-2 transition-colors ${config.llmProvider === 'deepseek' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                >
                  DeepSeek
                </button>
                <button
                  onClick={() => handleChange('llmProvider', 'volcengine')}
                  className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center gap-2 transition-colors ${config.llmProvider === 'volcengine' ? 'bg-purple-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                >
                  Volcengine
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-gray-400">Model Name</label>
              <input
                type="text"
                value={config.model}
                onChange={(e) => handleChange('model', e.target.value)}
                placeholder={config.llmProvider === 'deepseek' ? 'deepseek-chat' : 'ep-2024...'}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-gray-400">
              <Key size={14} /> API Key
            </label>
            <input
              type="password"
              value={config.apiKey}
              onChange={(e) => handleChange('apiKey', e.target.value)}
              placeholder={`Enter your ${config.llmProvider} API Key`}
              className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none font-mono"
            />
          </div>
        </div>
      )}

      {/* Language Settings */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-700">
        <div className="space-y-2">
          <label className="text-xs text-gray-400">Source Language</label>
          <select
            value={config.sourceLang}
            onChange={(e) => handleChange('sourceLang', e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white outline-none"
          >
            <option value="ja">Japanese</option>
            <option value="en">English</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-xs text-gray-400">Target Language</label>
          <select
            value={config.targetLang}
            onChange={(e) => handleChange('targetLang', e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white outline-none"
          >
            <option value="zh">Chinese (Simplified)</option>
            <option value="en">English</option>
            <option value="ja">Japanese</option>
          </select>
        </div>
      </div>
    </div>
  );
};
