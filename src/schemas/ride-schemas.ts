import type { CollectionSchema, RolePermissions } from 'deepspace/schema'
import { CATEGORIES } from '../data/bikes'

const none: RolePermissions = { read: false, create: false, update: false, delete: false }
const readOnly: RolePermissions = { read: true, create: false, update: false, delete: false }
const full: RolePermissions = { read: true, create: true, update: true, delete: true }

export const garageSchema: CollectionSchema = {
  name: 'garage',
  columns: [
    { name: 'bikeId', storage: 'text', interpretation: 'plain', maxLength: 80 },
    { name: 'bikeLabel', storage: 'text', interpretation: 'plain', maxLength: 80 },
    { name: 'category', storage: 'text', interpretation: { kind: 'select', options: [...CATEGORIES] }, required: true },
    { name: 'originId', storage: 'text', interpretation: 'plain', maxLength: 40 },
    { name: 'originLabel', storage: 'text', interpretation: 'plain', maxLength: 80 },
    { name: 'originLat', storage: 'number', interpretation: 'plain' },
    { name: 'originLng', storage: 'number', interpretation: 'plain' },
  ],
  permissions: {
    '*': none,
    viewer: none,
    member: { read: 'own', create: true, update: 'own', delete: 'own' },
    admin: full,
  },
}

export const bikesSchema: CollectionSchema = {
  name: 'bikes',
  columns: [
    { name: 'bikeId', storage: 'text', interpretation: 'plain', required: true, maxLength: 80 },
    { name: 'label', storage: 'text', interpretation: 'plain', maxLength: 80 },
    { name: 'category', storage: 'text', interpretation: { kind: 'select', options: [...CATEGORIES] } },
  ],
  permissions: {
    '*': none,
    viewer: none,
    member: { read: 'own', create: true, update: 'own', delete: 'own' },
    admin: full,
  },
}

export const routesSchema: CollectionSchema = {
  name: 'routes',
  uniqueOn: ['slug'],
  columns: [
    { name: 'slug', storage: 'text', interpretation: 'plain', required: true },
    { name: 'name', storage: 'text', interpretation: 'plain', required: true },
    { name: 'region', storage: 'text', interpretation: 'plain' },
    { name: 'summary', storage: 'text', interpretation: 'plain' },
    { name: 'heads', storage: 'text', interpretation: 'plain' },
    { name: 'waypoints', storage: 'text', interpretation: { kind: 'json' } },
    { name: 'distanceMi', storage: 'number', interpretation: 'plain' },
    { name: 'rideMin', storage: 'number', interpretation: 'plain' },
    { name: 'twist', storage: 'number', interpretation: 'plain' },
    { name: 'scenery', storage: 'number', interpretation: 'plain' },
    { name: 'surface', storage: 'text', interpretation: { kind: 'select', options: ['smooth', 'rough', 'gravel'] } },
    { name: 'traffic', storage: 'text', interpretation: { kind: 'select', options: ['metro', 'exurb', 'rural', 'tourist'] } },
    { name: 'shapeReady', storage: 'number', interpretation: { kind: 'boolean' } },
    { name: 'source', storage: 'text', interpretation: 'plain', maxLength: 20 },
    { name: 'ownerId', storage: 'text', interpretation: 'plain', maxLength: 80 },
    { name: 'quality', storage: 'number', interpretation: 'plain' },
    { name: 'review', storage: 'text', interpretation: 'plain', maxLength: 280 },
    { name: 'declared', storage: 'text', interpretation: 'plain', maxLength: 40 },
    { name: 'detected', storage: 'text', interpretation: 'plain', maxLength: 40 },
    { name: 'roadsChecked', storage: 'number', interpretation: { kind: 'boolean' } },
  ],
  permissions: { '*': readOnly, viewer: readOnly, member: readOnly, admin: full },
}

export const routeShapesSchema: CollectionSchema = {
  name: 'routeShapes',
  uniqueOn: ['routeSlug'],
  columns: [
    { name: 'routeSlug', storage: 'text', interpretation: 'plain', required: true },
    { name: 'path', storage: 'text', interpretation: { kind: 'json' } },
  ],
  permissions: { '*': readOnly, viewer: readOnly, member: readOnly, admin: full },
}

export const conditionsSchema: CollectionSchema = {
  name: 'conditions',
  uniqueOn: ['routeSlug'],
  columns: [
    { name: 'routeSlug', storage: 'text', interpretation: 'plain', required: true },
    { name: 'fetchedAt', storage: 'text', interpretation: { kind: 'datetime' } },
    { name: 'series', storage: 'text', interpretation: { kind: 'json' } },
  ],
  permissions: { '*': readOnly, viewer: readOnly, member: readOnly, admin: full },
}

export const spotsSchema: CollectionSchema = {
  name: 'spots',
  columns: [
    { name: 'name', storage: 'text', interpretation: 'plain', required: true, maxLength: 60 },
    { name: 'note', storage: 'text', interpretation: 'plain', maxLength: 280 },
    { name: 'lat', storage: 'number', interpretation: 'plain', required: true },
    { name: 'lng', storage: 'number', interpretation: 'plain', required: true },
    { name: 'facing', storage: 'number', interpretation: 'plain', required: true },
    { name: 'region', storage: 'text', interpretation: 'plain', maxLength: 40 },
    { name: 'photoUrl', storage: 'text', interpretation: { kind: 'url' }, maxLength: 600 },
    { name: 'photoCredit', storage: 'text', interpretation: 'plain', maxLength: 200 },
    { name: 'photoLink', storage: 'text', interpretation: { kind: 'url' }, maxLength: 600 },
    { name: 'source', storage: 'text', interpretation: 'plain', maxLength: 20 },
  ],
  permissions: {
    '*': readOnly,
    viewer: readOnly,
    member: {
      read: true,
      create: true,
      update: 'own',
      delete: 'own',
      writableFields: ['name', 'note', 'lat', 'lng', 'facing', 'region', 'photoUrl'],
    },
    admin: full,
  },
}

export const savedSchema: CollectionSchema = {
  name: 'saved',
  columns: [
    { name: 'kind', storage: 'text', interpretation: { kind: 'select', options: ['route', 'spot'] }, required: true },
    { name: 'refId', storage: 'text', interpretation: 'plain', required: true, maxLength: 80 },
  ],
  permissions: {
    '*': none,
    viewer: none,
    member: { read: 'own', create: true, update: 'own', delete: 'own' },
    admin: full,
  },
}

export const blurbsSchema: CollectionSchema = {
  name: 'blurbs',
  uniqueOn: ['key'],
  columns: [
    { name: 'key', storage: 'text', interpretation: 'plain', required: true },
    { name: 'text', storage: 'text', interpretation: 'plain' },
  ],
  permissions: { '*': none, viewer: none, member: none, admin: full },
}
