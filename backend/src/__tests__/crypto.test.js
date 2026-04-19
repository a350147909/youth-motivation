const { hashPassword, verifyPassword } = require('../utils/crypto')

describe('Password Operations', () => {
  test('should hash password successfully', async () => {
    const hash = await hashPassword('password123')
    expect(hash).toBeTruthy()
    expect(hash).not.toBe('password123')
  })

  test('should verify correct password', async () => {
    const hash = await hashPassword('password123')
    const isValid = await verifyPassword('password123', hash)
    expect(isValid).toBe(true)
  })

  test('should reject incorrect password', async () => {
    const hash = await hashPassword('password123')
    const isValid = await verifyPassword('wrongpassword', hash)
    expect(isValid).toBe(false)
  })

  test('hashes should be unique (salt)', async () => {
    const hash1 = await hashPassword('password123')
    const hash2 = await hashPassword('password123')
    expect(hash1).not.toBe(hash2)
  })
})