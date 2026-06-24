import { Router } from 'express'
import {
  register,
  login,
  refresh,
  logout,
  me,
} from '../controllers/auth.controller.js'
import {
  registerValidator,
  loginValidator,
  refreshValidator,
} from '../validators/auth.validators.js'
import { authenticate } from '../middleware/auth.middleware.js'

const router = Router()

/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: Унікальний ID користувача
 *         username:
 *           type: string
 *           description: Унікальне ім'я користувача (логін)
 *         name:
 *           type: string
 *           description: Ім'я користувача
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Дата створення акаунту
 *     RegisterRequest:
 *       type: object
 *       required:
 *         - username
 *         - password
 *         - name
 *       properties:
 *         username:
 *           type: string
 *           minLength: 3
 *           maxLength: 30
 *           description: Логін користувача
 *         password:
 *           type: string
 *           minLength: 6
 *           description: Пароль користувача
 *         name:
 *           type: string
 *           minLength: 2
 *           description: Ім'я користувача
 *     LoginRequest:
 *       type: object
 *       required:
 *         - username
 *         - password
 *       properties:
 *         username:
 *           type: string
 *           description: Логін користувача
 *         password:
 *           type: string
 *           description: Пароль користувача
 *     AuthResponse:
 *       type: object
 *       properties:
 *         user:
 *           type: object
 *           properties:
 *             id:
 *               type: integer
 *             username:
 *               type: string
 *             name:
 *               type: string
 *         accessToken:
 *           type: string
 *           description: JWT Access Token (дійсний 15 хв)
 *         refreshToken:
 *           type: string
 *           description: JWT Refresh Token (дійсний 7 днів)
 *     RefreshRequest:
 *       type: object
 *       properties:
 *         refreshToken:
 *           type: string
 *           description: Рефреш токен (необов'язковий, якщо передається в HttpOnly cookie)
 *     RefreshResponse:
 *       type: object
 *       properties:
 *         accessToken:
 *           type: string
 *           description: Новий JWT Access Token
 *         refreshToken:
 *           type: string
 *           description: Новий JWT Refresh Token
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Реєстрація нового користувача
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: Користувач успішно зареєстрований, повернуто пару токенів
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Помилка валідації вхідних даних
 *       409:
 *         description: Користувач з таким username вже існує
 */
router.post('/register', registerValidator, register)

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Вхід користувача (автентифікація)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Успішний вхід, повернуто пару токенів
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Помилка валідації вхідних даних
 *       401:
 *         description: Невірний логін або пароль (Invalid credentials)
 */
router.post('/login', loginValidator, login)

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Оновлення пари токенів (Access + Refresh)
 *     tags: [Auth]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RefreshRequest'
 *     responses:
 *       200:
 *         description: Успішно оновлено токени (ротація виконана)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RefreshResponse'
 *       401:
 *         description: Рефреш токен недійсний, прострочений або відсутній в базі
 */
router.post('/refresh', refreshValidator, refresh)

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Вихід із системи (деавторизація)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Успішний вихід, куку очищено та токен деактивовано
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Logged out successfully
 *       401:
 *         description: Неавторизований запит (відсутній або невалідний access token)
 */
router.post('/logout', authenticate, logout)

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Отримання профілю поточного користувача
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Дані автентифікованого користувача
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       401:
 *         description: Неавторизований запит (відсутній або невалідний access token)
 */
router.get('/me', authenticate, me)

export default router
