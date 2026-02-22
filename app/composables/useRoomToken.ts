export function useRoomToken(roomCode: string) {
  const key = `tv-bingo:${roomCode.toUpperCase()}`

  function getToken() {
    if (!process.client) {
      return null
    }

    return window.localStorage.getItem(key)
  }

  function setToken(token: string) {
    if (!process.client) {
      return
    }

    window.localStorage.setItem(key, token)
  }

  return { getToken, setToken }
}
