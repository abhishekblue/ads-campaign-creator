import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function test() {
  try {
    const users = await prisma.user.findMany()
    console.log("Database connected!", users)
  } catch (error) {
    console.error("Database error:", error)
  }
}

test()
