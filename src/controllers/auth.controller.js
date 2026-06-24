import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import createHttpError from 'http-errors'
import prisma from '../../prisma/client.js'

// Генерація access токена (15 хвилин)
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  )
}

// Генерація refresh токена (7 днів)
const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  )
}

// Встановлення рефреш токена в HttpOnly куку
const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 днів у мілісекундах
  })
}

export const register = async (req, res, next) => {
  try {
    const { username, password, name } = req.body

    // Перевірка на наявність користувача з таким username
    const existingUser = await prisma.user.findUnique({
      where: { username },
    })

    if (existingUser) {
      throw createHttpError(409, 'User with this username already exists')
    }

    // Хешування пароля
    const hashedPassword = await bcrypt.hash(password, 10)

    // Створення нового користувача
    const user = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        name,
      },
    })

    // Генерація токенів
    const accessToken = generateAccessToken(user)
    const refreshToken = generateRefreshToken(user)

    // Збереження refresh токена в базі
    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
      },
    })

    // Встановлення куки та відправка відповіді
    setRefreshTokenCookie(res, refreshToken)

    res.status(201).json({
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
      },
      accessToken,
      refreshToken,
    })
  } catch (error) {
    next(error)
  }
}

export const login = async (req, res, next) => {
  try {
    const { username, password } = req.body

    // Пошук користувача за username
    const user = await prisma.user.findUnique({
      where: { username },
    })

    if (!user) {
      throw createHttpError(401, 'Invalid credentials')
    }

    // Перевірка пароля
    const isPasswordValid = await bcrypt.compare(password, user.password)
    if (!isPasswordValid) {
      throw createHttpError(401, 'Invalid credentials')
    }

    // Генерація токенів
    const accessToken = generateAccessToken(user)
    const refreshToken = generateRefreshToken(user)

    // Заміна рефреш-токена в базі (старі токени видаляються)
    await prisma.refreshToken.deleteMany({
      where: { userId: user.id },
    })

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
      },
    })

    // Встановлення куки та відправка відповіді
    setRefreshTokenCookie(res, refreshToken)

    res.json({
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
      },
      accessToken,
      refreshToken,
    })
  } catch (error) {
    next(error)
  }
}

export const refresh = async (req, res, next) => {
  try {
    // Пошук рефреш-токена спочатку в cookies, потім в body
    const token = req.cookies?.refreshToken || req.body?.refreshToken

    if (!token) {
      throw createHttpError(401, 'Refresh token is missing')
    }

    let decoded
    try {
      decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET)
    } catch (err) {
      throw createHttpError(401, 'Invalid refresh token')
    }

    // Перевірка наявності токена в базі даних
    const dbToken = await prisma.refreshToken.findUnique({
      where: { token },
      include: { user: true },
    })

    if (!dbToken) {
      throw createHttpError(401, 'Refresh token not found in database')
    }

    // Ротація токенів (видалення старого, створення нового)
    await prisma.refreshToken.delete({
      where: { token },
    })

    const user = dbToken.user
    const newAccessToken = generateAccessToken(user)
    const newRefreshToken = generateRefreshToken(user)

    await prisma.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: user.id,
      },
    })

    // Встановлення куки та відправка відповіді
    setRefreshTokenCookie(res, newRefreshToken)

    res.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    })
  } catch (error) {
    next(error)
  }
}

export const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken

    if (token) {
      // Видаляємо токен з бази даних
      await prisma.refreshToken.delete({
        where: { token },
      }).catch(() => {}) // Ігноруємо помилку, якщо токен уже видалено
    }

    // Очищення куки
    res.clearCookie('refreshToken')
    res.json({ message: 'Logged out successfully' })
  } catch (error) {
    next(error)
  }
}

export const me = async (req, res, next) => {
  try {
    const { password, ...userWithoutPassword } = req.user
    res.json(userWithoutPassword)
  } catch (error) {
    next(error)
  }
}
