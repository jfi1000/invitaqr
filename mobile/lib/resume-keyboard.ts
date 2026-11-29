import { useEffect } from 'react'
import { AppState, Keyboard, Platform, TextInput } from 'react-native'

type FocusedInput = ReturnType<typeof TextInput.State.currentlyFocusedInput>

/**
 * Al salir de la app el sistema cierra el teclado, pero el campo sigue enfocado.
 * Volver a tocarlo no pide foco y el teclado no aparece hasta elegir otro campo.
 * Al salir se suelta ese foco; al volver se pide de nuevo para el mismo campo.
 */
export function useResumeInputKeyboard() {
  useEffect(() => {
    if (Platform.OS === 'web') return

    let restoreTimer: ReturnType<typeof setTimeout> | null = null
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null
    let keyboardSub: { remove: () => void } | null = null
    let held: FocusedInput

    function clearPending() {
      if (restoreTimer) clearTimeout(restoreTimer)
      if (fallbackTimer) clearTimeout(fallbackTimer)
      restoreTimer = null
      fallbackTimer = null
      keyboardSub?.remove()
      keyboardSub = null
    }

    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'inactive' || next === 'background') {
        clearPending()
        const focused = TextInput.State.currentlyFocusedInput()
        if (focused) {
          held = focused
          TextInput.State.blurTextInput(focused)
        }
        return
      }

      if (next !== 'active' || !held) return
      const input = held
      held = undefined

      restoreTimer = setTimeout(() => {
        restoreTimer = null
        const current = TextInput.State.currentlyFocusedInput()
        if (current && current !== input) return

        let shown = false
        keyboardSub = Keyboard.addListener('keyboardDidShow', () => {
          shown = true
          keyboardSub?.remove()
          keyboardSub = null
        })
        TextInput.State.focusTextInput(input)
        fallbackTimer = setTimeout(() => {
          fallbackTimer = null
          keyboardSub?.remove()
          keyboardSub = null
          if (!shown && TextInput.State.currentlyFocusedInput() === input) {
            TextInput.State.blurTextInput(input)
          }
        }, 500)
      }, 180)
    })

    return () => {
      subscription.remove()
      clearPending()
    }
  }, [])
}
