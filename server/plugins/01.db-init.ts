import { initDb } from '../db/init'

export default defineNitroPlugin(() => {
  initDb()
})
