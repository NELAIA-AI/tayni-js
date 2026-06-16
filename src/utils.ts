/**
 * Utility functions for TAYNI.
 */

import { existsSync } from 'fs';
import { join } from 'path';
import { homedir, platform } from 'os';

/**
 * Find the TAYNI compiler in common locations.
 */
export async function findCompiler(): Promise<string | null> {
  // Check PATH first via which/where
  const pathCompiler = await findInPath();
  if (pathCompiler) return pathCompiler;
  
  // Check common locations
  const isWindows = platform() === 'win32';
  const home = homedir();
  
  const locations = isWindows ? [
    join(process.env.LOCALAPPDATA ?? '', 'tayni', 'tayni-c.exe'),
    join(process.env.PROGRAMFILES ?? '', 'tayni', 'tayni-c.exe'),
    'C:\\tayni\\tayni-c.exe',
    join(home, 'tayni-c.exe'),
  ] : [
    join(home, '.local', 'bin', 'tayni-c'),
    '/usr/local/bin/tayni-c',
    '/usr/bin/tayni-c',
    join(home, 'bin', 'tayni-c'),
  ];
  
  for (const loc of locations) {
    if (existsSync(loc)) {
      return loc;
    }
  }
  
  return null;
}

async function findInPath(): Promise<string | null> {
  const { spawn } = await import('child_process');
  const isWindows = platform() === 'win32';
  const cmd = isWindows ? 'where' : 'which';
  const name = isWindows ? 'tayni-c.exe' : 'tayni-c';
  
  return new Promise((resolve) => {
    const proc = spawn(cmd, [name], { timeout: 5000 });
    let stdout = '';
    
    proc.stdout.on('data', (data) => { stdout += data.toString(); });
    
    proc.on('close', (code) => {
      if (code === 0 && stdout.trim()) {
        resolve(stdout.trim().split('\n')[0]);
      } else {
        resolve(null);
      }
    });
    
    proc.on('error', () => resolve(null));
  });
}
