import { eq } from 'drizzle-orm'
import { hash, compare } from 'bcryptjs'
import { db } from '../../db/client.js'
import { User } from '../../db/schema.js'
import { createQueue } from '../../lib/queue.js'
import { USER_QUEUE_NAME, type UserJobData } from './user.worker.js'
import type { CreateUserDto, UpdateUserDto, LoginUserDto } from './user.dto.js'

const userQueue = createQueue<UserJobData>(USER_QUEUE_NAME)

export const userService = {
  async create(data: CreateUserDto) {
    const existing = await db.query.User.findFirst({
      where: eq(User.phone, data.phone)
    })

    if (existing) {
      throw new Error('User with this phone already exists')
    }

    const hashedPassword = await hash(data.password, 10)

    const [user] = await db.insert(User).values({
      ...data,
      password: hashedPassword
    }).returning()

    await userQueue.add('welcome', {
      userId: user.id,
      action: 'WELCOME_EMAIL'
    })

    const { password: _password, ...userWithoutPassword } = user
    return userWithoutPassword
  },

  async login(data: LoginUserDto) {
    const user = await db.query.User.findFirst({
      where: eq(User.phone, data.phone)
    })

    if (!user?.password) {
      throw new Error('Invalid credentials')
    }

    const isValid = await compare(data.password, user.password)

    if (!isValid) {
      throw new Error('Invalid credentials')
    }

    const { password: _password, ...userWithoutPassword } = user
    return userWithoutPassword
  },

  async findById(id: string) {
    return db.query.User.findFirst({
      where: eq(User.id, id),
      columns: {
        id: true,
        name: true,
        phone: true,
        avatar: true,
        createdAt: true,
        updatedAt: true,
      },
    })
  },

  async update(id: string, data: UpdateUserDto) {
    const [user] = await db.update(User)
      .set(data)
      .where(eq(User.id, id))
      .returning()
    
    if (!user) return null

    const { password: _password, ...userWithoutPassword } = user
    return userWithoutPassword
  }
}