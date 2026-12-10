import { z } from 'zod';

/** Los formularios mandan "" en los campos numéricos vacíos: eso significa "sin dato", no 0. */
const optionalNumber = (schema: z.ZodNumber) => z.preprocess((value) => (value === '' || value === null || value === undefined ? undefined : value), z.coerce.number().pipe(schema).optional());
const optionalText = z.string().trim().optional().transform((value) => value || undefined);

export const productInputSchema = z.object({
  name: z.string().trim().min(1, 'Ingresá el nombre.'),
  barcode: optionalText,
  brand: optionalText,
  price: z.coerce.number().finite().nonnegative('El precio no puede ser negativo.'),
  cost: optionalNumber(z.number().finite().nonnegative('El costo no puede ser negativo.')),
  minStock: optionalNumber(z.number().int('El stock mínimo debe ser un número entero.').nonnegative()),
  measure: optionalNumber(z.number().finite().nonnegative()),
  unit: optionalText,
  supplierId: optionalText,
});
export type ProductInput = z.infer<typeof productInputSchema>;
