
require('dotenv').config()

const express = require('express')
const cors = require('cors')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const nodemailer = require('nodemailer')
const crypto = require('crypto')
const pool = require('./db')

const app = express()

app.use(cors())
app.use(express.json())

// Gmail transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
})

// Verify Gmail connection
transporter.verify((error) => {
  if (error) {
    console.error('Gmail connection failed:', error.message)
  } else {
    console.log('Gmail connection successful!')
  }
})

// Home route
app.get('/', (req, res) => {
  res.send('Authentication API is running!')
})

// Database test
app.get('/api/db-test', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()')

    res.json({
      message: 'Database connected successfully!',
      time: result.rows[0].now
    })
  } catch (error) {
    console.error('Database test error:', error.message)

    res.status(500).json({
      message: 'Database connection failed'
    })
  }
})

// Create users table
app.post('/api/create-table', async (req, res) => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `)

    res.json({
      message: 'Users table created successfully!'
    })
  } catch (error) {
    console.error('Create table error:', error.message)

    res.status(500).json({
      message: 'Table creation failed'
    })
  }
})

// Signup
app.post('/api/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body

    if (!name || !email || !password) {
      return res.status(400).json({
        message: 'All fields are required'
      })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const result = await pool.query(
      `INSERT INTO users (name, email, password)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [name, email, hashedPassword]
    )

    res.status(201).json({
      message: 'Signup successful!',
      user: result.rows[0]
    })
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Email already registered'
      })
    }

    console.error('Signup error:', error.message)

    res.status(500).json({
      message: 'Signup failed'
    })
  }
})

// Signin
app.post('/api/signin', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      })
    }

    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    )

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    const user = result.rows[0]
    const isMatch = await bcrypt.compare(password, user.password)

    if (!isMatch) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    )

    res.json({
      message: 'Signin successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    })
  } catch (error) {
    console.error('Signin error:', error.message)

    res.status(500).json({
      message: 'Signin failed'
    })
  }
})

// Forgot Password
app.post('/api/forgot-password', async (req, res) => {
  try {
    const { email } = req.body

    if (!email) {
      return res.status(400).json({
        message: 'Please enter your email address'
      })
    }

    const result = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    )

    if (result.rows.length === 0) {
      console.log('Forgot password requested for an unregistered email')

      return res.json({
        message: 'If the account exists, a reset link has been sent.'
      })
    }

    const userId = result.rows[0].id

    const resetToken = crypto.randomBytes(32).toString('hex')

    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex')

    const expiry = new Date(Date.now() + 15 * 60 * 1000)

    await pool.query(
      `INSERT INTO password_reset_tokens
       (user_id, token, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, hashedToken, expiry]
    )

    const resetLink =
      `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`

    const mailInfo = await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Reset Your Password',
      html: `
        <h2>Password Reset Request</h2>
        <p>You requested to reset your password.</p>
        <p>Click the link below to create a new password:</p>
        <a href="${resetLink}">Reset My Password</a>
        <p>This link expires in 15 minutes and can only be used once.</p>
        <p>If you did not request this, please ignore this email.</p>
      `
    })

    console.log('Password reset email sent successfully!')
    console.log('Email message ID:', mailInfo.messageId)
    console.log('Email response:', mailInfo.response)

    res.json({
      message: 'If the account exists, a reset link has been sent.'
    })
  } catch (error) {
    console.error('Forgot password error:', error.message)

    res.status(500).json({
      message: 'Unable to send reset email. Please try again.'
    })
  }
})

// Reset Password
app.post('/api/reset-password', async (req, res) => {
  let client

  try {
    const { token, password } = req.body

    if (!token || !password) {
      return res.status(400).json({
        message: 'Token and new password are required'
      })
    }

    const passwordPattern =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S{8,}$/

    if (!passwordPattern.test(password)) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters, uppercase, lowercase, number and special character'
      })
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex')

    client = await pool.connect()

    await client.query('BEGIN')

    const result = await client.query(
      `DELETE FROM password_reset_tokens
       WHERE token = $1 AND expires_at > NOW()
       RETURNING user_id`,
      [hashedToken]
    )

    if (result.rows.length === 0) {
      await client.query('ROLLBACK')

      return res.status(400).json({
        message: 'Reset link is invalid or has expired. Please request a new one.'
      })
    }

    const userId = result.rows[0].user_id

    const hashedPassword = await bcrypt.hash(password, 10)

    await client.query(
      'UPDATE users SET password = $1 WHERE id = $2',
      [hashedPassword, userId]
    )

    await client.query('COMMIT')

    res.json({
      message: 'Password reset successful! Please sign in with your new password.'
    })
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK')
    }

    console.error('Reset password error:', error.message)

    res.status(500).json({
      message: 'Password reset failed. Please try again.'
    })
  } finally {
    if (client) {
      client.release()
    }
  }
})

// Create tables and start server
async function startServer() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `)

    console.log('Users table ready!')

    await pool.query(`
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token VARCHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `)

    console.log('Password reset table ready!')

    const PORT = process.env.PORT || 5000

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`)
    })
  } catch (error) {
    console.error('Server startup failed:', error.message)
    process.exit(1)
  }
}

startServer()
