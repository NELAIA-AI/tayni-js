/**
 * TAYNI compiler interface.
 */

import { spawn } from 'child_process';
import { writeFile, readFile, unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { Target } from './types.js';
import { findCompiler } from './utils.js';

/**
 * Compilation options.
 */
export interface CompileOptions {
  /** Target platform */
  target?: Target;
  /** Suppress compiler output */
  quiet?: boolean;
}

/**
 * Result of compiling TAYNI source code.
 */
export interface CompileResult {
  success: boolean;
  binary?: Buffer;
  outputPath?: string;
  errors: string[];
  binarySize: number;
}

/**
 * TAYNI compiler interface.
 * 
 * @example
 * ```typescript
 * const compiler = new Compiler();
 * const binary = await compiler.compile(source, { target: 'linux' });
 * ```
 */
export class Compiler {
  private compilerPath: string | null = null;
  
  /**
   * Initialize the compiler.
   * 
   * @param compilerPath - Path to tayni-c compiler (auto-detected if not provided)
   */
  constructor(compilerPath?: string) {
    if (compilerPath) {
      this.compilerPath = compilerPath;
    }
  }
  
  private async getCompilerPath(): Promise<string> {
    if (!this.compilerPath) {
      this.compilerPath = await findCompiler();
    }
    if (!this.compilerPath) {
      throw new Error(
        'TAYNI compiler not found. ' +
        'Install from https://github.com/NELAIA-AI/tayni/releases'
      );
    }
    return this.compilerPath;
  }
  
  /**
   * Compile TAYNI source code to native binary.
   * 
   * @param source - TAYNI source code string
   * @param options - Compilation options
   * @returns Binary data of the compiled executable
   * @throws Error if compilation fails
   */
  async compile(source: string, options: CompileOptions = {}): Promise<Buffer> {
    const result = await this.compileInternal(source, options);
    if (!result.success || !result.binary) {
      throw new Error(result.errors.join('\n'));
    }
    return result.binary;
  }
  
  /**
   * Compile TAYNI source code to a file.
   * 
   * @param source - TAYNI source code string
   * @param outputPath - Path for output executable
   * @param options - Compilation options
   * @returns Compilation result
   */
  async compileToFile(
    source: string,
    outputPath: string,
    options: CompileOptions = {}
  ): Promise<CompileResult> {
    return this.compileInternal(source, options, outputPath);
  }
  
  /**
   * Check TAYNI source code syntax without compiling.
   * 
   * @param source - TAYNI source code string
   * @returns Compilation result with validation status
   */
  async check(source: string): Promise<CompileResult> {
    const compiler = await this.getCompilerPath();
    const tempPath = join(tmpdir(), `tayni-${randomUUID()}.tyn`);
    
    try {
      await writeFile(tempPath, source, 'utf-8');
      
      const result = await this.runCompiler(compiler, [tempPath, '--check', '--json']);
      
      return {
        success: result.exitCode === 0,
        errors: result.exitCode !== 0 ? result.stderr.split('\n').filter(Boolean) : [],
        binarySize: 0
      };
    } finally {
      try { await unlink(tempPath); } catch { /* ignore */ }
    }
  }
  
  private async compileInternal(
    source: string,
    options: CompileOptions,
    outputPath?: string
  ): Promise<CompileResult> {
    const compiler = await this.getCompilerPath();
    const tempSource = join(tmpdir(), `tayni-${randomUUID()}.tyn`);
    const tempOutput = outputPath ?? join(tmpdir(), `tayni-out-${randomUUID()}`);
    
    try {
      await writeFile(tempSource, source, 'utf-8');
      
      const args = [tempSource, '-o', tempOutput];
      
      if (options.target) {
        const targetFlags: Record<Target, string> = {
          'windows': '--emit-pe',
          'linux': '--emit-elf',
          'macos': '--emit-macho',
          'macos-arm64': '--emit-macho-arm64'
        };
        args.push(targetFlags[options.target]);
      }
      
      if (options.quiet !== false) {
        args.push('--quiet');
      }
      
      const result = await this.runCompiler(compiler, args);
      
      if (result.exitCode !== 0) {
        return {
          success: false,
          errors: result.stderr.split('\n').filter(Boolean),
          binarySize: 0
        };
      }
      
      // Determine actual output path (may have .exe added)
      let actualOutput = tempOutput;
      if (options.target === 'windows' && !tempOutput.endsWith('.exe')) {
        const exePath = tempOutput + '.exe';
        if (existsSync(exePath)) {
          actualOutput = exePath;
        }
      }
      
      if (existsSync(actualOutput)) {
        const binary = await readFile(actualOutput);
        
        return {
          success: true,
          binary,
          outputPath: outputPath ? actualOutput : undefined,
          errors: [],
          binarySize: binary.length
        };
      } else {
        return {
          success: false,
          errors: ['Output file not created'],
          binarySize: 0
        };
      }
    } finally {
      try { await unlink(tempSource); } catch { /* ignore */ }
      if (!outputPath) {
        try { await unlink(tempOutput); } catch { /* ignore */ }
        try { await unlink(tempOutput + '.exe'); } catch { /* ignore */ }
      }
    }
  }
  
  private runCompiler(compiler: string, args: string[]): Promise<{
    exitCode: number;
    stdout: string;
    stderr: string;
  }> {
    return new Promise((resolve) => {
      const proc = spawn(compiler, args, { timeout: 60000 });
      
      let stdout = '';
      let stderr = '';
      
      proc.stdout.on('data', (data) => { stdout += data.toString(); });
      proc.stderr.on('data', (data) => { stderr += data.toString(); });
      
      proc.on('close', (code) => {
        resolve({ exitCode: code ?? 1, stdout, stderr });
      });
      
      proc.on('error', (err) => {
        resolve({ exitCode: 1, stdout: '', stderr: err.message });
      });
    });
  }
}
