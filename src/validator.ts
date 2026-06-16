/**
 * TAYNI source code validator.
 */

import { spawn } from 'child_process';
import { writeFile, unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { findCompiler } from './utils.js';

/**
 * Result of validating TAYNI source code.
 */
export interface ValidationResult {
  valid: boolean;
  nodeCount: number;
  errors: string[];
  warnings: string[];
}

/**
 * Validate TAYNI source code.
 * 
 * @param source - TAYNI source code string
 * @param compilerPath - Path to tayni-c compiler (auto-detected if not provided)
 * @returns Validation result
 */
export async function validate(
  source: string,
  compilerPath?: string
): Promise<ValidationResult> {
  const compiler = compilerPath ?? await findCompiler();
  
  if (!compiler) {
    return {
      valid: false,
      nodeCount: 0,
      errors: ['TAYNI compiler not found. Install from https://github.com/NELAIA-AI/tayni'],
      warnings: []
    };
  }
  
  const tempPath = join(tmpdir(), `tayni-${randomUUID()}.tyn`);
  
  try {
    await writeFile(tempPath, source, 'utf-8');
    
    const result = await runCompiler(compiler, [tempPath, '--check', '--json']);
    
    if (result.exitCode === 0) {
      try {
        const data = JSON.parse(result.stdout);
        return {
          valid: true,
          nodeCount: data.nodes ?? 0,
          errors: [],
          warnings: []
        };
      } catch {
        return {
          valid: true,
          nodeCount: 0,
          errors: [],
          warnings: []
        };
      }
    } else {
      const errors = result.stderr
        .split('\n')
        .filter(line => line.startsWith('E:'));
      
      return {
        valid: false,
        nodeCount: 0,
        errors,
        warnings: []
      };
    }
  } finally {
    try {
      await unlink(tempPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

interface CompilerOutput {
  exitCode: number;
  stdout: string;
  stderr: string;
}

function runCompiler(compiler: string, args: string[]): Promise<CompilerOutput> {
  return new Promise((resolve) => {
    const proc = spawn(compiler, args, { timeout: 30000 });
    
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
