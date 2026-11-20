import type { CollectionSchema } from 'deepspace/schema'
import { usersSchema } from './schemas/users-schema'
import { settingsSchema } from './schemas/admin-schema'
import {
  blurbsSchema,
  conditionsSchema,
  garageSchema,
  routeShapesSchema,
  routesSchema,
  savedSchema,
  spotsSchema,
} from './schemas/ride-schemas'

export const schemas: CollectionSchema[] = [
  usersSchema,
  settingsSchema,
  garageSchema,
  routesSchema,
  routeShapesSchema,
  conditionsSchema,
  spotsSchema,
  savedSchema,
  blurbsSchema,
]
