import { validateSignIn } from './validate'

const ok = { name: 'Mr. Ashby', zipcode: '20817', email: 'a@example.com', password: 'pw' }

describe('validateSignIn', () => {
  it('needs only email and password to sign in', () => {
    expect(validateSignIn('member', 'signIn', { ...ok, name: '', zipcode: '' })).toBeNull()
    expect(validateSignIn('member', 'signIn', { ...ok, email: '' })).toMatch(/email/)
    expect(validateSignIn('caddie', 'signIn', { ...ok, password: '' })).toMatch(/password/)
  })

  it('needs a name and ZIP code to create a member account', () => {
    expect(validateSignIn('member', 'create', ok)).toBeNull()
    expect(validateSignIn('member', 'create', { ...ok, name: '' })).toMatch(/name/)
    expect(validateSignIn('member', 'create', { ...ok, zipcode: '123' })).toMatch(/ZIP/)
    expect(validateSignIn('member', 'create', { ...ok, zipcode: '20817-1234' })).toBeNull()
  })

  it('needs a name but no ZIP code to create a caddie account', () => {
    expect(validateSignIn('caddie', 'create', { ...ok, zipcode: '' })).toBeNull()
    expect(validateSignIn('caddie', 'create', { ...ok, name: '' })).toMatch(/name/)
  })
})
