export enum OperationStatus {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface AuditResult {
  markdown: string;
  timestamp: string;
}

export type TextCategory = 'Labels' | 'Buttons' | 'Navigation' | 'Error/Status';

export enum Platform {
  MOBILE = 'Mobile Phone App',
  DESKTOP = 'Desktop App/Website',
}

export enum AuditSource {
  IMAGE = 'IMAGE',
  URL = 'URL',
}
