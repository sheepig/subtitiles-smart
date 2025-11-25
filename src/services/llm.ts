import axios from 'axios';

export interface LLMUsage {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
}

export interface LLMResponse {
    content: string;
    usage?: LLMUsage;
}

export type LLMProviderName = 'deepseek' | 'volcengine';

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

        return { content, usage };
    } catch (error: any) {
        console.error('LLM Call Failed:', error);
        throw new Error(error.response?.data?.error?.message || error.message || 'Unknown LLM error');
    }
};
