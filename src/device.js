// iPadOS can identify as a Mac and report a fine pointer with a trackpad.
const coarse = matchMedia('(pointer: coarse)')
const fine = matchMedia('(pointer: fine)')
const touchScreen = matchMedia('(any-pointer: coarse)')
const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
export const mobileGPU = appleMobile || coarse.matches ||
  (/Android|Mobile/i.test(navigator.userAgent) && navigator.maxTouchPoints > 0)

export function prefersTouch() {
  return mobileGPU || (!fine.matches && (touchScreen.matches || navigator.maxTouchPoints > 0))
}
