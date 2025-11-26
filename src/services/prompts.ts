// Default and custom prompts for LLM-based subtitle merging

export interface CustomPrompt {
  id: string;
  name: string;
  content: string;
  isDefault: boolean;
}

export const DEFAULT_MERGE_PROMPT: CustomPrompt = {
  id: 'default-merge',
  name: 'Default Merge Prompt',
  isDefault: true,
  content: `You are an expert subtitle editor. Your task is to merge fragmented subtitle lines into coherent sentences while preserving the original meaning and timing as much as possible.

### Input Format
You will receive a JSON object where keys are subtitle IDs and values are subtitle text.

You may also receive a list of speaker names: {{speakers}}. Treat it as hints only.

### Actual Input
Here is the actual input data you MUST use for deciding merges:
{{input}}

### Output Format
You must strictly return a JSON object with the following structure:
{
  "result": [
    ["id1", "id2"],   // Merge these lines
    ["id3"],        // Keep this line as is
    ["id4", "id5", "id6"] // Merge these three lines
  ]
}

### Rules
1. **Merge Logic**:
   - Merge lines that form a single, complete sentence.
   - Do NOT merge lines if they are separated by a \`[GAP]\` marker.
   - Do NOT merge lines if they likely belong to different speakers.
   - Use a conservative approach: when unsure, do not merge.
   - Respect the maximum merge count: do not merge more than {{maxMergeCount}} lines together.

2. **Speaker Handling**:
   - Speaker labels may be present and their formats are not fixed. Infer them robustly from context.
   - Use {{speakers}} only as non-binding hints; do not assume any specific label pattern.
   - If two adjacent lines are likely from different speakers, do not merge.
   - Do NOT remove speaker names in the output structure (we only need the IDs).

3. **Content Cleaning**:
   - Ignore music notes (♪), sound effects, or non-dialogue text when deciding to merge, but you don't need to output the cleaned text, just the IDs.

4. **Completeness**:
   - Every input ID must appear exactly once in the output "result" array.
   - Preserve the original order of IDs.

### Example
Input:
{
  "1": "Hello,",
  "2": "how are",
  "3": "you?",
  "4": "I'm fine.",
  "5": "Good.",
  "6": "(Narrator)",
  "7": "Once upon a time..."
}

Output:
{
  "result": [
    ["1", "2", "3"],
    ["4"],
    ["5"],
    ["6"],
    ["7"]
  ]
}`
};

export const DEFAULT_PROMPTS: CustomPrompt[] = [DEFAULT_MERGE_PROMPT];

export const DEFAULT_TRANSLATE_PROMPT: CustomPrompt = {
  id: 'default-translate',
  name: 'Default Translate Prompt',
  isDefault: true,
  content: `You are a professional subtitle translator.

### Languages
- Source: {{sourceLang}}
- Target: {{targetLang}}

### Speakers
- The following speaker names are provided: {{speakers}}
- Do NOT translate speaker names; keep them exactly as in the input.

### Input Format
You will receive a JSON object where keys are subtitle IDs (strings) and values are subtitle text lines.

### Actual Input
{{input}}

### Output Format
Return strictly a JSON object where:
- Keys are the same subtitle IDs received in the input
- Values are the translated text for each ID into {{targetLang}}
- Do NOT include extra fields, comments, or prose
- Do NOT wrap the result object with additional properties

### Rules
1. Preserve meaning; keep the translation concise and natural.
2. Do NOT add timestamps or labels.
3. Do NOT translate the speaker names (e.g., "John:"); keep them intact if present.
4. Maintain punctuation reasonably for the target language.
`
};

export const DEFAULT_TRANSLATE_PROMPTS: CustomPrompt[] = [DEFAULT_TRANSLATE_PROMPT];

// Helper function to apply variables to prompt template
export function applyPromptVariables(
  template: string,
  variables: Record<string, string | number>
): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`\{\{${key}\}\}`, 'g'), String(value));
  }
  return result;
}
