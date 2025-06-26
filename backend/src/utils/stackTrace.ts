import { parse } from 'path';

export interface FileLineReference {
  file: string;
  line: number;
  column?: number;
  functionName?: string;
  raw: string;
}

export function extractFileLineReferences(stack?: string): FileLineReference[] {
  if (!stack) return [];
  
  const references: FileLineReference[] = [];
  const lines = stack.split('\n');
  
  // Common stack trace patterns:
  // at functionName (/path/to/file.js:123:45)
  // at /path/to/file.js:123:45
  // at Object.<anonymous> (/path/to/file.js:123:45)
  const stackLinePattern = /at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?/;
  
  for (const line of lines) {
    const match = line.match(stackLinePattern);
    if (match) {
      const [raw, functionName, filePath, lineNum, colNum] = match;
      
      // Skip node internals and node_modules
      if (filePath.includes('node_modules') || 
          filePath.includes('node:') || 
          filePath.startsWith('internal/')) {
        continue;
      }
      
      references.push({
        file: filePath,
        line: parseInt(lineNum, 10),
        column: parseInt(colNum, 10),
        functionName: functionName?.trim(),
        raw: line.trim()
      });
    }
  }
  
  return references;
}

export function getFirstAppReference(stack?: string): FileLineReference | null {
  const references = extractFileLineReferences(stack);
  
  // Find the first reference that's likely from the app code
  for (const ref of references) {
    // Prioritize src/ files
    if (ref.file.includes('/src/')) {
      return ref;
    }
  }
  
  // Return the first reference if no src/ files found
  return references[0] || null;
}

export function formatFileLineReference(ref: FileLineReference): string {
  const fileName = parse(ref.file).base;
  return `${fileName}:${ref.line}`;
}

export function formatFullFileLineReference(ref: FileLineReference): string {
  return `${ref.file}:${ref.line}${ref.column ? ':' + ref.column : ''}`;
}