import { APP_NAME } from './constants'

declare const __DEEPSPACE_SITE_ORIGIN__: string | undefined

export const seo = {
  title: `${APP_NAME} | Where to ride right now`,
  description: `${APP_NAME} picks the best motorcycle ride for your bike and the time you have, using live weather, rush-hour patterns and tonight's sunset.`,
  origin: typeof __DEEPSPACE_SITE_ORIGIN__ === 'string' ? __DEEPSPACE_SITE_ORIGIN__ : 'http://localhost',
  noindex: false,
}
