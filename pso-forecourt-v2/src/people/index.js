import { createHumanoid } from './humanoid.js';
import { randomPerson, HEROES } from './persons.js';
export async function installPeople(ctx) {
  return { createHumanoid, randomPerson, HEROES };
}
