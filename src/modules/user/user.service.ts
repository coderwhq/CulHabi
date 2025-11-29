import { eq } from 'drizzle-orm'
import { hash, compare } from 'bcryptjs'
import { db } from '../../db/client.js'
import { users } from '../../db/schema.js'
import { createQueue } from '../../lib/queue.js'
import { USER_QUEUE_NAME, type UserJobData } from './user.worker.js'
import type { CreateUserDto, UpdateUserDto, LoginUserDto } from './user.dto.js'

const userQueue = createQueue<UserJobData>(USER_QUEUE_NAME)

export const userService = {
  async create(data: CreateUserDto) {
    const existing = await db.query.users.findFirst({
      where: eq(users.phone, data.phone)
    })

    if (existing) {
      throw new Error('User with this phone already exists')
    }

    const hashedPassword = await hash(data.password, 10)

    const [user] = await db.insert(users).values({
      ...data,
      password: hashedPassword
    }).returning()

    await userQueue.add('welcome', {
      userId: user.id,
      action: 'WELCOME_EMAIL'
    })

    return user
  },

  async login(data: LoginUserDto) {
    const user = await db.query.users.findFirst({
      where: eq(users.phone, data.phone)
    })

    if (!user?.password) {
      throw new Error('Invalid credentials')
    }

    const isValid = await compare(data.password, user.password)

    if (!isValid) {
      throw new Error('Invalid credentials')
    }

    return user
  },

  async findById(id: string) {
    return db.query.users.findFirst({
      where: eq(users.id, id)
    })
  },

  async update(id: string, data: UpdateUserDto) {
    const [user] = await db.update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning()
    
    return user
  }
}