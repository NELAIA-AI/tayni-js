# tayni

JavaScript/TypeScript bindings for **TAYNI** (Typed AI Native Instructions) - a graph-based language for AI code generation that produces tiny native executables.

## Installation

```bash
npm install tayni
```

## Quick Start

```typescript
import { Compiler, validate } from 'tayni';

// Validate TAYNI code
const source = `
.msg: "Hello from TAYNI!\\n"
.len: 18
.out: PRT .msg .len
`;

const result = await validate(source);
if (result.valid) {
  console.log(`Valid TAYNI code with ${result.nodeCount} nodes`);
}

// Compile to native executable
const compiler = new Compiler();
const binary = await compiler.compile(source, { target: 'linux' });
await fs.writeFile('hello', binary);
```

## Features

- **Validate** TAYNI source code
- **Compile** to native executables (Windows PE, Linux ELF, macOS Mach-O)
- **Cross-compile** from any platform to any target
- **Zero dependencies** - produced binaries have no runtime requirements
- **TypeScript** - Full type definitions included

## API Reference

### `validate(source: string): Promise<ValidationResult>`

Validate TAYNI source code without compiling.

```typescript
import { validate } from 'tayni';

const result = await validate('.x: 42');
console.log(result.valid);      // true
console.log(result.nodeCount);  // 1
console.log(result.errors);     // []
```

### `Compiler`

Main compiler interface.

```typescript
import { Compiler } from 'tayni';

const compiler = new Compiler();

// Compile to Buffer
const binary = await compiler.compile(source, { target: 'windows' });

// Compile to file
await compiler.compileToFile(source, 'output.exe', { target: 'windows' });

// Check syntax only
const result = await compiler.check(source);
```

### Targets

| Target | Description |
|--------|-------------|
| `windows` | Windows x64 PE executable |
| `linux` | Linux x64 ELF executable |
| `macos` | macOS x64 Mach-O executable |
| `macos-arm64` | macOS ARM64 (Apple Silicon) |

## Integration with AI Frameworks

### LangChain.js

```typescript
import { DynamicTool } from 'langchain/tools';
import { Compiler } from 'tayni';

const compiler = new Compiler();

const tayniTool = new DynamicTool({
  name: 'tayni_compile',
  description: 'Compile TAYNI code to native executable',
  func: async (code: string) => {
    const binary = await compiler.compile(code, { target: 'linux' });
    return `Compiled ${binary.length} bytes`;
  }
});
```

### Vercel AI SDK

```typescript
import { tool } from 'ai';
import { z } from 'zod';
import { Compiler, validate } from 'tayni';

const compiler = new Compiler();

const compileTayni = tool({
  description: 'Compile TAYNI code to native executable',
  parameters: z.object({
    code: z.string(),
    target: z.enum(['windows', 'linux', 'macos', 'macos-arm64'])
  }),
  execute: async ({ code, target }) => {
    const validation = await validate(code);
    if (!validation.valid) {
      return { error: validation.errors.join('\\n') };
    }
    const binary = await compiler.compile(code, { target });
    return { size: binary.length, target };
  }
});
```

## Binary Sizes

TAYNI produces extremely small executables:

| Platform | Hello World Size |
|----------|------------------|
| Linux ELF | 145 bytes |
| Windows PE | 1 KB |
| macOS x64 | 4 KB |
| macOS ARM64 | 16 KB |

## Links

- [TAYNI Compiler](https://github.com/NELAIA-AI/tayni)
- [TAYNI MCP Server](https://github.com/NELAIA-AI/tayni-mcp)
- [Python Package](https://github.com/NELAIA-AI/tayni-py)

## License

MIT
