import { palette } from '../palette'

describe('Theme Palette', () => {
  it('should have light mode configuration', () => {
    expect(palette.mode).toBe('light')
  })

  describe('Primary Colors', () => {
    it('should have primary color configuration', () => {
      expect(palette.primary?.main).toBe('#4F46E5')
      expect(palette.primary?.light).toBe('#4F46E5')
      expect(palette.primary?.dark).toBe('#4F46E5')
      expect(palette.primary?.contrastText).toBe('#ffffff')
    })
  })

  describe('Secondary Colors', () => {
    it('should have secondary color configuration', () => {
      expect(palette.secondary?.main).toBe('#dc004e')
      expect(palette.secondary?.light).toBe('#ff5983')
      expect(palette.secondary?.dark).toBe('#9a0036')
      expect(palette.secondary?.contrastText).toBe('#ffffff')
    })
  })

  describe('Semantic Colors', () => {
    it('should have error color configuration', () => {
      expect(palette.error?.main).toBe('#FF3B30')
      expect(palette.error?.light).toBe('#FF3B30')
      expect(palette.error?.dark).toBe('#FF3B30')
    })

    it('should have warning color configuration', () => {
      expect(palette.warning?.main).toBe('#ff9800')
      expect(palette.warning?.light).toBe('#ffb74d')
      expect(palette.warning?.dark).toBe('#f57c00')
    })

    it('should have info color configuration', () => {
      expect(palette.info?.main).toBe('#2196f3')
      expect(palette.info?.light).toBe('#64b5f6')
      expect(palette.info?.dark).toBe('#1976d2')
    })

    it('should have success color configuration', () => {
      expect(palette.success?.main).toBe('#34C759')
      expect(palette.success?.light).toBe('#34C759')
      expect(palette.success?.dark).toBe('#34C759')
    })
  })

  describe('Background Colors', () => {
    it('should have background color configuration', () => {
      expect(palette.background?.default).toBe('#f5f5f5')
      expect(palette.background?.paper).toBe('#ffffff')
    })
  })

  describe('Text Colors', () => {
    it('should have text color configuration', () => {
      expect(palette.text?.primary).toBe('#171717')
      expect(palette.text?.secondary).toBe('#171717')
      expect(palette.text?.disabled).toBe('#171717')
    })
  })

  describe('Divider Color', () => {
    it('should have divider color configuration', () => {
      expect(palette.divider).toBe('rgba(0, 0, 0, 0.12)')
    })
  })

  describe('Color Format Validation', () => {
    it('should have valid hex colors for main colors', () => {
      const hexColorRegex = /^#[0-9A-Fa-f]{6}$/
      
      expect(palette.primary?.main).toMatch(hexColorRegex)
      expect(palette.secondary?.main).toMatch(hexColorRegex)
      expect(palette.error?.main).toMatch(hexColorRegex)
      expect(palette.warning?.main).toMatch(hexColorRegex)
      expect(palette.info?.main).toMatch(hexColorRegex)
      expect(palette.success?.main).toMatch(hexColorRegex)
      expect(palette.background?.default).toMatch(hexColorRegex)
      expect(palette.background?.paper).toMatch(hexColorRegex)
    })

    it('should have valid colors for text and divider', () => {
      const hexColorRegex = /^#[0-9A-Fa-f]{6}$/
      const rgbaColorRegex = /^rgba\(\d+,\s*\d+,\s*\d+,\s*[\d.]+\)$/
      
      expect(palette.text?.primary).toMatch(hexColorRegex)
      expect(palette.text?.secondary).toMatch(hexColorRegex)
      expect(palette.text?.disabled).toMatch(hexColorRegex)
      expect(palette.divider).toMatch(rgbaColorRegex)
    })
  })

  describe('Accessibility', () => {
    it('should have high contrast text colors', () => {
      expect(palette.primary?.contrastText).toBe('#ffffff')
      expect(palette.secondary?.contrastText).toBe('#ffffff')
    })

    it('should have consistent text colors', () => {
      expect(palette.text?.primary).toBe('#171717') // Consistent dark text
      expect(palette.text?.secondary).toBe('#171717') // Consistent dark text
      expect(palette.text?.disabled).toBe('#171717') // Consistent dark text
    })
  })
})