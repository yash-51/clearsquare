import { z } from 'zod';

export const maxPlotDimensionsLength = 240;

export const plotDimensionsSchema = z
  .string()
  .trim()
  .max(maxPlotDimensionsLength)
  .regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u);
