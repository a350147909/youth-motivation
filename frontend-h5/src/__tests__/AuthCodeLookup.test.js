import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AuthCodeLookup from '../views/AuthCodeLookup.vue'
import { assessmentService } from '../services/api.service'

vi.mock('../services/api.service', () => ({
  assessmentService: {
    getAssessmentByAuthCode: vi.fn()
  }
}))

describe('AuthCodeLookup.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('renders auth code lookup page', async () => {
    const wrapper = mount(AuthCodeLookup)

    expect(wrapper.find('.auth-lookup-page').exists()).toBe(true)
    expect(wrapper.find('h1').text()).toBe('使用授权码查看报告')
  })

  it('shows error for code without valid prefix', async () => {
    const wrapper = mount(AuthCodeLookup)

    await wrapper.find('input').setValue('12345678')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('.error-message').text()).toBe('授权码格式不正确，请检查')
    expect(assessmentService.getAssessmentByAuthCode).not.toHaveBeenCalled()
  })

  it('shows error for code too short', async () => {
    const wrapper = mount(AuthCodeLookup)

    await wrapper.find('input').setValue('E123456')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('.error-message').text()).toBe('授权码格式不正确，请检查')
    expect(assessmentService.getAssessmentByAuthCode).not.toHaveBeenCalled()
  })

  it('shows error for code too long', async () => {
    const wrapper = mount(AuthCodeLookup)

    await wrapper.find('input').setValue('E12345678901234567')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('.error-message').text()).toBe('授权码格式不正确，请检查')
    expect(assessmentService.getAssessmentByAuthCode).not.toHaveBeenCalled()
  })

  it('accepts valid E-prefixed code', async () => {
    const wrapper = mount(AuthCodeLookup)
    assessmentService.getAssessmentByAuthCode.mockResolvedValue({
      data: { data: { id: 'test-id', isComboCode: false } }
    })

    await wrapper.find('input').setValue('EAUTHCODE123')
    await wrapper.find('form').trigger('submit')

    expect(assessmentService.getAssessmentByAuthCode).toHaveBeenCalledWith('EAUTHCODE123')
  })

  it('accepts valid T-prefixed code', async () => {
    const wrapper = mount(AuthCodeLookup)
    assessmentService.getAssessmentByAuthCode.mockResolvedValue({
      data: { data: { id: 'test-id', isComboCode: false } }
    })

    await wrapper.find('input').setValue('TTESTCODE99')
    await wrapper.find('form').trigger('submit')

    expect(assessmentService.getAssessmentByAuthCode).toHaveBeenCalledWith('TTESTCODE99')
  })

  it('accepts valid P-prefixed code', async () => {
    const wrapper = mount(AuthCodeLookup)
    assessmentService.getAssessmentByAuthCode.mockResolvedValue({
      data: { data: { id: 'test-id', isComboCode: false } }
    })

    await wrapper.find('input').setValue('PPARENTCODE1')
    await wrapper.find('form').trigger('submit')

    expect(assessmentService.getAssessmentByAuthCode).toHaveBeenCalledWith('PPARENTCODE1')
  })

  it('accepts valid C-prefixed code', async () => {
    const wrapper = mount(AuthCodeLookup)
    assessmentService.getAssessmentByAuthCode.mockResolvedValue({
      data: { data: { id: 'test-id', isComboCode: true } }
    })

    await wrapper.find('input').setValue('CCOMBO12345')
    await wrapper.find('form').trigger('submit')

    expect(assessmentService.getAssessmentByAuthCode).toHaveBeenCalledWith('CCOMBO12345')
  })

  it('error message persists on input change until re-submission', async () => {
    const wrapper = mount(AuthCodeLookup)

    await wrapper.find('input').setValue('invalid')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.find('.error-message').text()).toBe('授权码格式不正确，请检查')

    await wrapper.find('input').setValue('EAUTHCODE123')
    expect(wrapper.find('.error-message').exists()).toBe(true)
  })
})