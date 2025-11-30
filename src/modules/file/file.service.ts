import { eq } from 'drizzle-orm'
import { writeFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../../db/client.js'
import { File as FileTable } from '../../db/schema.js'

export const fileService = {
  async upload(file: File) {
    const fileId = createId()
    const extension = extname(file.name)
    const storedName = `${fileId}${extension}`
    const filePath = join('uploads', storedName)

    const buffer = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(buffer))

    const [record] = await db.insert(FileTable).values({
      id: fileId,
      originalName: file.name,
      storedName,
      filePath,
      fileSize: file.size,
      mimeType: file.type,
    }).returning()

    return record
  },

  async findById(id: string) {
    return db.query.File.findFirst({
      where: eq(FileTable.id, id)
    })
  }
}