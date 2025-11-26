import React, { useEffect, useRef } from 'react';
import { Terminal, Loader2, Coins } from 'lucide-react';

export interface LogEntry {
    timestamp: number;
    message: string;
    type: 'info' | 'success' | 'error';
}

interface ProcessStatusProps {
    logs: LogEntry[];
    progress: number;
    isProcessing: boolean;
    tokenUsage: number;
    status: string;
}

export const ProcessStatus: React.FC<ProcessStatusProps> = ({
    logs,
    progress,
    isProcessing,
    tokenUsage,
    status,
}) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [logs]);

    return (
        <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden flex flex-col h-full">
            {/* Header */}
            <div className="bg-gray-800 px-4 py-3 flex items-center justify-between border-b border-gray-700">
                <div className="flex items-center gap-2 text-gray-200 font-medium">
                    <Terminal size={18} />
                    <span>Process Status</span>
                </div>
                {tokenUsage > 0 && (
                    <div className="flex items-center gap-1.5 text-yellow-400 text-sm bg-yellow-400/10 px-2 py-1 rounded-md">
                        <Coins size={14} />
                        <span>{tokenUsage} Tokens</span>
                    </div>
                )}
            </div>

            {/* Progress Bar */}
            {isProcessing && (
                <div className="h-1 w-full bg-gray-800">
                    <div
                        className="h-full bg-blue-500 transition-all duration-300 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            )}

            {/* Status Text */}
            <div className="px-4 py-2 bg-gray-800/50 text-sm text-gray-400 border-b border-gray-700 flex items-center gap-2">
                {isProcessing ? <Loader2 size={14} className="animate-spin" /> : <div className="w-3.5" />}
                {status || 'Ready'}
            </div>

            {/* Logs */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs"
                style={{ maxHeight: '300px', minHeight: '150px' }}
            >
                {logs.length === 0 && (
                    <div className="text-gray-600 italic">Waiting for tasks...</div>
                )}
                {logs.map((log, idx) => {
                    const isTokenNotice = /consumed\s+\d+\s+tokens/i.test(log.message);
                    return (
                        <div key={idx} className="flex gap-2">
                            <span className="text-gray-600 shrink-0">
                                [{new Date(log.timestamp).toLocaleTimeString()}]
                            </span>
                            {isTokenNotice ? (
                                <span className="text-yellow-300 font-semibold flex items-center gap-1">
                                    <Coins size={12} /> {log.message}
                                </span>
                            ) : (
                                <span
                                    className={
                                        log.type === 'error'
                                            ? 'text-red-400'
                                            : log.type === 'success'
                                                ? 'text-green-400'
                                                : 'text-gray-300'
                                    }
                                >
                                    {log.message}
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
