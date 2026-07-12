export type CrudResource = 'departments' | 'locations' | 'situations' | 'users';

export interface SelectOption { value: string; label: string; }

export interface CrudField {
  key: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'select' | 'checkbox';
  required?: boolean;
  requiredOnCreate?: boolean;
  maxLength?: number;
  options?: SelectOption[];
  tablePath?: string;
  formPath?: string;
  hideInTable?: boolean;
}

export interface CrudDefinition {
  resource: CrudResource;
  title: string;
  singular: string;
  fields: CrudField[];
}

export type EntityRow = Record<string, unknown> & { id: string };
