import 'dotenv/config'
import { serve } from '@hono/node-server'
import { routerApp } from './modules/index.js'

const port = Number(process.env.PORT ?? 3000)

serve(
  {
    fetch: routerApp.fetch,
    port
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`)
  }
)
