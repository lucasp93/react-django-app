export type FieldValues = Record<string, string | boolean>;

export interface FieldOption {
    value: string;
    label: string;
}

export interface FieldConfig {
    /** Field name in the API. */
    name: string;
    label: string;
    type?: 'text' | 'email' | 'url' | 'password' | 'select' | 'checkbox';
    required?: boolean;
    options?: FieldOption[];
}

export interface ResourceItem {
    id: number | string;
    [field: string]: unknown;
}
