import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { bindInputSchema, bindOutputSchema, listOutputSchema, publicBindingSchema } from '../src/schemas.js';

describe('MediaTools binding schemas', () => {
  it('compiles public schemas with the application strict validator', () => {
    const ajv = new Ajv2020({ strict: true, allErrors: true });
    for (const schema of [bindInputSchema, publicBindingSchema, bindOutputSchema, listOutputSchema]) {
      expect(() => ajv.compile(schema)).not.toThrow();
    }
  });

  it('requires exactly one original identity for requests and public bindings', () => {
    const ajv = new Ajv2020({ strict: true });
    const request = ajv.compile(bindInputSchema);
    const binding = ajv.compile(publicBindingSchema);
    const input = { bindingId: 'binding', canvasId: 'canvas', target: { kind: 'image', x: 0, y: 0 } };
    const output = {
      bindingId: 'binding',
      canvasId: 'canvas',
      outputIndex: 0,
      elementId: 'binding',
      itemId: 'binding',
      status: 'queued'
    };
    for (const validate of [request, binding]) {
      const base = validate === request ? input : output;
      expect(validate({ ...base, runId: 'historical-image' })).toBe(true);
      expect(validate({ ...base, operationId: 'canonical-operation' })).toBe(true);
      expect(validate(base)).toBe(false);
      expect(validate({ ...base, runId: 'historical-image', operationId: 'canonical-operation' })).toBe(false);
    }
  });
});
