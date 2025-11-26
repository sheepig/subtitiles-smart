import axios from 'axios';

export interface LLMUsage {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
}

export interface LLMResponse {
    content: string;
    usage?: LLMUsage;
    statusCode?: number;
}

export type LLMProviderName = 'deepseek' | 'volcengine' | 'dashscope';

interface LLMConfig {
    apiKey: string;
    model: string;
    baseURL?: string;
}

const PROVIDER_CONFIGS: Record<LLMProviderName, Partial<LLMConfig>> = {
    deepseek: {
        baseURL: 'https://api.deepseek.com',
        model: 'deepseek-chat',
    },
    volcengine: {
        baseURL: 'https://ark.cn-beijing.volces.com/api/v3',
        // Model for volcengine is usually the endpoint ID, which user must supply
        model: '',
    },
    dashscope: {
        // OpenAI-compatible endpoint (China region). For intl use: https://dashscope-intl.aliyuncs.com/compatible-mode/v1
        baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        model: 'qwen-turbo',
    },
};

export const callLLM = async (
    provider: LLMProviderName,
    config: LLMConfig,
    messages: { role: 'system' | 'user'; content: string }[]
): Promise<LLMResponse> => {
    const baseURL = config.baseURL || PROVIDER_CONFIGS[provider].baseURL;

    try {
        const response = await axios.post(
            `${baseURL}/chat/completions`,
            {
                model: config.model,
                messages,
                stream: false,
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${config.apiKey}`,
                },
                timeout: 60000, // 60s timeout
            }
        );

        const data = response.data;
        const content = data.choices?.[0]?.message?.content || '';
        const usage = data.usage;
        return { content, usage, statusCode: response.status };
    } catch (error: any) {
        const status = error?.response?.status;
        const statusText = error?.response?.statusText;
        const data = error?.response?.data || {};
        const headers = error?.response?.headers || {};
        const code = data?.error?.code || data?.code || undefined;
        const type = data?.error?.type || data?.type || undefined;
        const traceId = headers['x-ds-trace-id'] || headers['x-request-id'] || undefined;
        const message = data?.error?.message || data?.message || error.message || 'Unknown LLM error';
        const parts = [
            `${status ?? 'ERR'}${statusText ? ' ' + statusText : ''}`,
            code ? `code=${code}` : undefined,
            type ? `type=${type}` : undefined,
            traceId ? `trace=${traceId}` : undefined,
            `msg=${message}`,
        ].filter(Boolean);
        throw new Error(parts.join(' | '));
    }
};
