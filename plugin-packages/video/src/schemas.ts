import { CANVAS_MUTATION_RECEIPT_SCHEMA, type JsonObject, type JsonSchema } from '@agentcanvas/plugin-sdk';

export const assetReferenceSchema: JsonObject = {
  type: 'object',
  additionalProperties: false,
  required: ['type', 'project'],
  properties: {
    type: { const: 'asset' },
    project: { type: 'string', minLength: 1, maxLength: 128 },
    assetId: { type: 'string', minLength: 1, maxLength: 128 },
    assetKey: { type: 'string', minLength: 1, maxLength: 512 },
    assetBaseUrl: { type: 'string', minLength: 1, maxLength: 2048 }
  }
};

const sourceSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['rootId', 'path'],
  properties: {
    rootId: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,63}$' },
    path: {
      type: 'string',
      minLength: 1,
      maxLength: 4096,
      description: 'Slash-separated path to an MP4, WebM or GIF below the selected root.'
    }
  }
};

export const videoDataSchema: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  required: ['controls', 'autoplay', 'loop', 'muted'],
  oneOf: [
    { properties: { source: true }, required: ['source'] },
    { properties: { assetRef: true }, required: ['assetRef'] }
  ],
  properties: {
    source: sourceSchema,
    assetRef: assetReferenceSchema,
    posterAssetRef: { anyOf: [assetReferenceSchema, { type: 'null' }] },
    caption: { type: ['string', 'null'], maxLength: 2_000 },
    alt: { type: ['string', 'null'], maxLength: 2_000 },
    controls: { type: 'boolean' },
    autoplay: { type: 'boolean' },
    loop: { type: 'boolean' },
    muted: { type: 'boolean' }
  }
};

export const videoStyleSchema: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  properties: {
    background: { type: ['string', 'null'] },
    borderColor: { type: ['string', 'null'] },
    borderWidth: { type: ['number', 'null'] },
    borderRadius: { type: ['number', 'null'] },
    color: { type: ['string', 'null'] }
  }
};

export const placeVideoInputSchema: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  required: ['canvasId', 'source', 'x', 'y'],
  properties: {
    canvasId: { type: 'string', minLength: 1 },
    id: { type: 'string', minLength: 1 },
    source: sourceSchema,
    caption: { type: ['string', 'null'], maxLength: 2_000 },
    alt: { type: ['string', 'null'], maxLength: 2_000 },
    controls: {
      type: 'boolean',
      default: true,
      description: 'Show transport controls. The mute toggle is always available.'
    },
    autoplay: { type: 'boolean', default: true },
    loop: { type: 'boolean', description: 'Defaults to true for GIF and false for video.' },
    muted: { type: 'boolean', default: true },
    x: { type: 'number' },
    y: { type: 'number' },
    width: { type: ['number', 'null'] },
    height: { type: ['number', 'null'] },
    zIndex: { type: ['number', 'null'] },
    rotation: { type: ['number', 'null'] },
    opacity: { type: ['number', 'null'] },
    locked: { type: ['boolean', 'null'] },
    style: { anyOf: [videoStyleSchema, { type: 'null' }] },
    metadata: { type: 'object' },
    expectedRevision: { type: 'integer', minimum: 0 }
  }
};

export const mutationOutputSchema: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  required: ['canvasId', 'elementId', 'revision', 'inspectionSummary'],
  properties: {
    elementId: { type: 'string' },
    ...(CANVAS_MUTATION_RECEIPT_SCHEMA.properties as JsonObject)
  }
};
