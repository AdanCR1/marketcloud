export type DynamicFieldType =
  | "text"
  | "number"
  | "boolean"
  | "radio"
  | "select"
  | "textarea";

export interface DynamicFieldConfig {
  name: string;
  label: string;
  type: DynamicFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  suffix?: string;
  defaultValue?: unknown;
}

export interface JsonSchemaProperty {
  type: "string" | "number" | "integer" | "boolean";
  title?: string;
  description?: string;
  enum?: string[];
  uiWidget?: DynamicFieldType;
  suffix?: string;
  default?: unknown;
}

export interface BusinessModelJsonSchema {
  type: "object";
  required?: string[];
  properties: Record<string, JsonSchemaProperty>;
  additionalProperties?: boolean;
}

export const NICHE_JSON_SCHEMAS: Record<string, BusinessModelJsonSchema> = {
  tecnologia: {
    type: "object",
    required: ["marca"],
    properties: {
      marca: {
        type: "string",
        title: "Marca",
        description: "Ej: Samsung, Apple, Xiaomi, Sony...",
      },
      modelo: {
        type: "string",
        title: "Modelo",
        description: "Ej: Galaxy S24, WH-1000XM5...",
      },
      garantia_meses: {
        type: "integer",
        title: "Garantía",
        suffix: "meses",
        default: 12,
      },
      condicion: {
        type: "string",
        title: "Estado del equipo",
        enum: ["Nuevo sellado", "Open Box", "Reacondicionado"],
        uiWidget: "radio",
        default: "Nuevo sellado",
      },
    },
    additionalProperties: false,
  },
};

export function parseSchemaToFields(
  schema: BusinessModelJsonSchema
): DynamicFieldConfig[] {
  const requiredSet = new Set(schema.required ?? []);
  const fields: DynamicFieldConfig[] = [];

  for (const [key, prop] of Object.entries(schema.properties)) {
    let fieldType: DynamicFieldType = "text";

    if (prop.uiWidget) {
      fieldType = prop.uiWidget;
    } else if (prop.type === "boolean") {
      fieldType = "boolean";
    } else if (prop.type === "number" || prop.type === "integer") {
      fieldType = "number";
    } else if (prop.enum && prop.enum.length > 0) {
      fieldType = prop.enum.length <= 4 ? "radio" : "select";
    }

    fields.push({
      name: key,
      label: prop.title ?? key.replace(/_/g, " "),
      type: fieldType,
      required: requiredSet.has(key),
      placeholder: prop.description,
      options: prop.enum,
      suffix: prop.suffix,
      defaultValue: prop.default,
    });
  }

  return fields;
}

export function getFieldsForNiche(_niche?: string): DynamicFieldConfig[] {
  return parseSchemaToFields(NICHE_JSON_SCHEMAS.tecnologia);
}
