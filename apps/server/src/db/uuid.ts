import { v7 as uuidv7 } from "uuid";

/** UUID v7 for primary keys (PG17 has no native uuidv7). */
export function newId(): string {
  return uuidv7();
}
