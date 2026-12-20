import { STORES } from '@/mocks/data/orders'
import type { StaffRole } from '@/types/staff'

export interface DbStaff {
  id: string
  /** The signed-in user's id; the other demo staff have none. */
  userId?: string
  firstName: string
  lastName: string
  email: string
  role: StaffRole
  accessCode: string | null
  storeIds: string[]
  photoUrl: string | null
  active: boolean
}

// Made-up people. `at`: which stores they work at.
const PEOPLE: [name: string, role: StaffRole, code: string | null, at: number[]][] = [
  ['George Ibrahim', 'owner', '4821', [0, 1]],
  ['Helen Marsh', 'owner', null, [0, 1]],
  ['Claire Whitaker', 'manager', '3097', [0, 1]],
  ['Owen Pratt', 'manager', '5512', [1]],
  ['Maya Ortiz', 'clerk', '7364', [0]],
  ['Tessa Lindqvist', 'clerk', '2209', [0]],
  ['Jonah Feld', 'clerk', '6145', [1]],
  ['Priya Raman', 'clerk', null, [0, 1]],
  ['Caleb Dorsey', 'clerk', '9038', [1]],
  ['Nina Kowalski', 'clerk', '1576', [0]],
  ['Marco Bellini', 'kitchen', '8420', [0]],
  ['Aisha Conteh', 'kitchen', '3751', [0]],
  ['Leo Tran', 'kitchen', null, [1]],
  ['Greta Holm', 'kitchen', '6683', [1]],
  ['Samuel Okoro', 'kitchen', '2914', [0, 1]],
  ['Ivy Castellan', 'kitchen', '5067', []],
  ['Renata Silva', 'kitchen_leader', '7742', [0, 1]],
  ['Dominic Vance', 'kitchen_leader', '4406', [1]],
]

export const createStaffSeed = (userId: string): DbStaff[] =>
  PEOPLE.map(([name, role, accessCode, at], i) => {
    const [firstName, ...rest] = name.split(' ') as [string, ...string[]]
    return {
      id: `mem_demo_${i + 1}`,
      ...(i === 0 ? { userId } : {}),
      firstName,
      lastName: rest.join(' '),
      email: i === 0 ? 'owner@bakestreet.test' : `${firstName.toLowerCase()}@bakestreet.test`,
      role,
      accessCode,
      storeIds: at.map((n) => STORES[n]!.id),
      photoUrl: null,
      active: true,
    }
  })
