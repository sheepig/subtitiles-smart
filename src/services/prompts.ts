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
   - Merge lines that belong to the same sentence.
   - Do NOT merge lines if they are separated by a \`[GAP]\` marker in the text.
   - Do NOT merge lines if they clearly belong to different speakers.
   - Respect the maximum merge count: do not merge more than {{maxMergeCount}} lines together.

2. **Speaker Handling**:
   - If the text contains speaker names (e.g., "John: Hello"), use this information to prevent merging lines from different speakers.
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
  "4": "- I'm fine.",
  "5": "- Good."
}

Output:
{
  "result": [
    ["1", "2", "3"],
    ["4"],
    ["5"]
  ]
}`
};

export const DEFAULT_PROMPTS: CustomPrompt[] = [DEFAULT_MERGE_PROMPT];

// Helper function to apply variables to prompt template
export function applyPromptVariables(
  template: string,
  variables: Record<string, string | number>
): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value));
  }
  return result;
}
