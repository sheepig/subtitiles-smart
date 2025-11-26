import React from 'react';
import { Merge, Languages, Scissors, ArrowLeft } from 'lucide-react';

interface ModuleSelectorProps {
    onSelectModule: (module: 'merge' | 'translate' | 'split') => void;
}

export const ModuleSelector: React.FC<ModuleSelectorProps> = ({ onSelectModule }) => {
    return (
        <div className="min-h-screen bg-gray-950 text-white p-8 flex items-center justify-center">
            <div className="max-w-5xl w-full">
                {/* Header */}
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent mb-4">
                        Subtitle Smart
                    </h1>
                    <p className="text-gray-400 text-lg">Choose a module to get started</p>
                </div>

                {/* Module Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Merge Module */}
                    <button
                        onClick={() => onSelectModule('merge')}
                        className="group bg-gradient-to-br from-blue-500/10 to-blue-600/10 hover:from-blue-500/20 hover:to-blue-600/20 border-2 border-blue-500/30 hover:border-blue-400/50 rounded-2xl p-8 transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-blue-500/20"
                    >
                        <div className="flex flex-col items-center text-center space-y-4">
                            <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center group-hover:bg-blue-500/30 transition-colors">
                                <Merge size={40} className="text-blue-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">Merge or Filter Subtittles</h2>
                                <p className="text-gray-400">
                                    Intelligently merge fragmented subtitle lines into coherent sentences using NLP
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2 justify-center mt-4">
                                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-xs rounded-full">Smart Merging</span>
                                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-xs rounded-full">NLP Powered</span>
                                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-xs rounded-full">Custom Filters</span>
                            </div>
                        </div>
                    </button>

                    {/* Translate Module */}
                    <button
                        onClick={() => onSelectModule('translate')}
                        className="group bg-gradient-to-br from-purple-500/10 to-purple-600/10 hover:from-purple-500/20 hover:to-purple-600/20 border-2 border-purple-500/30 hover:border-purple-400/50 rounded-2xl p-8 transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-purple-500/20"
                    >
                        <div className="flex flex-col items-center text-center space-y-4">
                            <div className="w-20 h-20 bg-purple-500/20 rounded-full flex items-center justify-center group-hover:bg-purple-500/30 transition-colors">
                                <Languages size={40} className="text-purple-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">Translate Subtitles</h2>
                                <p className="text-gray-400">
                                    Translate subtitle files while preserving timing and formatting
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2 justify-center mt-4">
                                <span className="px-3 py-1 bg-purple-500/20 text-purple-300 text-xs rounded-full">AI Translation</span>
                                <span className="px-3 py-1 bg-purple-500/20 text-purple-300 text-xs rounded-full">Multi-Language</span>
                                <span className="px-3 py-1 bg-purple-500/20 text-purple-300 text-xs rounded-full">Time Sync</span>
                            </div>
                        </div>
                    </button>

                    {/* Split Module */}
                    <button
                        onClick={() => onSelectModule('split')}
                        className="group bg-gradient-to-br from-green-500/10 to-green-600/10 hover:from-green-500/20 hover:to-green-600/20 border-2 border-green-500/30 hover:border-green-400/50 rounded-2xl p-8 transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-green-500/20"
                    >
                        <div className="flex flex-col items-center text-center space-y-4">
                            <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center group-hover:bg-green-500/30 transition-colors">
                                <Scissors size={40} className="text-green-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">Split Bilingual Subtitles</h2>
                                <p className="text-gray-400">
                                    Separate bilingual subtitles into two files without modifying content
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2 justify-center mt-4">
                                <span className="px-3 py-1 bg-green-500/20 text-green-300 text-xs rounded-full">CJK & Latin</span>
                                <span className="px-3 py-1 bg-green-500/20 text-green-300 text-xs rounded-full">Non-destructive</span>
                                <span className="px-3 py-1 bg-green-500/20 text-green-300 text-xs rounded-full">Dual Export</span>
                            </div>
                        </div>
                    </button>
                </div>

                {/* Version Info */}
                <div className="text-center mt-12 text-gray-500 text-sm">
                    v1.0.0
                </div>
            </div>
        </div>
    );
};
