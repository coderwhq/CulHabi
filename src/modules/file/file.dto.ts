import { z } from 'zod'

export const FileSchema = z.object({
  id: z.string(),
  originalName: z.string(),
  storedName: z.string(),
  filePath: z.string(),
  fileSize: z.number(),
  mimeType: z.string().nullable(),
})

export type FileDto = z.infer<typeof FileSchema>