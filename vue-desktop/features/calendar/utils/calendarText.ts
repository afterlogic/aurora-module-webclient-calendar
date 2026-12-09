function parseCssColor(color: string): string {
  let cssColor = color.trim()

  if (cssColor.length > 7) {
    cssColor = cssColor.slice(0, 7)
  } else if (cssColor.length > 4 && cssColor.length < 7) {
    cssColor = cssColor.slice(0, 4)
  }

  if (cssColor.length === 4 && cssColor[0] && cssColor[1] && cssColor[2] && cssColor[3]) {
    cssColor =
      cssColor[0] +
      cssColor[1] +
      cssColor[1] +
      cssColor[2] +
      cssColor[2] +
      cssColor[3] +
      cssColor[3]
  }

  if (!/^#[A-Fa-f0-9]{6}$/i.test(cssColor)) {
    return '#f09650'
  }

  return cssColor
}

function parseDescriptionLocation(rawValue: string): string {
  const preparedValue = rawValue.replace(/\\n/g, '\n').replace(/\r/g, '')

  if (/<[a-z][\s\S]*>/i.test(preparedValue)) {
    return preparedValue.replace(/\n/g, '<br />')
  }

  return preparedValue
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\n/g, '<br />')
    .replace(/(^|[^"'>])(https?:\/\/[^\s<]+)/gi, '$1<a href="$2" target="_blank">$2</a>')
}

export { parseCssColor, parseDescriptionLocation }
