import { useState } from 'react'
import { TextInput, type TextInputProps } from 'react-native'

/** El ejemplo solo se ve con el campo en reposo. Al enfocarlo, desaparece. */
export function SuggestionInput({
  placeholder,
  placeholderTextColor = '#8d86a6',
  onFocus,
  onBlur,
  ...rest
}: TextInputProps) {
  const [focused, setFocused] = useState(false)

  return (
    <TextInput
      {...rest}
      placeholder={focused ? '' : placeholder}
      placeholderTextColor={placeholderTextColor}
      onFocus={(event) => {
        setFocused(true)
        onFocus?.(event)
      }}
      onBlur={(event) => {
        setFocused(false)
        onBlur?.(event)
      }}
    />
  )
}
