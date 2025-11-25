# Test Directory

This directory contains all unit tests for the Subtitle Smart application.

## Structure

```
test/
├── merge.test.ts       # Tests for subtitle merging functionality
└── README.md           # This file
```

## Running Tests

```bash
# Run all tests in watch mode
npm test

# Run tests with UI
npm run test:ui

# Run tests with coverage report
npm run test:coverage
```

## Writing Tests

All test files should:
- Be placed in this `test/` directory
- Use the naming convention `*.test.ts` or `*.spec.ts`
- Import modules from `../src/` using relative paths
- Use Vitest's testing framework

Example:
```typescript
import { describe, it, expect } from 'vitest';
import { functionToTest } from '../src/services/example';

describe('Feature Name', () => {
  it('should do something', () => {
    expect(functionToTest()).toBe(expected);
  });
});
```

## Current Test Coverage

- ✅ **Subtitle Merging** (`merge.test.ts`)
  - 18 test cases covering:
    - Empty content handling
    - Japanese text merging
    - English text merging
    - Max merge count limits
    - Timeline preservation
    - Edge cases
    - Real-world scenarios

## See Also

- [TESTING.md](../TESTING.md) - Detailed testing documentation
- [vitest.config.ts](../vitest.config.ts) - Test configuration
